import axios from "axios";
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { formatDate, formatDateTime } from "../../lib/DateTime";
import { apiPaths } from "../../lib/apiPaths";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { getUserInitialsColor, UserRoleBadge, UserStatusBadge } from "./UserBadge";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "../../ui/avatar";
import { Button } from "../../ui/button";
import { Camera, CircleCheck, CircleX } from "lucide-react";
import { toast } from "sonner";

const formatTimestamp = (date: Date | null | undefined) => (
  date ? formatDateTime(date) : "Chưa cập nhật"
);

function InformationField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-sm text-gray-500">{label}</p>
      <div className="break-words font-medium">{children}</div>
    </div>
  );
}

export function UserInformationCard({
  user,
  canManageAvatar = false,
}: {
  user: UserResponse;
  canManageAvatar?: boolean;
}) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarColor = getUserInitialsColor(user.name);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setAvatarUrl(null);

    void api.get<Blob>(apiPaths.user.avatar(user.userId), { responseType: "blob" })
      .then(({ data }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(data);
        setAvatarUrl(objectUrl);
      })
      .catch(error => {
        if (!active || (axios.isAxiosError(error) && error.response?.status === 404)) return;
        handleApiError(error);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [user.userId, avatarRevision]);

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");
      input.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện không được lớn hơn 5 MB.");
      input.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("avatar", file);
    setAvatarBusy(true);
    try {
      await api.post(apiPaths.user.avatar(user.userId), formData);
      setAvatarRevision(revision => revision + 1);
      toast.success("Đã cập nhật ảnh đại diện.");
    } catch (error) {
      handleApiError(error);
    } finally {
      setAvatarBusy(false);
      input.value = "";
    }
  };

  const deleteAvatar = async () => {
    setAvatarBusy(true);
    try {
      await api.delete(apiPaths.user.avatar(user.userId));
      setAvatarUrl(null);
      setAvatarRevision(revision => revision + 1);
      toast.success("Đã xóa ảnh đại diện.");
    } catch (error) {
      handleApiError(error);
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Thông tin người dùng</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <Avatar className={`size-32 border border-slate-200 text-3xl text-white ${avatarColor}`}>
              <AvatarImage src={avatarUrl ?? undefined} alt={`Ảnh đại diện ${user.name}`} />
              <AvatarFallback className={`font-medium text-white ${avatarColor}`}>
                {user.name.trim().slice(0, 1).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {canManageAvatar && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Đổi ảnh đại diện"
                className="absolute bottom-0 right-0 size-9 rounded-full border-slate-300 bg-white shadow-sm"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="size-4" />
              </Button>
            )}
          </div>
          {canManageAvatar && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <Button
                type="button"
                variant="outline"
                className="border-blue-300 text-blue-700 hover:bg-blue-50"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="mr-2 size-4" />
                {avatarBusy ? "Đang cập nhật..." : "Đổi ảnh đại diện"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-8 text-slate-600"
                disabled={!avatarUrl || avatarBusy}
                onClick={() => void deleteAvatar()}
              >
                Xóa ảnh
              </Button>
            </>
          )}
        </div>

        <div className="grid content-start gap-x-8 gap-y-5 sm:grid-cols-2">
          <InformationField label="Họ và tên">{user.name}</InformationField>
          <InformationField label="Email">{user.email || "Chưa cập nhật"}</InformationField>
          <InformationField label="Số điện thoại">{user.phone || "Chưa cập nhật"}</InformationField>
          <InformationField label="Ngày sinh">{user.birthDate ? formatDate(user.birthDate) : "Chưa cập nhật"}</InformationField>
          <InformationField label="Nơi học tập">{user.studyPlace || "Chưa cập nhật"}</InformationField>
          <InformationField label="Nơi làm việc">{user.workPlace || "Chưa cập nhật"}</InformationField>
          <InformationField label="Vai trò">
            <UserRoleBadge role={user.role} />
          </InformationField>
          <InformationField label="Trạng thái">
            <UserStatusBadge status={user.status} />
          </InformationField>
          <InformationField label="Ngày tạo">{formatTimestamp(user.createdAt)}</InformationField>
          <InformationField label="Cập nhật lần cuối">{formatTimestamp(user.updatedAt)}</InformationField>
        </div>
      </CardContent>
    </Card>
  );
}

export function LearningStatisticsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Thống kê học tập</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm text-gray-500">Tỷ lệ điểm danh</p>
          <p className="text-2xl font-bold">80%</p>
          <span className="text-sm text-gray-400">(8/10)</span>
        </div>
        <div>
          <p className="text-sm text-gray-500">Bài tập hoàn thành</p>
          <p className="text-2xl font-bold">20/25</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Điểm trung bình</p>
          <p className="text-2xl font-bold">8.5</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function TuitionCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Học phí</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CircleCheck className="size-4 text-green-600" />
            <span className="text-sm text-gray-500">Đã thanh toán</span>
          </div>
          <p className="font-bold text-green-600">0</p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CircleX className="size-4 text-red-600" />
            <span className="text-sm text-gray-500">Chưa thanh toán</span>
          </div>
          <p className="font-bold text-red-600">0</p>
        </div>
        <div className="flex items-center justify-between border-t pt-2">
          <span className="text-sm text-gray-500">Tổng cộng</span>
          <p className="font-bold">0</p>
        </div>
      </CardContent>
    </Card>
  );
}
