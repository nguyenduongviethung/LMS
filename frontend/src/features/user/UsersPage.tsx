import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  GraduationCap,
  ListFilter,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { UserRole, UserStatus } from "@shared/src/enums/user.enum";
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { GetUsersResponse } from "@shared/src/dto/getUsers/getUsersResponse";
import { WithData, asWithData } from "../../lib/entityTypes";
import { formatDate } from "../../lib/DateTime";
import { getPageItems } from "../../lib/pagination";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { useAuth } from "../auth/AuthContext";
import { UpdateUserDialog } from "./UpdateUserDialog";
import { CreateUserDialog } from "./CreateUserDialog";
import { DeleteUserDialog } from "./DeleteUserDialog";
import { BlockUserDialog } from "./BlockUserDialog";
import { getUserInitialsColor, UserRoleBadge } from "./UserBadge";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Card, CardContent } from "../../ui/card";
import { Checkbox } from "../../ui/checkbox";
import { Avatar, AvatarFallback } from "../../ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "../../ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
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

type UserListResponse = {
  items: GetUsersResponse[];
  page: number;
  pageSize: number;
  total: number;
  statusCounts: { active: number; suspended: number };
};

const PAGE_SIZES = [10, 20, 50];
export const UsersPage: React.FC = () => {
  const { currentUser: authUser } = useAuth();
  const administrator = authUser?.role === UserRole.ADMIN;
  const [users, setUsers] = useState<WithData<UserResponse>[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ active: 0, suspended: 0 });
  const [organizations, setOrganizations] = useState<string[]>([]);
  const [status, setStatus] = useState<UserStatus>(UserStatus.ACTIVE);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState("all");
  const [organization, setOrganization] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [bulkAction, setBulkAction] = useState<"status" | "delete" | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [openBlock, setOpenBlock] = useState(false);
  const [selectedUser, setSelectedUser] = useState<WithData<UserResponse> | null>(null);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageItems = getPageItems(page, totalPages);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<UserListResponse>("/users", {
        params: {
          page,
          pageSize,
          status,
          search: debouncedSearch,
          ...(role !== "all" ? { role } : {}),
          ...(organization !== "all" ? { organization } : {}),
        },
      });
      setUsers(data.items.map(item => asWithData({
        ...item,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
        birthDate: item.birthDate ? new Date(item.birthDate) : null,
      } as UserResponse)));
      setTotal(data.total);
      setCounts(data.statusCounts);
      setSelectedIds([]);
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, status, debouncedSearch, role, organization]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(total / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [total, page, pageSize]);

  useEffect(() => {
    let active = true;
    void api.get<string[]>("/users/organizations")
      .then(({ data }) => { if (active) setOrganizations(data); })
      .catch(error => handleApiError(error));
    return () => { active = false; };
  }, []);

  const selectablePageIds = users
    .filter(({ data }) => data.userId !== authUser?.userId && data.role !== UserRole.ADMIN)
    .map(({ data }) => data.userId);
  const selectedPageCount = selectablePageIds.filter(id => selectedIds.includes(id)).length;
  const allPageSelected = selectablePageIds.length > 0 && selectedPageCount === selectablePageIds.length;
  const somePageSelected = selectedPageCount > 0 && !allPageSelected;

  const setPageStatus = (nextStatus: UserStatus) => {
    setStatus(nextStatus);
    setPage(1);
    setSelectedIds([]);
  };

  const openUpdateDialog = (user: WithData<UserResponse>) => {
    setSelectedUser(user);
    setOpenUpdate(true);
  };

  const openDeleteDialog = (user: WithData<UserResponse>) => {
    setSelectedUser(user);
    setOpenDelete(true);
  };

  const openBlockDialog = (user: WithData<UserResponse>) => {
    setSelectedUser(user);
    setOpenBlock(true);
  };

  const openCreateDialog = () => {
    setSelectedUser(null);
    setOpenCreate(true);
  };

  const handleSuccess = () => {
    void fetchUsers();
    setSelectedUser(null);
    setOpenCreate(false);
    setOpenUpdate(false);
    setOpenDelete(false);
    setOpenBlock(false);
  };

  const exportUsers = async () => {
    setExporting(true);
    try {
      const { data } = await api.get<Blob>("/users/export", {
        params: {
          status,
          search,
          ...(role !== "all" ? { role } : {}),
          ...(organization !== "all" ? { organization } : {}),
        },
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "users.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleApiError(error);
    } finally {
      setExporting(false);
    }
  };

  const runBulkAction = async () => {
    if (!bulkAction || selectedIds.length === 0) return;
    try {
      if (bulkAction === "delete") {
        await api.patch("/users/bulk/delete", { userIds: selectedIds });
        toast.success(`Đã xóa ${selectedIds.length} người dùng`);
      } else {
        const nextStatus = status === UserStatus.ACTIVE ? UserStatus.SUSPENDED : UserStatus.ACTIVE;
        await api.patch("/users/bulk/status", { userIds: selectedIds, status: nextStatus });
        toast.success(nextStatus === UserStatus.SUSPENDED
          ? `Đã chặn ${selectedIds.length} người dùng`
          : `Đã bỏ chặn ${selectedIds.length} người dùng`);
      }
      setBulkAction(null);
      setSelectedIds([]);
      await fetchUsers();
    } catch (error) {
      handleApiError(error);
    }
  };

  const togglePageSelection = (checked: boolean | "indeterminate") => {
    setSelectedIds(current => {
      const selectedOnPage = new Set(selectablePageIds);
      const outsidePage = current.filter(id => !selectedOnPage.has(id));
      const onPage = checked ? selectablePageIds : [];
      return [...outsidePage, ...onPage];
    });
  };

  const toggleRowSelection = (userId: string, checked: boolean | "indeterminate") => {
    if (userId === authUser?.userId || users.some(({ data }) => data.userId === userId && data.role === UserRole.ADMIN)) return;
    setSelectedIds(current => checked
      ? [...new Set([...current, userId])]
      : current.filter(id => id !== userId));
  };

  const rolePills = (user: UserResponse) => {
    return <UserRoleBadge role={user.role} />;
  };

  const renderUsers = () => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="border-b bg-[#faf9fc] hover:bg-[#faf9fc]">
            {administrator && <TableHead className="w-14 px-4 text-center">
              <div className="flex justify-center">
                <Checkbox
                  aria-label="Chọn tất cả trên trang"
                  checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                  onCheckedChange={togglePageSelection}
                  className="data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white"
                />
              </div>
            </TableHead>}
            <TableHead className="pl-6 font-semibold text-slate-700">Họ và tên</TableHead>
            <TableHead className="font-semibold text-slate-700">Đơn vị / Tổ chức</TableHead>
            <TableHead className="font-semibold text-slate-700">Vai trò</TableHead>
            <TableHead className="font-semibold text-slate-700">Ngày tạo</TableHead>
            <TableHead className="font-semibold text-slate-700">Cập nhật lần cuối</TableHead>
            {administrator && <TableHead className="px-5 text-right font-semibold text-slate-700">Hành động</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map(({ data: user }) => (
            <TableRow
              key={user.userId}
              className={`border-b hover:bg-[#eef5ff] ${selectedIds.includes(user.userId) ? "bg-[#eef5ff]" : ""}`}
            >
              {administrator && <TableCell className="w-14 px-4 text-center">
                <div className="flex justify-center">
                  <Checkbox
                    aria-label={`Chọn ${user.name}`}
                    checked={selectedIds.includes(user.userId)}
                    disabled={user.userId === authUser?.userId || user.role === UserRole.ADMIN}
                    onCheckedChange={checked => toggleRowSelection(user.userId, checked)}
                    className="data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white"
                  />
                </div>
              </TableCell>}
              <TableCell className="pl-6">
                <Link
                  to={`/users/${user.userId}`}
                  className="flex min-w-52 items-center gap-3"
                  aria-label={`Xem hồ sơ ${user.name}`}
                >
                  <Avatar className={`size-9 text-white ${getUserInitialsColor(user.name)}`}>
                    <AvatarFallback className={`font-medium text-white ${getUserInitialsColor(user.name)}`}>
                      {user.name.trim().slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </Link>
              </TableCell>
              <TableCell>
                <div className="min-w-48 space-y-1.5">
                  {user.studyPlace && (
                    <p className="flex items-center gap-2 text-sm">
                      <GraduationCap className="size-4 shrink-0 text-muted-foreground" />
                      <span>{user.studyPlace}</span>
                    </p>
                  )}
                  {user.workPlace && (
                    <p className="flex items-center gap-2 text-sm">
                      <Building2 className="size-4 shrink-0 text-muted-foreground" />
                      <span>{user.workPlace}</span>
                    </p>
                  )}
                </div>
              </TableCell>
              <TableCell>{rolePills(user)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(user.createdAt)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(user.updatedAt)}</TableCell>
              {administrator && <TableCell className="px-5">
                <div className="flex justify-end gap-1">
                  {administrator && <Button variant="outline" size="icon" className="size-8" title="Chỉnh sửa" onClick={() => openUpdateDialog(asWithData(user))}>
                    <Pencil className="size-4 text-blue-600" />
                  </Button>}
                  {administrator && user.role !== UserRole.ADMIN && user.userId !== authUser?.userId && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      title={user.status === UserStatus.SUSPENDED ? "Bỏ chặn người dùng" : "Chặn người dùng"}
                      onClick={() => openBlockDialog(asWithData(user))}
                    >
                      {user.status === UserStatus.SUSPENDED
                        ? <ShieldCheck className="size-4 text-green-600" />
                        : <Ban className="size-4 text-red-600" />}
                    </Button>
                  )}
                  {administrator && user.role !== UserRole.ADMIN && <Button
                    variant="outline"
                    size="icon"
                    className="size-8 text-red-600 hover:text-red-700"
                    title="Xóa"
                    disabled={user.userId === authUser?.userId}
                    onClick={() => openDeleteDialog(asWithData(user))}
                  >
                    <Trash2 className="size-4" />
                  </Button>}
                </div>
              </TableCell>}
            </TableRow>
          ))}
          {!users.length && (
            <TableRow>
              <TableCell colSpan={administrator ? 7 : 5} className="py-12 text-center text-muted-foreground">
                {loading ? "Đang tải người dùng..." : "Không tìm thấy người dùng phù hợp."}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Quản lý người dùng</h1>
          <p className="mt-1 text-gray-500">Quản lý danh sách người dùng, phân quyền và giám sát hoạt động trong hệ thống</p>
        </div>
        {administrator && (
          <Button className="bg-blue-600 text-white hover:bg-blue-700" onClick={openCreateDialog}>
            <Plus className="mr-2 size-4" />
            Thêm người dùng
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <Tabs
          value={status}
          onValueChange={value => setPageStatus(value as UserStatus)}
        >
          {administrator && <div className="border-b px-4 pt-3">
            <TabsList className="h-auto gap-6 rounded-none bg-transparent p-0">
              <TabsTrigger
                value={UserStatus.ACTIVE}
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Đang hoạt động <span className="ml-1 text-xs text-muted-foreground">{counts.active}</span>
              </TabsTrigger>
              <TabsTrigger
                value={UserStatus.SUSPENDED}
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Đã bị chặn <span className="ml-1 rounded-full bg-red-50 px-1.5 py-0.5 text-xs text-red-700">{counts.suspended}</span>
              </TabsTrigger>
            </TabsList>
          </div>}
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <div className="relative min-w-48 max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Tìm kiếm theo tên hoặc email..."
                value={search}
                onChange={event => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className="border-slate-300 bg-white pl-9"
              />
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <Select value={role} onValueChange={value => { setRole(value); setPage(1); }}>
                <SelectTrigger className="w-36 border-slate-300 bg-white"><SelectValue placeholder="Vai trò: Tất cả" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Vai trò: Tất cả</SelectItem>
                  <SelectItem value={UserRole.ADMIN}>Quản trị viên</SelectItem>
                  <SelectItem value={UserRole.USER}>Người dùng</SelectItem>
                </SelectContent>
              </Select>
              <Select value={organization} onValueChange={value => { setOrganization(value); setPage(1); }}>
                <SelectTrigger className="w-44 border-slate-300 bg-white"><SelectValue placeholder="Đơn vị / Tổ chức" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Đơn vị / Tổ chức</SelectItem>
                  {organizations.map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="border-slate-300">
                    <ListFilter className="mr-2 size-4" />
                    Bộ lọc{role !== "all" || organization !== "all" ? " •" : ""}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => { setRole("all"); setPage(1); }}>
                    Xóa lọc vai trò
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => { setOrganization("all"); setPage(1); }}>
                    Xóa lọc đơn vị / tổ chức
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => {
                    setRole("all");
                    setOrganization("all");
                    setSearch("");
                    setPage(1);
                  }}>
                    Xóa tất cả bộ lọc
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" className="border-slate-300" onClick={() => void exportUsers()} disabled={exporting}>
                <Download className="mr-2 size-4" /> {exporting ? "Đang xuất..." : "Xuất dữ liệu"}
              </Button>
            </div>
          </div>
          {selectedIds.length > 0 && administrator && (
            <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-[#eff4ff] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-[4px] border border-blue-600 bg-blue-600 text-white">
                  <Check className="size-3" />
                </span>
                <span className="text-sm font-medium text-slate-700">
                  Đã chọn {selectedIds.length} người dùng
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="outline"
                  className={status === UserStatus.ACTIVE ? "border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100" : "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"}
                  onClick={() => setBulkAction("status")}
                >
                  {status === UserStatus.ACTIVE ? <Ban className="mr-2 size-4" /> : <ShieldCheck className="mr-2 size-4" />}
                  {status === UserStatus.ACTIVE ? "Chặn người dùng" : "Bỏ chặn người dùng"} ({selectedIds.length})
                </Button>
                <Button variant="outline" className="border-red-300 bg-red-50 text-red-700 hover:bg-red-100" onClick={() => setBulkAction("delete")}>
                  <Trash2 className="mr-2 size-4" /> Xóa người dùng ({selectedIds.length})
                </Button>
                <Button variant="ghost" className="text-slate-600" onClick={() => setSelectedIds([])}>
                  <X className="mr-2 size-4" /> Hủy chọn
                </Button>
              </div>
            </div>
          )}
          <CardContent className="p-0 [&:last-child]:pb-0">
            <div aria-hidden="true" className="border-b" />
            {renderUsers()}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 pt-4 pb-3 text-sm text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  Hiển thị {total === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} trong tổng số {total} người dùng
                </span>
                <Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}>
                  <SelectTrigger className="h-8 w-44 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map(size => <SelectItem key={size} value={String(size)}>{size} hàng / trang</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)}>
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
                        disabled={loading}
                        onClick={() => setPage(item)}
                      >
                        {item}
                      </Button>
                    ))}
                </div>
                <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage(current => current + 1)}>
                  Sau <ChevronRight className="ml-1 size-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Tabs>
      </Card>

      <CreateUserDialog open={openCreate} onOpenChange={setOpenCreate} onSuccess={handleSuccess} />
      {selectedUser && <UpdateUserDialog open={openUpdate} onOpenChange={setOpenUpdate} user={selectedUser} onSuccess={handleSuccess} />}
      {selectedUser && <DeleteUserDialog open={openDelete} onOpenChange={setOpenDelete} user={selectedUser} onSuccess={handleSuccess} />}
      {selectedUser && <BlockUserDialog open={openBlock} onOpenChange={setOpenBlock} user={selectedUser} onSuccess={handleSuccess} />}
      <AlertDialog open={bulkAction !== null} onOpenChange={open => { if (!open) setBulkAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bulkAction === "delete" ? "Xác nhận xóa người dùng" : `Xác nhận ${status === UserStatus.ACTIVE ? "chặn" : "bỏ chặn"} người dùng`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {bulkAction === "delete"
                ? `Bạn sẽ xóa mềm ${selectedIds.length} người dùng đã chọn.`
                : `Bạn sẽ ${status === UserStatus.ACTIVE ? "chặn" : "bỏ chặn"} ${selectedIds.length} người dùng đã chọn.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                className={bulkAction === "delete" || status === UserStatus.ACTIVE ? "bg-red-600 text-white hover:bg-red-700" : ""}
                onClick={event => { event.preventDefault(); void runBulkAction(); }}
              >
                Xác nhận
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
