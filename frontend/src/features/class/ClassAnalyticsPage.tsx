import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { isAdmin } from "../../lib/role";
import { formatDate } from "../../lib/DateTime";
import { getPageItems } from "../../lib/pagination";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { useAuth } from "../auth/AuthContext";
import { useClass } from "./ClassContext";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { Button } from "../../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Textarea } from "../../ui/textarea";
import { Label } from "../../ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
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

type ReviewRow = {
  userClassId: string;
  userId: string;
  name: string;
  review: {
    reviewId: string;
    content: string;
    createdAt: string;
    reviewer: { userId: string; name: string };
  };
};

type UnreviewedRow = {
  userClassId: string;
  userId: string;
  name: string;
  reviewer: { userId: string; name: string };
};

type ReviewResponse = {
  items: ReviewRow[];
  page: number;
  pageSize: number;
  total: number;
  reviewedCount: number;
  studentTotal: number;
  reviewers: { userId: string; name: string }[];
  students: { userId: string; name: string }[];
  unreviewed: UnreviewedRow[];
  unreviewedTotal: number;
};

const PAGE_SIZES = [10, 20, 50];

const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthLabel = (date: Date) =>
  `Tháng ${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;

export const ClassAnalyticsPage: React.FC = () => {
  const { classId = "" } = useParams<{ classId: string }>();
  const { currentUser } = useAuth();
  const { currentClass, fetchClass } = useClass();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [reviewerId, setReviewerId] = useState("all");
  const [studentId, setStudentId] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [unreviewed, setUnreviewed] = useState<UnreviewedRow[]>([]);
  const [reviewers, setReviewers] = useState<{ userId: string; name: string }[]>([]);
  const [students, setStudents] = useState<{ userId: string; name: string }[]>([]);
  const [total, setTotal] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [studentTotal, setStudentTotal] = useState(0);
  const [unreviewedTotal, setUnreviewedTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [target, setTarget] = useState<ReviewRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReviewRow | null>(null);
  const [content, setContent] = useState("");
  const [working, setWorking] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedReviewerId, setSelectedReviewerId] = useState("");
  const [addContent, setAddContent] = useState("");
  const [exporting, setExporting] = useState(false);

  const monthOptions = useMemo(() => Array.from({ length: 12 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - index);
    return { value: monthKey(date), label: monthLabel(date) };
  }), []);
  const paginationTotal = Math.max(total, unreviewedTotal);
  const totalPages = Math.max(1, Math.ceil(paginationTotal / pageSize));
  const pageItems = getPageItems(page, totalPages);
  const canManage = isAdmin(currentUser?.role)
    || currentClass?.data.currentUserRoles?.some(role =>
      role === UserClassRole.TEACHER || role === UserClassRole.TEACHER_ASSISTANT,
    );
  const canAddReview = currentClass?.data.currentUserRoles?.some(role =>
    role === UserClassRole.TEACHER || role === UserClassRole.TEACHER_ASSISTANT,
  ) ?? false;

  useEffect(() => {
    if (classId) void fetchClass(classId);
  }, [classId]);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ReviewResponse>(`/classes/${classId}/reviews`, {
        params: {
          month,
          page,
          pageSize,
          ...(reviewerId !== "all" ? { reviewerId } : {}),
          ...(studentId !== "all" ? { studentId } : {}),
        },
      });
      setRows(data.items);
      setReviewers(data.reviewers);
      setStudents(data.students);
      setUnreviewed(data.unreviewed);
      setTotal(data.total);
      setReviewedCount(data.reviewedCount);
      setStudentTotal(data.studentTotal);
      setUnreviewedTotal(data.unreviewedTotal);
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (classId) void loadReviews();
  }, [classId, month, reviewerId, studentId, page, pageSize]);

  const openEditor = (row: ReviewRow) => {
    setTarget(row);
    setContent(row.review?.content ?? "");
  };

  const openAddForStudent = (studentId: string, reviewerId: string) => {
    setSelectedStudentId(studentId);
    setSelectedReviewerId(reviewerId);
    setAddContent("");
    setAddOpen(true);
  };

  const saveReview = async () => {
    if (!target?.review || !content.trim()) return;
    setWorking(true);
    try {
      await api.put(`/user-classes/${target.userClassId}/reviews/${target.review.reviewId}`, {
        content: content.trim(),
      });
      await loadReviews();
      setTarget(null);
      setContent("");
      toast.success("Đã lưu nhận xét");
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  const deleteReview = async () => {
    if (!deleteTarget?.review) return;
    setWorking(true);
    try {
      await api.delete(`/user-classes/${deleteTarget.userClassId}/reviews/${deleteTarget.review.reviewId}`);
      await loadReviews();
      setDeleteTarget(null);
      toast.success("Đã xóa nhận xét");
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  const saveNewReview = async () => {
    if (!selectedStudentId || !addContent.trim()) return;
    setWorking(true);
    try {
      const student = students.find(item => item.userId === selectedStudentId);
      const userClass = rows.find(row => row.userId === selectedStudentId);
      const userClassId = userClass?.userClassId
        ?? (await api.get<{ items: { userClassId: string; user: { userId: string }; class: { classId: string } }[] }>(
          `/users/${selectedStudentId}/classes`,
          { params: { page: 1, pageSize: 100 } },
        )).data.items.find(item =>
          item.user.userId === selectedStudentId
          && item.class.classId === classId,
        )?.userClassId;
      if (!userClassId) throw new Error("Không tìm thấy hồ sơ học sinh trong lớp.");
      await api.post(`/user-classes/${userClassId}/reviews`, {
        content: addContent.trim(),
        month,
        reviewerId: selectedReviewerId,
      });
      await loadReviews();
      setAddOpen(false);
      setSelectedStudentId("");
      setSelectedReviewerId("");
      setAddContent("");
      toast.success(`Đã thêm nhận xét cho ${student?.name ?? "học sinh"}`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  const exportReviews = async () => {
    setExporting(true);
    try {
      const { data } = await api.get<Blob>(`/classes/${classId}/reviews/export`, {
        params: {
          month,
          ...(reviewerId !== "all" ? { reviewerId } : {}),
          ...(studentId !== "all" ? { studentId } : {}),
        },
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "class-reviews.xlsx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      handleApiError(error);
    } finally {
      setExporting(false);
    }
  };

  const className = currentClass?.data.classId === classId
    ? currentClass.data.name
    : "Lớp học";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <Button variant="outline" asChild>
          <Link to={`/classes/${classId}`}><ArrowLeft className="mr-2 size-4" />Quay lại lớp học</Link>
        </Button>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Phân tích lớp học</h1>
          <p className="mt-1 text-gray-500">{className}</p>
        </div>
      </header>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Nhận xét định kỳ học sinh theo tháng</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {reviewedCount}/{studentTotal} học sinh đã có nhận xét
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="border-slate-300"
              disabled={exporting}
              onClick={() => void exportReviews()}
            >
              <Download className="mr-2 size-4" />
              {exporting ? "Đang xuất..." : "Xuất dữ liệu"}
            </Button>
            <Select value={month} onValueChange={value => { setMonth(value); setPage(1); }}>
              <SelectTrigger className="h-8 w-44 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                {monthOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={reviewerId} onValueChange={value => { setReviewerId(value); setPage(1); }}>
              <SelectTrigger className="h-8 w-48 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Người nhận xét: Tất cả</SelectItem>
                {reviewers.map(reviewer => (
                  <SelectItem key={reviewer.userId} value={reviewer.userId}>
                    {reviewer.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={studentId} onValueChange={value => { setStudentId(value); setPage(1); }}>
              <SelectTrigger className="h-8 w-44 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Học sinh: Tất cả</SelectItem>
                {students.map(student => (
                  <SelectItem key={student.userId} value={student.userId}>
                    {student.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="border-b px-6 py-3">
            <h2 className="font-semibold">Nhận xét</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                  <TableHead className="pl-6">Học sinh</TableHead>
                  <TableHead>Nội dung nhận xét</TableHead>
                  <TableHead>Người nhận xét</TableHead>
                  <TableHead>Ngày nhận xét</TableHead>
                  {canManage && <TableHead className="pr-6 text-right">Hành động</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(row => (
                  <TableRow key={row.review.reviewId}>
                    <TableCell className="pl-6 font-medium">{row.name}</TableCell>
                    <TableCell className="max-w-sm truncate">{row.review.content}</TableCell>
                    <TableCell>{row.review.reviewer.name}</TableCell>
                    <TableCell>{formatDate(row.review.createdAt)}</TableCell>
                    {canManage && (
                      <TableCell className="pr-6 text-right">
                        <div className="flex justify-end gap-1">
                          {(isAdmin(currentUser?.role)
                            || row.review.reviewer.userId === currentUser?.userId) ? (
                            <Button
                              variant="outline"
                              size="icon"
                              className="size-8"
                              title="Sửa nhận xét"
                              onClick={() => openEditor(row)}
                            >
                              <Pencil className="size-4 text-blue-600" />
                            </Button>
                          ) : null}
                          {(isAdmin(currentUser?.role)
                            || row.review.reviewer.userId === currentUser?.userId) && (
                            <Button
                              variant="outline"
                              size="icon"
                              className="size-8 text-red-600 hover:text-red-700"
                              title="Xóa nhận xét"
                              onClick={() => setDeleteTarget(row)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {!loading && rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={canManage ? 5 : 4} className="py-8 text-center text-muted-foreground">
                      Chưa có nhận xét.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="border-y px-6 py-3">
            <h2 className="font-semibold">Học sinh chưa nhận xét</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                  <TableHead className="pl-6">Học sinh</TableHead>
                  <TableHead>Người nhận xét</TableHead>
                  {canAddReview && <TableHead className="pr-6 text-right">Hành động</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {unreviewed.map(row => (
                  <TableRow key={`${row.userClassId}:${row.reviewer.userId}`}>
                    <TableCell className="pl-6 font-medium">{row.name}</TableCell>
                    <TableCell>{row.reviewer.name}</TableCell>
                    {canAddReview && (
                      <TableCell className="pr-6 text-right">
                        {row.reviewer.userId === currentUser?.userId && (
                          <Button
                            size="sm"
                            className="bg-blue-600 text-white hover:bg-blue-700"
                            onClick={() => openAddForStudent(row.userId, row.reviewer.userId)}
                          >
                            <Plus className="mr-2 size-4" />Thêm nhận xét
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {unreviewed.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={canAddReview ? 3 : 2} className="py-8 text-center text-muted-foreground">
                      Không có học sinh chưa nhận xét.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-slate-600">
            <div className="flex items-center gap-3 text-muted-foreground">
              <span>Hiển thị {paginationTotal === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, paginationTotal)} trong tổng số {paginationTotal}</span>
              <Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}>
                <SelectTrigger className="h-8 w-40 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map(size => <SelectItem key={size} value={String(size)}>{size} hàng / trang</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>
                <ChevronLeft className="mr-1 size-4" />Trước
              </Button>
              {pageItems.map((item, index) => item === "ellipsis"
                ? <span key={`ellipsis-${index}`}>…</span>
                : <Button
                  key={item}
                  variant={item === page ? "default" : "outline"}
                  size="icon"
                  className={`size-8 ${item === page ? "bg-blue-600 text-white hover:bg-blue-700" : "border-slate-300 bg-white"}`}
                  onClick={() => setPage(item)}
                >
                  {item}
                </Button>)}
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>
                Sau<ChevronRight className="ml-1 size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={open => { if (!open && !working) setAddOpen(false); }}>
        <DialogContent className="gap-0 p-0 sm:max-w-xl">
          <DialogHeader className="border-b p-6">
            <DialogTitle>Thêm nhận xét học sinh</DialogTitle>
            <DialogDescription>Chọn học sinh và nhập nhận xét định kỳ tháng này.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6">
            <div className="space-y-2">
              <Label htmlFor="add-review-student">Học sinh</Label>
              <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                <SelectTrigger id="add-review-student" className="w-full"><SelectValue placeholder="Chọn học sinh" /></SelectTrigger>
                <SelectContent>
                  {students.map(student => (
                    <SelectItem key={student.userId} value={student.userId}>{student.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-review-content">Nội dung nhận xét</Label>
              <Textarea
                id="add-review-content"
                rows={5}
                value={addContent}
                onChange={event => setAddContent(event.target.value)}
                disabled={working}
              />
            </div>
          </div>
          <DialogFooter className="border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)} disabled={working}>Hủy</Button>
            <Button
              type="button"
              className="bg-blue-600 text-white hover:bg-blue-700"
              disabled={working || !selectedStudentId || !addContent.trim()}
              onClick={() => void saveNewReview()}
            >
              {working ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={target !== null} onOpenChange={open => { if (!open && !working) setTarget(null); }}>
        <DialogContent className="gap-0 p-0 sm:max-w-xl">
          <DialogHeader className="border-b p-6">
            <DialogTitle>{target?.review ? "Sửa nhận xét" : "Viết nhận xét"} học sinh</DialogTitle>
            <DialogDescription>Nhận xét định kỳ cho {target?.name}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 p-6">
            <Label htmlFor="review-content">Nội dung nhận xét</Label>
            <Textarea
              id="review-content"
              rows={5}
              value={content}
              onChange={event => setContent(event.target.value)}
              disabled={working}
            />
          </div>
          <DialogFooter className="border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setTarget(null)} disabled={working}>Hủy</Button>
            <Button type="button" className="bg-blue-600 text-white hover:bg-blue-700" disabled={working || !content.trim()} onClick={() => void saveReview()}>
              {working ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteTarget !== null} onOpenChange={open => { if (!open && !working) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa nhận xét?</AlertDialogTitle>
            <AlertDialogDescription>
              Nhận xét định kỳ của {deleteTarget?.name} sẽ bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button type="button" className="bg-red-600 text-white hover:bg-red-700" disabled={working} onClick={event => { event.preventDefault(); void deleteReview(); }}>
                {working ? "Đang xóa..." : "Xóa"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
