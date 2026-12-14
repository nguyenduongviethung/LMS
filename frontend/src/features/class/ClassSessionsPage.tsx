import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { SessionResponse } from "@shared/src/dto/getSession/getSessionResponse";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { WithData } from "../../lib/entityTypes";
import { formatSessionDateTime } from "../../lib/DateTime";
import { getPageItems } from "../../lib/pagination";
import { classDetailPath, AccessRole } from "../../lib/role";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { useClass } from "./ClassContext";
import { useSession } from "../session/SessionContext";
import { CreateSessionDialog } from "../session/CreateSessionDialog";
import { UpdateSessionDialog } from "../session/UpdateSessionDialog";
import { DeleteSessionDialog } from "../session/DeleteSessionDialog";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Checkbox } from "../../ui/checkbox";
import { Card, CardContent } from "../../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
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

const PAGE_SIZES = [10, 20, 50];
const MAX_BULK_SELECTION = 500;
const ALL_MONTHS = "all";
const UNSCHEDULED = "unassigned";

const sessionMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthLabel = (month: string) => {
  const [year, value] = month.split("-");
  return `Tháng ${value}/${year}`;
};

const compareSessions = (left: SessionResponse, right: SessionResponse) => {
  if (!left.startTime) return right.startTime ? -1 : left.name.localeCompare(right.name);
  if (!right.startTime) return 1;
  return right.startTime.getTime() - left.startTime.getTime();
};

export function ClassSessionsPage({ role }: { role: AccessRole }) {
  const { classId = "" } = useParams<{ classId: string }>();
  const { currentClass, fetchClass } = useClass();
  const { sessions, fetchSessions } = useSession();
  const [openCreate, setOpenCreate] = useState(false);
  const [selectedSession, setSelectedSession] = useState<WithData<SessionResponse> | null>(null);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [openBulkDelete, setOpenBulkDelete] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(ALL_MONTHS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [loadError, setLoadError] = useState("");

  const canManage = role === AccessRole.ADMIN
    || currentClass?.data.currentUserRoles?.includes(UserClassRole.TEACHER) === true;

  useEffect(() => {
    if (!classId) return;
    let active = true;
    setLoading(true);
    setLoadError("");
    void Promise.allSettled([fetchClass(classId), fetchSessions(classId)]).then(results => {
      if (!active) return;
      if (results.some(result => result.status === "rejected")) {
        setLoadError("Không thể tải thông tin buổi học.");
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [classId]);

  const monthOptions = useMemo(() => [...new Set(
    sessions.flatMap(({ data }) => data.startTime ? [sessionMonth(data.startTime)] : []),
  )].sort((a, b) => b.localeCompare(a)), [sessions]);

  const filteredSessions = useMemo(() => sessions
    .map(({ data }) => data)
    .filter(session => {
      if (search.trim() && !session.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) {
        return false;
      }
      if (month === UNSCHEDULED) return session.startTime === null;
      return month === ALL_MONTHS || (session.startTime !== null && sessionMonth(session.startTime) === month);
    })
    .sort(compareSessions), [sessions, search, month]);

  const total = filteredSessions.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageItems = getPageItems(page, totalPages);
  const pageSessions = filteredSessions.slice((page - 1) * pageSize, page * pageSize);
  const selectablePageIds = pageSessions.map(session => session.sessionId);
  const selectedPageCount = selectablePageIds.filter(id => selectedIds.includes(id)).length;
  const allPageSelected = selectablePageIds.length > 0 && selectedPageCount === selectablePageIds.length;
  const somePageSelected = selectedPageCount > 0 && !allPageSelected;

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const reloadSessions = async () => {
    setLoading(true);
    setLoadError("");
    try {
      await fetchSessions(classId);
    } catch {
      setLoadError("Không thể tải thông tin buổi học.");
    } finally {
      setLoading(false);
    }
  };

  const handleSuccess = async () => {
    await reloadSessions();
    setSelectedIds([]);
    setSelectedSession(null);
    setOpenCreate(false);
    setOpenUpdate(false);
    setOpenDelete(false);
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
    setSelectedIds([]);
  };

  const changeMonth = (value: string) => {
    setMonth(value);
    setPage(1);
    setSelectedIds([]);
  };

  const togglePageSelection = (checked: boolean | "indeterminate") => {
    const currentPageIds = new Set(selectablePageIds);
    const outsidePage = selectedIds.filter(id => !currentPageIds.has(id));
    if (checked && outsidePage.length + selectablePageIds.length > MAX_BULK_SELECTION) {
      toast.error(`Có thể chọn tối đa ${MAX_BULK_SELECTION} buổi học cùng lúc`);
      return;
    }
    setSelectedIds(current => {
      const outsidePage = current.filter(id => !currentPageIds.has(id));
      return [...outsidePage, ...(checked ? selectablePageIds : [])];
    });
  };

  const toggleRowSelection = (sessionId: string, checked: boolean | "indeterminate") => {
    if (checked && !selectedIds.includes(sessionId) && selectedIds.length >= MAX_BULK_SELECTION) {
      toast.error(`Có thể chọn tối đa ${MAX_BULK_SELECTION} buổi học cùng lúc`);
      return;
    }
    setSelectedIds(current => checked
      ? [...new Set([...current, sessionId])]
      : current.filter(id => id !== sessionId));
  };

  const exportSessions = async () => {
    setExporting(true);
    try {
      const params: Record<string, string> = { search: search.trim() };
      if (month === UNSCHEDULED) {
        params.unassigned = "true";
      } else if (month !== ALL_MONTHS) {
        const [year, monthNumber] = month.split("-").map(Number);
        params.startTimeFrom = new Date(year, monthNumber - 1, 1).toISOString();
        params.startTimeTo = new Date(year, monthNumber, 1).toISOString();
      }
      const { data } = await api.get<Blob>(`/classes/${classId}/sessions/export`, {
        params,
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "class-sessions.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleApiError(error);
    } finally {
      setExporting(false);
    }
  };

  const bulkDeleteSessions = async () => {
    if (!selectedIds.length) return;
    setBulkDeleting(true);
    try {
      const { data } = await api.patch<{ deleted: number }>(`/classes/${classId}/sessions/bulk/delete`, {
        sessionIds: selectedIds,
      });
      toast.success(`Đã xóa ${data.deleted} buổi học`);
      setSelectedIds([]);
      setOpenBulkDelete(false);
      await reloadSessions();
    } catch (error) {
      handleApiError(error);
    } finally {
      setBulkDeleting(false);
    }
  };

  if (!currentClass) {
    return <p className="text-gray-500">{loadError || "Đang tải thông tin lớp..."}</p>;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <Button variant="outline" asChild>
          <Link to={classDetailPath(role, classId)}><ArrowLeft className="mr-2 size-4" />Quay lại lớp học</Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-semibold">Danh sách buổi học</h1>
          <p className="mt-1 text-gray-500">{currentClass.data.name} · {total} / {sessions.length} buổi học</p>
        </div>
        {canManage && (
          <Button onClick={() => setOpenCreate(true)} className="bg-blue-600 text-white hover:bg-blue-700">
            <Plus className="mr-2 size-4" />Thêm buổi học
          </Button>
        )}
      </header>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="relative min-w-48 max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Tìm kiếm theo tên buổi học..."
              value={search}
              onChange={event => changeSearch(event.target.value)}
              className="border-slate-300 bg-white pl-9"
            />
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <Select value={month} onValueChange={changeMonth}>
              <SelectTrigger className="w-48 border-slate-300 bg-white">
                <SelectValue placeholder="Lọc theo tháng" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_MONTHS}>Tháng: Tất cả</SelectItem>
                <SelectItem value={UNSCHEDULED}>Chưa xếp lịch</SelectItem>
                {monthOptions.map(value => (
                  <SelectItem key={value} value={value}>{monthLabel(value)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="border-slate-300" onClick={() => void exportSessions()} disabled={exporting}>
              <Download className="mr-2 size-4" />{exporting ? "Đang xuất..." : "Xuất dữ liệu"}
            </Button>
          </div>
        </div>

        {canManage && selectedIds.length > 0 && (
          <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-[#eff4ff] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-[4px] border border-blue-600 bg-blue-600 text-white">
                <Check className="size-3" />
              </span>
              <span className="text-sm font-medium text-slate-700">Đã chọn {selectedIds.length} buổi học</span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="outline"
                className="border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                onClick={() => setOpenBulkDelete(true)}
              >
                <Trash2 className="mr-2 size-4" />Xóa buổi học ({selectedIds.length})
              </Button>
              <Button variant="ghost" className="text-slate-600" onClick={() => setSelectedIds([])}>
                <X className="mr-2 size-4" />Hủy chọn
              </Button>
            </div>
          </div>
        )}

        <CardContent className="p-0 [&:last-child]:pb-0">
          <div aria-hidden="true" className="border-b" />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b bg-[#faf9fc] hover:bg-[#faf9fc]">
                  {canManage && <TableHead className="w-14 px-4 text-center">
                    <div className="flex justify-center">
                      <Checkbox
                        aria-label="Chọn tất cả trên trang"
                        checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                        onCheckedChange={togglePageSelection}
                        className="data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white"
                      />
                    </div>
                  </TableHead>}
                  <TableHead className="pl-6 pr-4 font-semibold text-slate-700">Tên buổi học</TableHead>
                  <TableHead className="px-4 font-semibold text-slate-700">Thời gian</TableHead>
                  <TableHead className="px-4 font-semibold text-slate-700">Mô tả</TableHead>
                  {canManage && <TableHead className="px-5 text-right font-semibold text-slate-700">Hành động</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageSessions.map(session => (
                  <TableRow
                    key={session.sessionId}
                    className={`border-b hover:bg-[#eef5ff] ${selectedIds.includes(session.sessionId) ? "bg-[#eef5ff]" : ""}`}
                  >
                    {canManage && <TableCell className="w-14 px-4 text-center">
                      <div className="flex justify-center">
                        <Checkbox
                          aria-label={`Chọn ${session.name}`}
                          checked={selectedIds.includes(session.sessionId)}
                          onCheckedChange={checked => toggleRowSelection(session.sessionId, checked)}
                          className="data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white"
                        />
                      </div>
                    </TableCell>}
                    <TableCell className="pl-6 pr-4">
                      <Link className="font-medium text-blue-700 hover:underline" to={`/sessions/${session.sessionId}`}>
                        {session.name}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-4">
                      {session.startTime ? formatSessionDateTime(session.startTime, session.duration) : "Chưa xếp lịch"}
                    </TableCell>
                    <TableCell className="max-w-[360px] truncate px-4">{session.description || "—"}</TableCell>
                    {canManage && <TableCell className="px-5">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8"
                          title="Chỉnh sửa"
                          onClick={() => { setSelectedSession({ data: session }); setOpenUpdate(true); }}
                        >
                          <Pencil className="size-4 text-blue-600" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 text-red-600 hover:text-red-700"
                          title="Xóa"
                          onClick={() => { setSelectedSession({ data: session }); setOpenDelete(true); }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>}
                  </TableRow>
                ))}
                {!pageSessions.length && (
                  <TableRow>
                    <TableCell colSpan={canManage ? 5 : 3} className="py-12 text-center text-muted-foreground">
                      {loading ? "Đang tải buổi học..." : loadError || "Không tìm thấy buổi học phù hợp."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 pb-3 pt-4 text-sm text-slate-600">
            <div className="flex items-center gap-3">
              <span>
                Hiển thị {total === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} trong tổng số {total} buổi học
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
                <ChevronLeft className="mr-1 size-4" />Trước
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
                Sau<ChevronRight className="ml-1 size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <CreateSessionDialog
        open={openCreate}
        onOpenChange={setOpenCreate}
        onSuccess={handleSuccess}
        classId={classId}
        className={currentClass.data.name}
      />
      {selectedSession && openUpdate && (
        <UpdateSessionDialog
          open={openUpdate}
          onOpenChange={open => { setOpenUpdate(open); if (!open) setSelectedSession(null); }}
          session={selectedSession}
          onSuccess={handleSuccess}
        />
      )}
      {selectedSession && openDelete && (
        <DeleteSessionDialog
          open={openDelete}
          onOpenChange={open => { setOpenDelete(open); if (!open) setSelectedSession(null); }}
          session={selectedSession}
          onSuccess={handleSuccess}
        />
      )}
      <AlertDialog open={openBulkDelete} onOpenChange={open => { if (!bulkDeleting) setOpenBulkDelete(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa buổi học</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa {selectedIds.length} buổi học đã chọn không?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkDeleting}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                disabled={bulkDeleting}
                onClick={event => { event.preventDefault(); void bulkDeleteSessions(); }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {bulkDeleting ? "Đang xóa..." : "Xóa buổi học"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
