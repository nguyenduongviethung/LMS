import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { AccessRole } from "@shared/src/enums/userClass.enum";
import type {
  ClassAssistantOption,
  ClassListItem,
  ClassTeacherOption,
  ListClassesResponse,
} from "@shared/src/dto/listClasses/listClassesResponse";
import { ClassResponse } from "@shared/src/dto/getClass/getClassResponse";
import { WithData, asWithData } from "../../lib/entityTypes";
import { formatDate } from "../../lib/DateTime";
import { getPageItems } from "../../lib/pagination";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { useAuth } from "../auth/AuthContext";
import { classDetailPath, isAdmin } from "../../lib/role";
import { useClass } from "./ClassContext";
import { CreateClassDialog } from "./CreateClassDialog";
import { UpdateClassDialog } from "./UpdateClassDialog";
import { DeleteClassDialog } from "./DeleteClassDialog";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Card, CardContent } from "../../ui/card";
import { Checkbox } from "../../ui/checkbox";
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

type StatusFilter = ClassStatus;
type BulkAction = "open" | "close" | "delete" | null;
const PAGE_SIZES = [10, 20, 50];

const toClassListItem = (item: ClassListItem): ClassListItem => ({
  ...item,
  createdAt: new Date(item.createdAt),
  updatedAt: new Date(item.updatedAt),
});

const getClassDetailPath = (cls: ClassListItem, administrator: boolean) => classDetailPath(
  administrator
    ? AccessRole.ADMIN
    : cls.currentUserRoles.includes(AccessRole.TEACHER)
      ? AccessRole.TEACHER
      : cls.currentUserRoles.includes(AccessRole.TEACHER_ASSISTANT)
        ? AccessRole.TEACHER_ASSISTANT
        : AccessRole.STUDENT,
  cls.classId,
);

export const ClassesPage: React.FC = () => {
  const { currentUser } = useAuth();
  const administrator = isAdmin(currentUser?.role);
  const teacher = currentUser?.classRoles?.includes(AccessRole.TEACHER) ?? false;
  const canManageClasses = administrator;
  const { fetchClasses } = useClass();
  const [classes, setClasses] = useState<ClassListItem[]>([]);
  const [teachers, setTeachers] = useState<ClassTeacherOption[]>([]);
  const [assistants, setAssistants] = useState<ClassAssistantOption[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ open: 0, closed: 0 });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>(ClassStatus.OPEN);
  const [teacherId, setTeacherId] = useState("all");
  const [assistantId, setAssistantId] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bulkAction, setBulkAction] = useState<BulkAction>(null);
  const [classToToggleStatus, setClassToToggleStatus] = useState<ClassListItem | null>(null);
  const [selectedClass, setSelectedClass] = useState<WithData<ClassResponse> | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageItems = getPageItems(page, totalPages);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ListClassesResponse>("/classes/directory", {
        params: {
          page,
          pageSize,
          search: debouncedSearch,
          status,
          ...(teacherId !== "all" ? { teacherId } : {}),
          ...(assistantId !== "all" ? { assistantId } : {}),
        },
      });
      setClasses(data.items.map(toClassListItem));
      setTotal(data.total);
      setCounts(data.statusCounts);
      setSelectedIds([]);
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, status, teacherId, assistantId]);

  useEffect(() => {
    void fetchDirectory();
  }, [fetchDirectory]);

  useEffect(() => {
    void fetchClasses();
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (!administrator && !teacher) return;
    let active = true;
    void Promise.all([
      api.get<ClassTeacherOption[]>("/classes/teacher-options"),
      api.get<ClassAssistantOption[]>("/classes/assistant-options"),
    ])
      .then(([teacherResponse, assistantResponse]) => {
        if (!active) return;
        setTeachers(teacherResponse.data);
        setAssistants(assistantResponse.data);
      })
      .catch(error => handleApiError(error));
    return () => { active = false; };
  }, [administrator, teacher]);

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(total / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [total, page, pageSize]);

  const pageIds = classes.map(cls => cls.classId);
  const selectedPageCount = pageIds.filter(id => selectedIds.includes(id)).length;
  const allPageSelected = pageIds.length > 0 && selectedPageCount === pageIds.length;
  const somePageSelected = selectedPageCount > 0 && !allPageSelected;

  const togglePageSelection = (checked: boolean | "indeterminate") => {
    setSelectedIds(current => {
      const pageSet = new Set(pageIds);
      return [...current.filter(id => !pageSet.has(id)), ...(checked ? pageIds : [])];
    });
  };

  const toggleRowSelection = (classId: string, checked: boolean | "indeterminate") => {
    setSelectedIds(current => checked
      ? [...new Set([...current, classId])]
      : current.filter(id => id !== classId));
  };

  const handleCreate = () => {
    setSelectedClass(null);
    setOpenCreate(true);
  };

  const handleUpdate = (cls: ClassListItem) => {
    setSelectedClass(asWithData(cls));
    setOpenUpdate(true);
  };

  const handleDelete = (cls: ClassListItem) => {
    setSelectedClass(asWithData(cls));
    setOpenDelete(true);
  };

  const handleSuccess = () => {
    void fetchClasses();
    void fetchDirectory();
    setSelectedClass(null);
    setOpenCreate(false);
    setOpenUpdate(false);
    setOpenDelete(false);
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatus(ClassStatus.OPEN);
    setTeacherId("all");
    setAssistantId("all");
    setPage(1);
  };

  const exportClasses = async () => {
    setExporting(true);
    try {
      const { data } = await api.get<Blob>("/classes/export", {
        params: {
          search: debouncedSearch,
          status,
          ...(teacherId !== "all" ? { teacherId } : {}),
          ...(assistantId !== "all" ? { assistantId } : {}),
        },
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "classes.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleApiError(error);
    } finally {
      setExporting(false);
    }
  };

  const submitBulkAction = async () => {
    if (!bulkAction || selectedIds.length === 0) return;
    setBusy(true);
    try {
      if (bulkAction === "delete") {
        await api.patch("/classes/bulk/delete", { classIds: selectedIds });
        toast.success(`Đã xóa ${selectedIds.length} lớp học`);
      } else {
        const nextStatus = bulkAction === "close" ? ClassStatus.CLOSED : ClassStatus.OPEN;
        await api.patch("/classes/bulk/status", { classIds: selectedIds, status: nextStatus });
        toast.success(bulkAction === "close"
          ? `Đã đóng ${selectedIds.length} lớp học`
          : `Đã mở ${selectedIds.length} lớp học`);
      }
      setSelectedIds([]);
      setBulkAction(null);
      await Promise.all([fetchDirectory(), fetchClasses()]);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusy(false);
    }
  };

  const toggleClassStatus = async () => {
    if (!classToToggleStatus) return;
    setBusy(true);
    const nextStatus = classToToggleStatus.status === ClassStatus.OPEN
      ? ClassStatus.CLOSED
      : ClassStatus.OPEN;
    try {
      await api.patch("/classes/bulk/status", {
        classIds: [classToToggleStatus.classId],
        status: nextStatus,
      });
      toast.success(nextStatus === ClassStatus.CLOSED ? "Đã khóa lớp học" : "Đã mở khóa lớp học");
      setClassToToggleStatus(null);
      await Promise.all([fetchDirectory(), fetchClasses()]);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusy(false);
    }
  };

  const setStatusFilter = (nextStatus: StatusFilter) => {
    setStatus(nextStatus);
    setPage(1);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl">Quản Lý Lớp Học</h1>
          <p className="mt-1 text-gray-500">Quản lý danh sách lớp học trong hệ thống</p>
        </div>
        {administrator && (
          <Button onClick={handleCreate} className="bg-blue-600 text-white hover:bg-blue-700">
            <Plus className="mr-2 size-4" />
            Thêm lớp học
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <Tabs
          value={status}
          onValueChange={value => setStatusFilter(value as ClassStatus)}
        >
          {administrator && <div className="border-b px-4 pt-3">
            <TabsList className="h-auto gap-6 rounded-none bg-transparent p-0">
              <TabsTrigger
                value={ClassStatus.OPEN}
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Đang mở <span className="ml-1 text-xs text-muted-foreground">{counts.open}</span>
              </TabsTrigger>
              <TabsTrigger
                value={ClassStatus.CLOSED}
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Đã đóng <span className="ml-1 rounded-full bg-red-50 px-1.5 py-0.5 text-xs text-red-700">{counts.closed}</span>
              </TabsTrigger>
            </TabsList>
          </div>}
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <div className="relative min-w-48 max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <Input
                aria-label="Tìm kiếm lớp học"
                placeholder="Tìm kiếm lớp học..."
                value={search}
                onChange={event => setSearch(event.target.value)}
                className="border-slate-300 bg-white pl-9"
              />
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              {(administrator || teacher) && (
                <>
                  <Select value={teacherId} onValueChange={value => { setTeacherId(value); setPage(1); }}>
                    <SelectTrigger className="w-48 border-slate-300 bg-white">
                      <SelectValue placeholder="Giáo viên: Tất cả" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Giáo viên: Tất cả</SelectItem>
                      {teachers.map(item => (
                        <SelectItem key={item.userId} value={item.userId}>Giáo viên: {item.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={assistantId} onValueChange={value => { setAssistantId(value); setPage(1); }}>
                    <SelectTrigger className="w-48 border-slate-300 bg-white">
                      <SelectValue placeholder="Trợ giảng: Tất cả" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Trợ giảng: Tất cả</SelectItem>
                      {assistants.map(item => (
                        <SelectItem key={item.userId} value={item.userId}>Trợ giảng: {item.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="border-slate-300">
                    <ListFilter className="mr-2 size-4" />
                    Bộ lọc{teacherId !== "all" || assistantId !== "all" ? " •" : ""}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => { setTeacherId("all"); setPage(1); }}>Xóa lọc giáo viên</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => { setAssistantId("all"); setPage(1); }}>Xóa lọc trợ giảng</DropdownMenuItem>
                  <DropdownMenuItem onSelect={resetFilters}>Xóa tất cả bộ lọc</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {administrator && (
                <Button variant="outline" className="border-slate-300" onClick={() => void exportClasses()} disabled={exporting}>
                  <Download className="mr-2 size-4" />
                  {exporting ? "Đang xuất..." : "Xuất dữ liệu"}
                </Button>
              )}
            </div>
          </div>

          {selectedIds.length > 0 && administrator && (
            <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-[#eff4ff] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-[4px] border border-blue-600 bg-blue-600 text-white">
                  <Check className="size-3" />
                </span>
                <span className="text-sm font-medium text-slate-700">
                  Đã chọn {selectedIds.length} lớp học
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {administrator && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setBulkAction("close")}
                      className="border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200 hover:text-amber-900"
                    >
                      <Ban className="mr-2 size-4" />
                      Đóng lớp
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setBulkAction("open")}
                      className="border-green-300 bg-green-100 text-green-900 hover:bg-green-200 hover:text-green-900"
                    >
                      <Check className="mr-2 size-4" />
                      Mở lớp
                    </Button>
                  </>
                )}
                {administrator && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setBulkAction("delete")}
                    className="border-red-300 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-700"
                  >
                    <Trash2 className="mr-2 size-4" />
                    Xóa lớp
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                  <X className="mr-2 size-4" />
                  Hủy chọn
                </Button>
              </div>
            </div>
          )}

          <div className="w-full">
            <div aria-hidden="true" className="border-b" />
            <Table>
              <TableHeader>
                <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                  {canManageClasses && <TableHead className="w-12 px-4">
                    <Checkbox
                      aria-label="Chọn tất cả lớp học trên trang"
                      checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                      onCheckedChange={togglePageSelection}
                      disabled={pageIds.length === 0}
                      className="border-slate-300 bg-white data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white data-[state=indeterminate]:border-blue-600 data-[state=indeterminate]:bg-blue-600 data-[state=indeterminate]:text-white"
                    />
                  </TableHead>}
                  <TableHead className="pl-6">Tên lớp học</TableHead>
                  <TableHead>Giáo viên / Trợ giảng</TableHead>
                  <TableHead>Mô tả</TableHead>
                  <TableHead>Sĩ số</TableHead>
                  <TableHead>Học phí / buổi</TableHead>
                  <TableHead>Ngày tạo</TableHead>
                  <TableHead>Cập nhật lần cuối</TableHead>
                  {administrator && <TableHead className="w-[168px] px-4 text-right">Hành động</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={canManageClasses ? 9 : 7} className="h-24 text-center text-muted-foreground">Đang tải lớp học...</TableCell></TableRow>
                ) : classes.length === 0 ? (
                  <TableRow><TableCell colSpan={canManageClasses ? 9 : 7} className="h-24 text-center text-muted-foreground">Không tìm thấy lớp học</TableCell></TableRow>
                ) : classes.map(cls => (
                  <TableRow key={cls.classId} className="hover:bg-[#eef5ff]">
                    {canManageClasses && <TableCell className="px-4">
                      <Checkbox
                        aria-label={`Chọn lớp ${cls.name}`}
                        checked={selectedIds.includes(cls.classId)}
                        onCheckedChange={checked => toggleRowSelection(cls.classId, checked)}
                        className="border-slate-300 bg-white data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white"
                      />
                    </TableCell>}
                    <TableCell className="pl-6 font-medium">
                      <Link
                        to={getClassDetailPath(cls, administrator)}
                        className="text-blue-700 hover:underline"
                      >
                        {cls.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {cls.teachers.map(person => (
                          <div key={person.userId} className="flex items-center gap-2">
                            <UserRound className="size-4 shrink-0 text-blue-600" />
                            <span>{person.name}</span>
                          </div>
                        ))}
                        {cls.teacherAssistants.map(person => (
                          <div key={person.userId} className="flex items-center gap-2">
                            <Users className="size-4 shrink-0 text-purple-600" />
                            <span>{person.name}</span>
                          </div>
                        ))}
                        {cls.teachers.length === 0 && cls.teacherAssistants.length === 0 && <span>-</span>}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate">{cls.description || "-"}</TableCell>
                    <TableCell>{cls.currentStudentCount} / {cls.totalStudentCount} học sinh</TableCell>
                    <TableCell>
                      {cls.defaultTuition !== null
                        ? `${new Intl.NumberFormat("vi-VN").format(cls.defaultTuition)} đ`
                        : "-"}
                    </TableCell>
                    <TableCell>{formatDate(cls.createdAt)}</TableCell>
                    <TableCell>{formatDate(cls.updatedAt)}</TableCell>
                    {administrator && <TableCell className="px-4">
                      <div className="flex justify-end gap-1">
                        {administrator && (
                          <Button variant="outline" size="icon" onClick={() => handleUpdate(cls)} className="size-8 rounded-lg" aria-label={`Sửa ${cls.name}`}>
                            <Pencil className="size-4 text-blue-600" />
                          </Button>
                        )}
                        {administrator && (
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setClassToToggleStatus(cls)}
                            disabled={busy}
                            className="size-8 rounded-lg"
                            aria-label={cls.status === ClassStatus.OPEN ? `Khóa ${cls.name}` : `Mở khóa ${cls.name}`}
                            title={cls.status === ClassStatus.OPEN ? "Khóa lớp" : "Mở khóa lớp"}
                          >
                            {cls.status === ClassStatus.OPEN
                              ? <Ban className="size-4 text-amber-600" />
                              : <Check className="size-4 text-green-600" />}
                          </Button>
                        )}
                        {administrator && (
                          <Button variant="outline" size="icon" onClick={() => handleDelete(cls)} className="size-8 rounded-lg" aria-label={`Xóa ${cls.name}`}>
                            <Trash2 className="size-4 text-red-600" />
                          </Button>
                        )}
                      </div>
                    </TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 pt-4 pb-3 text-sm text-slate-600">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>Hiển thị {total === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} trên {total} lớp học</span>
              <Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}>
                <SelectTrigger className="h-8 w-44 border-slate-300 bg-white">
                  <SelectValue />
                </SelectTrigger>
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
        </Tabs>
      </Card>

      {!selectedClass && <CreateClassDialog open={openCreate} onOpenChange={setOpenCreate} onSuccess={handleSuccess} />}
      {selectedClass && <UpdateClassDialog open={openUpdate} onOpenChange={setOpenUpdate} onSuccess={handleSuccess} cls={selectedClass} />}
      {selectedClass && <DeleteClassDialog open={openDelete} onOpenChange={setOpenDelete} onSuccess={handleSuccess} cls={selectedClass} />}

      <AlertDialog open={bulkAction !== null} onOpenChange={open => { if (!open) setBulkAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bulkAction === "delete" ? "Xác nhận xóa lớp học" : bulkAction === "close" ? "Xác nhận đóng lớp" : "Xác nhận mở lớp"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {bulkAction === "delete"
                ? `Bạn có chắc chắn muốn xóa ${selectedIds.length} lớp học đã chọn?`
                : `Bạn có chắc chắn muốn ${bulkAction === "close" ? "đóng" : "mở"} ${selectedIds.length} lớp học đã chọn?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                onClick={event => { event.preventDefault(); void submitBulkAction(); }}
                disabled={busy}
                className={bulkAction === "delete" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}
              >
                {busy ? "Đang xử lý..." : bulkAction === "delete" ? "Xóa lớp" : bulkAction === "close" ? "Đóng lớp" : "Mở lớp"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={classToToggleStatus !== null}
        onOpenChange={open => { if (!open && !busy) setClassToToggleStatus(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {classToToggleStatus?.status === ClassStatus.OPEN ? "Khóa lớp học?" : "Mở khóa lớp học?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {classToToggleStatus?.status === ClassStatus.OPEN
                ? `Học viên và nhân viên sẽ không thể truy cập lớp ${classToToggleStatus.name} cho đến khi lớp được mở lại.`
                : `Lớp ${classToToggleStatus?.name} sẽ được mở lại cho người dùng có quyền truy cập.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                onClick={event => { event.preventDefault(); void toggleClassStatus(); }}
                disabled={busy}
                className={classToToggleStatus?.status === ClassStatus.OPEN ? "bg-amber-600 text-white hover:bg-amber-700" : "bg-green-600 text-white hover:bg-green-700"}
              >
                {busy ? "Đang xử lý..." : classToToggleStatus?.status === ClassStatus.OPEN ? "Khóa lớp" : "Mở khóa lớp"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
