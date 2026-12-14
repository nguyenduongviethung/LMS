import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Ban, BookOpen, Pencil, School, ShieldCheck, Trash2, UserRound } from "lucide-react";
import type { UserClassResponse } from "@shared/src/dto/getUserClass/getUserClassResponse";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import type { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { formatDate } from "../../lib/DateTime";
import { apiPaths } from "../../lib/apiPaths";
import { isAdmin } from "../../lib/role";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../../ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { UserClassRoleBadge, UserClassStatusBadge } from "./UserClassBadge";
import { StaffDashboard } from "./StaffDashboard";
import type { UserClassDashboard } from "./dashboardTypes";
import { toast } from "sonner";
import { asWithData } from "../../lib/entityTypes";
import type { WithData } from "../../lib/entityTypes";
import type { UserClassPublicDTO } from "./types";
import { UserClassProvider } from "./UserClassContext";
import { UpdateUserClassDialog } from "./UpdateUserClassDialog";
import { DeleteUserClassDialog } from "./DeleteUserClassDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../ui/alert-dialog";

const StudentDashboard = lazy(() => import("./StudentDashboard").then(module => ({
  default: module.StudentDashboard,
})));

const roleTitles: Record<UserClassRole, string> = {
  STUDENT: "Hồ sơ học sinh",
  TEACHER: "Hồ sơ giáo viên",
  TEACHER_ASSISTANT: "Hồ sơ trợ giảng",
};

function TeacherAvatar({ teacher }: { teacher: { userId: string; name: string } }) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    void api.get<Blob>(apiPaths.user.avatar(teacher.userId), { responseType: "blob" })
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
  }, [teacher.userId]);

  return (
    <Avatar className="size-9 border border-slate-200">
      <AvatarImage src={avatarUrl ?? undefined} alt={`Ảnh đại diện ${teacher.name}`} />
      <AvatarFallback className="bg-blue-100 font-medium text-blue-800">
        {teacher.name.trim().slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

function normalizeUserClass(data: UserClassResponse): UserClassResponse {
  return {
    ...data,
    enrolledAt: new Date(data.enrolledAt),
    user: {
      ...data.user,
      createdAt: new Date(data.user.createdAt),
      updatedAt: new Date(data.user.updatedAt),
      deletedAt: data.user.deletedAt ? new Date(data.user.deletedAt) : null,
    },
    class: {
      ...data.class,
      createdAt: new Date(data.class.createdAt),
      updatedAt: new Date(data.class.updatedAt),
    },
  };
}

export function UserClassDetailPage() {
  return (
    <UserClassProvider>
      <UserClassDetailContent />
    </UserClassProvider>
  );
}

function UserClassDetailContent() {
  const { userClassId = "" } = useParams<{ userClassId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isAdministrator = isAdmin(currentUser?.role);
  const [userClass, setUserClass] = useState<UserClassResponse | null>(null);
  const [dashboard, setDashboard] = useState<UserClassDashboard | null>(null);
  const [dashboardError, setDashboardError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);

  const refreshUserClass = async () => {
    try {
      const { data } = await api.get<UserClassResponse>(`/user-classes/${userClassId}`);
      setUserClass(normalizeUserClass(data));
    } catch (error) {
      handleApiError(error);
    }
  };

  const changeStatus = async () => {
    if (!userClass || !isAdministrator) return;
    const status = userClass.status === UserClassStatus.ACTIVE
      ? UserClassStatus.SUSPENDED
      : UserClassStatus.ACTIVE;
    try {
      await api.put(`/user-classes/${userClass.userClassId}`, { status });
      setUserClass({ ...userClass, status });
      setStatusConfirmOpen(false);
      toast.success(status === UserClassStatus.SUSPENDED ? "Đã chặn người dùng" : "Đã bỏ chặn người dùng");
    } catch (error) {
      handleApiError(error);
    }
  };

  const updateSupportStatus = async (sessionId: string, status: AttendanceStatus) => {
    if (!userClass || !dashboard) return;
    try {
      await api.put(`/user-classes/${userClass.userClassId}/sessions/${sessionId}/support`, { status });
      setDashboard(current => current?.sessions
        ? {
          ...current,
          sessions: current.sessions.map(session =>
            session.sessionId === sessionId ? { ...session, supportStatus: status } : session,
          ),
        }
        : current);
      toast.success("Đã cập nhật trạng thái hỗ trợ buổi học");
    } catch (error) {
      handleApiError(error);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setUserClass(null);
    setDashboard(null);
    setDashboardError(false);
    const load = async () => {
      try {
        const { data } = await api.get<UserClassResponse>(`/user-classes/${userClassId}`);
        if (!active) return;
        setUserClass(normalizeUserClass(data));
      } catch (error) {
        if (active) handleApiError(error);
        return;
      } finally {
        if (active) setLoading(false);
      }

      try {
        const { data } = await api.get<UserClassDashboard>(`/user-classes/${userClassId}/dashboard`);
        if (active) setDashboard(data);
      } catch (error) {
        if (active) {
          setDashboardError(true);
          handleApiError(error);
        }
      }
    };
    void load();
    return () => { active = false; };
  }, [userClassId]);

  if (loading) return <p className="text-muted-foreground">Đang tải hồ sơ lớp học...</p>;
  if (!userClass) return <p role="alert" className="text-red-600">Không tìm thấy hồ sơ lớp học.</p>;

  const userClassForDialogs: WithData<UserClassPublicDTO> = asWithData(userClass);
  const RoleIcon = userClass.role === UserClassRole.STUDENT ? BookOpen : UserRound;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <Button variant="outline" asChild>
          <Link to={`/users/${userClass.user.userId}`}><ArrowLeft className="mr-2 size-4" />Quay lại người dùng</Link>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <RoleIcon className="size-6 text-blue-700" />
            <h1 className="text-3xl font-semibold">{roleTitles[userClass.role]}</h1>
          </div>
          <p className="mt-1 text-gray-500">{userClass.user.name} · {userClass.class.name}</p>
        </div>
        <UserClassRoleBadge role={userClass.role} />
        {isAdministrator && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-2 size-4" />Chỉnh sửa
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatusConfirmOpen(true)}
              className={userClass.status === UserClassStatus.SUSPENDED
                ? "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
                : "border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100"}
            >
              {userClass.status === UserClassStatus.SUSPENDED
                ? <ShieldCheck className="mr-2 size-4" />
                : <Ban className="mr-2 size-4" />}
              {userClass.status === UserClassStatus.SUSPENDED ? "Bỏ chặn người dùng" : "Chặn người dùng"}
            </Button>
            {currentUser?.userId !== userClass.user.userId && (
              <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="mr-2 size-4" />Xóa người dùng
              </Button>
            )}
          </div>
        )}
      </header>

      <AlertDialog open={statusConfirmOpen} onOpenChange={setStatusConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {userClass.status === UserClassStatus.SUSPENDED
                  ? "Xác nhận bỏ chặn người dùng trong lớp"
                  : "Xác nhận chặn người dùng trong lớp"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {userClass.user.name} · {userClass.class.name}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction onClick={event => { event.preventDefault(); void changeStatus(); }}>
                Xác nhận
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
      </AlertDialog>
      {isAdministrator && (
        <>
          <UpdateUserClassDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            userClass={userClassForDialogs}
            onSuccess={() => {
              setEditOpen(false);
              void refreshUserClass();
            }}
          />
          {currentUser?.userId !== userClass.user.userId && (
            <DeleteUserClassDialog
              open={deleteOpen}
              onOpenChange={setDeleteOpen}
              userClass={userClassForDialogs}
              onSuccess={() => navigate("/users")}
            />
          )}
        </>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Người dùng</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Link
              to={`/users/${userClass.user.userId}`}
              className="text-lg font-medium text-blue-700 hover:underline"
            >
              {userClass.user.name}
            </Link>
            <p className="text-sm text-muted-foreground">{userClass.user.email ?? "Không có email"}</p>
            <p className="text-sm text-muted-foreground">{userClass.user.studyPlace || "Chưa cập nhật nơi học tập"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Lớp học</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Link to={`/classes/${userClass.class.classId}`} className="flex items-center gap-2 font-medium text-blue-700 hover:underline">
              <School className="size-4" />{userClass.class.name}
            </Link>
            <p className="text-sm text-muted-foreground">{userClass.class.description || "Chưa có mô tả"}</p>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>Ngày tham gia: {formatDate(userClass.enrolledAt)}</span>
              <UserClassStatusBadge status={userClass.status} />
            </div>
            {dashboard?.role === UserClassRole.TEACHER_ASSISTANT && (
              <div className="border-t pt-3">
                <p className="mb-2 text-sm font-medium text-slate-700">Giáo viên chính</p>
                {dashboard.teachers?.length ? (
                  <div className="flex flex-wrap gap-3">
                    {dashboard.teachers.map(teacher => (
                      <Link
                        key={teacher.userId}
                        to={`/users/${teacher.userId}`}
                        className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100"
                      >
                        <TeacherAvatar teacher={teacher} />
                        <span>{teacher.name}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Chưa có giáo viên chính đang hoạt động trong lớp.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {dashboard?.role === UserClassRole.STUDENT && (
        <Suspense fallback={<p className="text-sm text-muted-foreground">Đang tải biểu đồ...</p>}>
          <StudentDashboard
            userClassId={userClass.userClassId}
            studentId={userClass.user.userId}
            canManageRecords={dashboard.canManageStudentRecords === true}
            attendance={dashboard.attendance ?? []}
            taskResults={dashboard.taskResults ?? []}
            reviews={dashboard.reviews ?? []}
          />
        </Suspense>
      )}
      {dashboard && dashboard.role !== UserClassRole.STUDENT && (
        <StaffDashboard
          role={dashboard.role}
          sessions={dashboard.sessions ?? []}
          activeStudentCount={dashboard.activeStudentCount ?? 0}
          reviewCount={dashboard.reviewCount ?? 0}
          canManageSupport={dashboard.canManageSupport === true}
          onSupportStatusChange={updateSupportStatus}
        />
      )}
      {dashboardError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Không thể tải dữ liệu hoạt động của hồ sơ lớp học.
        </p>
      )}
    </div>
  );
}
