import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useUser } from './UserContext';
import { Button } from '../../ui/button';
import { ArrowLeft, Pencil, Trash2, Ban, ShieldCheck, School, Eye, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { UpdateUserDialog } from '../../features/user/UpdateUserDialog';
import { DeleteUserDialog } from '../../features/user/DeleteUserDialog';
import { AccessRole } from "@shared/src/enums/userClass.enum";
import { isAdmin } from '../../lib/role';
import { useAuth } from '../auth/AuthContext';
import { UserInformationCard } from './UserDetailCards';
import { BlockUserDialog } from './BlockUserDialog';
import { UserStatus } from '@shared/src/enums/user.enum';
import type { UserClassResponse } from "@shared/src/dto/getUserClass/getUserClassResponse";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { formatDate } from "../../lib/DateTime";
import { UserClassRoleBadge, UserClassStatusBadge } from "../userClass/UserClassBadge";
import { UserClassStatus, UserClassRole } from "@shared/src/enums/userClass.enum";
import { getPageItems } from "../../lib/pagination";
import { UserClassProvider, useUserClass } from "../userClass/UserClassContext";
import { CreateUserClassDialog } from "../userClass/CreateUserClassDialog";
import { UpdateUserClassDialog } from "../userClass/UpdateUserClassDialog";
import { DeleteUserClassDialog } from "../userClass/DeleteUserClassDialog";
import type { UserClassPublicDTO } from "../userClass/types";
import { asWithData, WithData } from "../../lib/entityTypes";
import { useClass } from "../class/ClassContext";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../ui/alert-dialog";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger } from "../../ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

const PAGE_SIZES = [10, 20, 50];

export const UserDetailPage: React.FC = () => {

  const { userId: userIdString } = useParams();
  const userId = userIdString;
  if (!userId) throw new Error("Missing userId");

  const { currentUser: authUser } = useAuth();
  const isAdministrator = isAdmin(authUser?.role);
  return (
    <UserClassProvider>
      <UserDetailContent userId={userId} authUser={authUser} isAdministrator={isAdministrator} />
    </UserClassProvider>
  );
};

function UserDetailContent({
  userId,
  authUser,
  isAdministrator,
}: {
  userId: string;
  authUser: ReturnType<typeof useAuth>["currentUser"];
  isAdministrator: boolean;
}) {
  const { currentUser, fetchUser } = useUser();
  const activeUser = currentUser?.data.userId === userId ? currentUser : null;
  const [userClasses, setUserClasses] = useState<UserClassPublicDTO[]>([]);
  const [loadingUserClasses, setLoadingUserClasses] = useState(false);
  const isOwnProfile = authUser?.userId === userId;
  const canViewUserClasses = true;
  const { classes, fetchClasses } = useClass();
  const { updateUserClass } = useUserClass();
  const [totalClasses, setTotalClasses] = useState(0);
  const [classCounts, setClassCounts] = useState({ active: 0, suspended: 0 });
  const [membershipStatus, setMembershipStatus] = useState<UserClassStatus>(UserClassStatus.ACTIVE);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [createMembershipOpen, setCreateMembershipOpen] = useState(false);
  const [updateMembership, setUpdateMembership] = useState<WithData<UserClassPublicDTO> | null>(null);
  const [deleteMembership, setDeleteMembership] = useState<WithData<UserClassPublicDTO> | null>(null);
  const [membershipToSuspend, setMembershipToSuspend] = useState<UserClassPublicDTO | null>(null);
  const canCreateMembership = isAdministrator || authUser?.classRoles?.includes(UserClassRole.TEACHER);
  const totalPages = Math.max(1, Math.ceil(totalClasses / pageSize));
  const pageItems = getPageItems(page, totalPages);

  useEffect(() => {
    void fetchUser(userId);
  }, [userId]);

  useEffect(() => {
    if (canCreateMembership) void fetchClasses();
  }, [canCreateMembership]);

  useEffect(() => {
    if (!activeUser || !canViewUserClasses) {
      setUserClasses([]);
      setTotalClasses(0);
      return;
    }
    let active = true;
    setLoadingUserClasses(true);
    void api.get<{
      items: (UserClassResponse & { classUserCount: number })[];
      total: number;
      statusCounts: { active: number; suspended: number };
    }>(
      `/users/${userId}/classes`,
      { params: { page, pageSize, ...(isAdministrator ? { status: membershipStatus } : {}) } },
    ).then(({ data }) => {
      if (active) {
        setUserClasses(data.items.map(item => ({
          ...item,
          enrolledAt: new Date(item.enrolledAt),
          user: {
            ...item.user,
            createdAt: new Date(item.user.createdAt),
            updatedAt: new Date(item.user.updatedAt),
            deletedAt: item.user.deletedAt ? new Date(item.user.deletedAt) : null,
          },
          class: {
            ...item.class,
            createdAt: new Date(item.class.createdAt),
            updatedAt: new Date(item.class.updatedAt),
          },
        })));
        setTotalClasses(data.total);
        setClassCounts(data.statusCounts);
      }
    }).catch(error => {
      if (active) handleApiError(error);
    }).finally(() => {
      if (active) setLoadingUserClasses(false);
    });
    return () => { active = false; };
  }, [userId, activeUser, canViewUserClasses, isAdministrator, membershipStatus, page, pageSize]);

  const [openEdit, setOpenEdit] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [openBlock, setOpenBlock] = useState(false);

  const handleEdit = () => {
    setOpenEdit(true);
  }
  const handleDelete = () => {
    setOpenDelete(true);
  }

  const handleSuccess = () => {
    void fetchUser(userId);
    void refreshUserClasses();
    setOpenEdit(false);
    setOpenDelete(false);
    setOpenBlock(false);
  }

  const refreshUserClasses = async () => {
    if (!canViewUserClasses) return;
    try {
      const { data } = await api.get<{
        items: (UserClassResponse & { classUserCount: number })[];
        total: number;
        statusCounts: { active: number; suspended: number };
      }>(
        `/users/${userId}/classes`,
        { params: { page, pageSize, ...(isAdministrator ? { status: membershipStatus } : {}) } },
      );
      setUserClasses(data.items.map(item => ({
        ...item,
        enrolledAt: new Date(item.enrolledAt),
        user: {
          ...item.user,
          createdAt: new Date(item.user.createdAt),
          updatedAt: new Date(item.user.updatedAt),
          deletedAt: item.user.deletedAt ? new Date(item.user.deletedAt) : null,
        },
        class: {
          ...item.class,
          createdAt: new Date(item.class.createdAt),
          updatedAt: new Date(item.class.updatedAt),
        },
      })));
      setTotalClasses(data.total);
      setClassCounts(data.statusCounts);
    } catch (error) {
      handleApiError(error);
    }
  };

  const changeMembershipTab = (nextStatus: UserClassStatus) => {
    setMembershipStatus(nextStatus);
    setPage(1);
  };

  const changeMembershipStatus = async () => {
    if (!membershipToSuspend) return;
    try {
      await updateUserClass(membershipToSuspend.userClassId, {
        status: membershipToSuspend.status === UserClassStatus.ACTIVE
          ? UserClassStatus.SUSPENDED
          : UserClassStatus.ACTIVE,
      });
      toast.success(membershipToSuspend.status === UserClassStatus.ACTIVE
        ? "Đã cấm người dùng trong lớp"
        : "Đã mở quyền người dùng trong lớp");
      setMembershipToSuspend(null);
      await refreshUserClasses();
    } catch {
      setMembershipToSuspend(null);
    }
  };

  const canUpdateUser = isAdministrator || isOwnProfile;
  const canListUsers = isAdministrator || authUser?.classRoles?.some(
    role => role === AccessRole.TEACHER || role === AccessRole.TEACHER_ASSISTANT,
  );

  return activeUser ? (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" asChild>
          <Link to={canListUsers ? "/users" : "/"}>
            <ArrowLeft className="size-4 mr-2" />
            Quay lại
          </Link>
        </Button>
        <div className='flex-1'>
          <h1 className="text-3xl">{activeUser.data.name}</h1>
          <p className="text-gray-500 mt-1">Hồ sơ người dùng</p>
        </div>
        {canUpdateUser && <Button
          variant="outline"
          size="sm"
          onClick={handleEdit}
        >
          <Pencil className="size-4 mr-2" />
          Chỉnh sửa
        </Button>}
        {isAdministrator && authUser?.userId !== userId && <Button
          variant="outline"
          size="sm"
          onClick={() => setOpenBlock(true)}
          className={activeUser.data.status === UserStatus.SUSPENDED
            ? "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
            : "border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100"}
        >
          {activeUser.data.status === UserStatus.SUSPENDED
            ? <ShieldCheck className="size-4 mr-2" />
            : <Ban className="size-4 mr-2" />}
          {activeUser.data.status === UserStatus.SUSPENDED ? "Bỏ chặn người dùng" : "Chặn người dùng"}
        </Button>}
        {isAdministrator && <Button
          variant="destructive"
          size="sm"
          onClick={handleDelete}
        >
          <Trash2 className="size-4 mr-2" />
          Xóa người dùng
        </Button>}
        {canUpdateUser && <UpdateUserDialog open={openEdit} onOpenChange={setOpenEdit} user={activeUser} onSuccess={handleSuccess} />}
        {isAdministrator && authUser?.userId !== userId && <BlockUserDialog open={openBlock} onOpenChange={setOpenBlock} user={activeUser} onSuccess={handleSuccess} />}
        {isAdministrator && <DeleteUserDialog open={openDelete} onOpenChange={setOpenDelete} user={activeUser} onSuccess={handleSuccess} />}
      </div>

      <div className="space-y-6">
        <UserInformationCard user={activeUser.data} canManageAvatar={canUpdateUser} />
        {canViewUserClasses && (
          <section>
            <Card>
              <CardHeader className="flex flex-row items-center gap-4 space-y-0">
                <div className="min-w-0 flex-1">
                  <CardTitle>Danh sách lớp học ({totalClasses})</CardTitle>
                </div>
                {canCreateMembership && (
                  <Button
                    className="bg-blue-600 text-white hover:bg-blue-700"
                    onClick={() => setCreateMembershipOpen(true)}
                  >
                    <Plus className="mr-2 size-4" />Thêm người dùng
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {isAdministrator && (
                  <Tabs value={membershipStatus} onValueChange={value => changeMembershipTab(value as UserClassStatus)}>
                    <TabsList className="h-auto gap-6 rounded-none bg-transparent p-0">
                      <TabsTrigger
                        value={UserClassStatus.ACTIVE}
                        className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
                      >
                        Đang hoạt động <span className="ml-1 text-xs text-muted-foreground">{classCounts.active}</span>
                      </TabsTrigger>
                      <TabsTrigger
                        value={UserClassStatus.SUSPENDED}
                        className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
                      >
                        Đã bị chặn <span className="ml-1 rounded-full bg-red-50 px-1.5 py-0.5 text-xs text-red-700">{classCounts.suspended}</span>
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                )}
                {loadingUserClasses ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Đang tải danh sách lớp học...</p>
                ) : userClasses.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Người dùng chưa tham gia lớp học nào.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                          <TableHead className="font-semibold text-slate-700">Tên lớp học</TableHead>
                          <TableHead className="font-semibold text-slate-700">Mô tả</TableHead>
                          <TableHead className="font-semibold text-slate-700">Vai trò</TableHead>
                          <TableHead className="font-semibold text-slate-700">Trạng thái</TableHead>
                          <TableHead className="font-semibold text-slate-700">Ngày tham gia</TableHead>
                          <TableHead className="text-right font-semibold text-slate-700">Hành động</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {userClasses.map(membership => (
                          <TableRow key={membership.userClassId} className="hover:bg-[#eef5ff]">
                            <TableCell>
                              <div className="space-y-1">
                                <Link
                                  to={`/classes/${membership.class.classId}`}
                                  className="flex items-center gap-2 font-medium text-blue-700 hover:underline"
                                >
                                  <School className="size-4 shrink-0" />
                                  {membership.class.name}
                                </Link>
                                <p className="pl-6 text-xs text-muted-foreground">
                                  {membership.classUserCount ?? 0} người dùng
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-md whitespace-normal">{membership.class.description || "—"}</TableCell>
                            <TableCell><UserClassRoleBadge role={membership.role} /></TableCell>
                            <TableCell><UserClassStatusBadge status={membership.status} /></TableCell>
                            <TableCell>{formatDate(membership.enrolledAt)}</TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-1">
                                <Button variant="outline" size="icon" className="size-8" aria-label="Xem hồ sơ lớp" asChild>
                                  <Link to={`/user-classes/${membership.userClassId}`}><Eye className="size-4" /></Link>
                                </Button>
                                {isAdministrator && (
                                  <>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className="size-8"
                                      aria-label="Chỉnh sửa"
                                      onClick={() => setUpdateMembership(asWithData(membership))}
                                    >
                                      <Pencil className="size-4 text-blue-600" />
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className="size-8"
                                      title={membership.status === UserClassStatus.ACTIVE ? "Cấm người dùng trong lớp" : "Bỏ cấm người dùng trong lớp"}
                                      aria-label={membership.status === UserClassStatus.ACTIVE ? "Cấm người dùng trong lớp" : "Bỏ cấm người dùng trong lớp"}
                                      onClick={() => setMembershipToSuspend(membership)}
                                    >
                                      {membership.status === UserClassStatus.ACTIVE
                                        ? <Ban className="size-4 text-red-600" />
                                        : <ShieldCheck className="size-4 text-green-600" />}
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className="size-8 text-red-600 hover:text-red-700"
                                      aria-label="Xóa"
                                      onClick={() => setDeleteMembership(asWithData(membership))}
                                    >
                                      <Trash2 className="size-4 text-red-600" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 pt-4 pb-3 text-sm text-slate-600">
                  <div className="flex items-center gap-3">
                    <span>
                      Hiển thị {totalClasses === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalClasses)} trong tổng số {totalClasses} lớp học
                    </span>
                    <Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}>
                      <SelectTrigger className="h-8 w-44 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PAGE_SIZES.map(size => <SelectItem key={size} value={String(size)}>{size} hàng / trang</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1 || loadingUserClasses} onClick={() => setPage(current => current - 1)}>
                      <ChevronLeft className="mr-1 size-4" /> Trước
                    </Button>
                    <div className="flex items-center gap-1">
                      {pageItems.map((item, index) => item === "ellipsis"
                        ? <span key={`ellipsis-${index}`} className="px-1 text-slate-500">…</span>
                        : (
                          <Button
                            key={item}
                            variant={item === page ? "default" : "outline"}
                            size="icon"
                            aria-current={item === page ? "page" : undefined}
                            aria-label={`Trang ${item}`}
                            className={`size-8 ${item === page ? "bg-blue-600 text-white hover:bg-blue-700" : "border-slate-300 bg-white"}`}
                            disabled={loadingUserClasses}
                            onClick={() => setPage(item)}
                          >
                            {item}
                          </Button>
                        ))}
                    </div>
                    <Button variant="outline" size="sm" disabled={page >= totalPages || loadingUserClasses} onClick={() => setPage(current => current + 1)}>
                      Sau <ChevronRight className="ml-1 size-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>
        )}
        {activeUser && (
          <>
            <CreateUserClassDialog
              open={createMembershipOpen}
              onOpenChange={setCreateMembershipOpen}
              onSuccess={() => {
                setCreateMembershipOpen(false);
                void refreshUserClasses();
              }}
              fixedUser={activeUser}
              classOptions={classes}
            />
            {updateMembership && (
              <UpdateUserClassDialog
                open
                onOpenChange={open => { if (!open) setUpdateMembership(null); }}
                userClass={updateMembership}
                onSuccess={() => {
                  setUpdateMembership(null);
                  void refreshUserClasses();
                }}
              />
            )}
            {deleteMembership && (
              <DeleteUserClassDialog
                open
                onOpenChange={open => { if (!open) setDeleteMembership(null); }}
                userClass={deleteMembership}
                onSuccess={() => {
                  setDeleteMembership(null);
                  void refreshUserClasses();
                }}
              />
            )}
            <AlertDialog open={!!membershipToSuspend} onOpenChange={open => { if (!open) setMembershipToSuspend(null); }}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {membershipToSuspend?.status === UserClassStatus.ACTIVE ? "Cấm người dùng trong lớp?" : "Mở quyền người dùng trong lớp?"}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {membershipToSuspend?.user.name} · {membershipToSuspend?.class.name}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Hủy</AlertDialogCancel>
                  <AlertDialogAction onClick={event => { event.preventDefault(); void changeMembershipStatus(); }}>
                    Xác nhận
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </div>
  ) : null;
}