import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileCheck2,
  House,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { ContentType } from "@shared/src/enums/content.enum";
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import { formatDate, formatDateTime } from "../../lib/DateTime";
import { getPageItems } from "../../lib/pagination";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { AttendanceStatusBadge } from "../attendance/AttendanceBadge";
import { TaskResultStatusBadge } from "../taskResult/TaskResultBadge";
import type { StudentAttendance, StudentReview, StudentTaskResult } from "./dashboardTypes";

const MONTH_ALL = "all";
const SESSION_ALL = "all";
const PAGE_SIZES = [10, 20, 50];
const activityTypes = [ContentType.ASSIGNMENT, ContentType.QUIZ, ContentType.HOMEWORK] as const;

const contentTypeNames: Record<ContentType, string> = {
  LECTURE_MATERIAL: "Tài liệu",
  HOMEWORK: "Bài tập về nhà",
  ASSIGNMENT: "Bài tập trên lớp",
  QUIZ: "Bài kiểm tra",
};

const contentTypeColors: Record<ContentType, string> = {
  LECTURE_MATERIAL: "border-slate-200 bg-slate-100 text-slate-700",
  HOMEWORK: "border-teal-200 bg-teal-50 text-teal-800",
  ASSIGNMENT: "border-blue-200 bg-blue-50 text-blue-800",
  QUIZ: "border-purple-200 bg-purple-50 text-purple-800",
};

const activityLabels: Record<(typeof activityTypes)[number], string> = {
  ASSIGNMENT: "Bài tập trên lớp",
  QUIZ: "Bài kiểm tra",
  HOMEWORK: "Bài tập về nhà",
};

const attendanceStatusLabels: Record<AttendanceStatus, string> = {
  PRESENT: "Có mặt",
  ABSENT: "Vắng mặt",
  NOT_TAKEN: "Chưa điểm danh",
};

const taskResultStatusLabels: Record<TaskResultStatus, string> = {
  COMPLETED: "Hoàn thành",
  PENDING: "Chưa hoàn thành",
  OVERDUE: "Quá hạn",
  NOT_TAKEN: "Chưa chấm điểm",
};

function wrapAxisLabel(value: string, maxLineLength = 12) {
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxLineLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function WrappedAxisTick({
  x = 0,
  y = 0,
  payload,
  index = 0,
  visibleTicksCount = 0,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
  index?: number;
  visibleTicksCount?: number;
}) {
  const lines = wrapAxisLabel(String(payload?.value ?? ""));
  const textAnchor = visibleTicksCount > 1 && index === visibleTicksCount - 1
    ? "end"
    : visibleTicksCount > 1 && index === 0
      ? "start"
      : "middle";
  return (
    <g transform={`translate(${x},${y})`}>
      <text textAnchor={textAnchor} fill="#64748b" fontSize={11}>
        {lines.map((line, index) => (
          <tspan key={`${line}-${index}`} x={0} dy={index === 0 ? 14 : 13}>{line}</tspan>
        ))}
      </text>
    </g>
  );
}

function filterTriggerStyle(value: string) {
  return {
    width: `${Math.max(12, value.length + 7)}ch`,
    maxWidth: "100%",
  };
}

type EditTarget =
  | { kind: "attendance"; item: StudentAttendance }
  | { kind: "task"; item: StudentTaskResult }
  | { kind: "review"; item: StudentReview };

type SessionFilterItem = {
  sessionId: string;
  name: string;
  startTime: string | null;
};

function monthKey(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(value: string) {
  const [year, month] = value.split("-");
  return `Tháng ${month}/${year}`;
}

function dateValue(value: string | null) {
  return value ? new Date(value).getTime() : Number.MAX_SAFE_INTEGER;
}

function averageScore(results: StudentTaskResult[]) {
  const scores = results.flatMap(({ score }) => score === null ? [] : [score]);
  return scores.length
    ? (scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1)
    : "—";
}

function percentage(numerator: number, denominator: number) {
  return denominator ? Math.round((numerator / denominator) * 100) : 100;
}

function completionCounts(results: StudentTaskResult[]) {
  const applicable = results.filter(({ status }) => status !== TaskResultStatus.NOT_TAKEN);
  return {
    done: applicable.filter(({ status }) => status === TaskResultStatus.COMPLETED).length,
    total: applicable.length,
  };
}

function attendanceCounts(records: StudentAttendance[]) {
  const applicable = records.filter(({ status }) =>
    status === AttendanceStatus.PRESENT || status === AttendanceStatus.ABSENT,
  );
  return {
    done: applicable.filter(({ status }) => status === AttendanceStatus.PRESENT).length,
    total: applicable.length,
  };
}

function EmptyMessage({ children }: { children: string }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{children}</p>;
}

function TablePagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageItems = getPageItems(page, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-slate-600">
      <div className="flex items-center gap-3 text-muted-foreground">
        <span>
          Hiển thị {total === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} trong tổng số {total}
        </span>
        <Select value={String(pageSize)} onValueChange={value => onPageSizeChange(Number(value))}>
          <SelectTrigger className="h-8 w-40 border-slate-300 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map(size => <SelectItem key={size} value={String(size)}>{size} hàng / trang</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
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
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            ))}
        </div>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Sau <ChevronRight className="ml-1 size-4" />
        </Button>
      </div>
    </div>
  );
}

function EditStudentRecordDialog({
  target,
  userClassId,
  studentId,
  onOpenChange,
  onSaved,
}: {
  target: EditTarget | null;
  userClassId: string;
  studentId: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (target: EditTarget, values: { status?: string; note?: string; score?: number | null; reviews?: string; content?: string }) => void;
}) {
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [score, setScore] = useState("");
  const [reviews, setReviews] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    if (target.kind === "attendance") {
      setStatus(target.item.status);
      setNote(target.item.note);
    } else if (target.kind === "task") {
      setStatus(target.item.status);
      setScore(target.item.score === null ? "" : String(target.item.score));
      setReviews(target.item.reviews);
    } else {
      setContent(target.item.content);
    }
  }, [target]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      if (target.kind === "attendance") {
        await api.post(`/sessions/${target.item.session.sessionId}/attendance/ensure`);
        await api.put(`/sessions/${target.item.session.sessionId}/attendance/${userClassId}`, { status, note });
        onSaved(target, { status, note });
      } else if (target.kind === "task") {
        const values = { status, score: score === "" ? null : Number(score), reviews };
        await api.post(`/sessions/${target.item.session.sessionId}/contents/${target.item.content.contentId}/task-results/ensure`);
        await api.put(`/contents/${target.item.content.contentId}/students/${studentId}/task-result`, values, {
          params: { sessionId: target.item.session.sessionId },
        });
        onSaved(target, values);
      } else {
        await api.put(`/user-classes/${userClassId}/reviews/${target.item.reviewId}`, { content });
        onSaved(target, { content });
      }
      toast.success("Đã cập nhật dữ liệu");
      onOpenChange(false);
    } catch (error) {
      handleApiError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Chỉnh sửa {target?.kind === "attendance" ? "điểm danh" : target?.kind === "task" ? "kết quả bài tập" : "nhận xét"}</DialogTitle>
          <DialogDescription>Cập nhật thông tin cho hồ sơ học sinh trong lớp.</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => void submit(event)}>
          {target?.kind === "attendance" && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="attendance-status" className="block">Trạng thái</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger id="attendance-status">
                    <SelectValue>
                      {status && <AttendanceStatusBadge status={status as AttendanceStatus} />}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(AttendanceStatus).map(value => (
                      <SelectItem key={value} value={value}><AttendanceStatusBadge status={value} /></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="attendance-note">Ghi chú</Label>
                <Input id="attendance-note" value={note} onChange={event => setNote(event.target.value)} />
              </div>
            </div>
          )}
          {target?.kind === "task" && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="task-status" className="block">Trạng thái</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger id="task-status">
                    <SelectValue>
                      {status && <TaskResultStatusBadge status={status as TaskResultStatus} />}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(TaskResultStatus).map(value => (
                      <SelectItem key={value} value={value}><TaskResultStatusBadge status={value} /></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-score">Điểm</Label>
                <Input id="task-score" type="number" step="0.1" value={score} onChange={event => setScore(event.target.value)} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="task-review">Nhận xét</Label>
                <Textarea id="task-review" value={reviews} onChange={event => setReviews(event.target.value)} />
              </div>
            </div>
          )}
          {target?.kind === "review" && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6">
              <div className="space-y-2">
                <Label htmlFor="review-content">Nội dung nhận xét</Label>
                <Textarea id="review-content" value={content} onChange={event => setContent(event.target.value)} required />
              </div>
            </div>
          )}
          <DialogFooter className="border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Hủy</Button>
            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StudentDashboard({
  userClassId,
  studentId,
  canManageRecords,
  attendance: initialAttendance,
  taskResults: initialTaskResults,
  reviews: initialReviews,
}: {
  userClassId: string;
  studentId: string;
  canManageRecords: boolean;
  attendance: StudentAttendance[];
  taskResults: StudentTaskResult[];
  reviews: StudentReview[];
}) {
  const [attendance, setAttendance] = useState(initialAttendance);
  const [taskResults, setTaskResults] = useState(initialTaskResults);
  const [reviews, setReviews] = useState(initialReviews);
  const [month, setMonth] = useState(MONTH_ALL);
  const [sessionId, setSessionId] = useState(SESSION_ALL);
  const [attendanceStatus, setAttendanceStatus] = useState("all");
  const [resultType, setResultType] = useState("all");
  const [resultStatus, setResultStatus] = useState("all");
  const [reviewerId, setReviewerId] = useState("all");
  const [tab, setTab] = useState("attendance");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [exporting, setExporting] = useState(false);

  const monthOptions = useMemo(() => {
    const values = [
      ...attendance.map(({ session }) => monthKey(session.startTime)),
      ...taskResults.map(({ session }) => monthKey(session.startTime)),
    ].filter((value): value is string => value !== null);
    return [...new Set(values)].sort((left, right) => left.localeCompare(right));
  }, [attendance, taskResults]);

  const sessions = useMemo(() => {
    const values = new Map<string, SessionFilterItem>();
    for (const { session } of attendance) values.set(session.sessionId, session);
    for (const { session } of taskResults) values.set(session.sessionId, session);
    return [...values.values()].sort((left, right) =>
      dateValue(left.startTime) - dateValue(right.startTime) || left.name.localeCompare(right.name),
    );
  }, [attendance, taskResults]);

  const monthSessions = month === MONTH_ALL
    ? []
    : sessions.filter(session => monthKey(session.startTime) === month);
  const selectedSessionName = monthSessions.find(session => session.sessionId === sessionId)?.name ?? "Toàn tháng";
  const selectedAttendanceLabel = attendanceStatus === "all"
    ? "Trạng thái: Tất cả"
    : `Trạng thái: ${attendanceStatusLabels[attendanceStatus as AttendanceStatus]}`;
  const selectedResultTypeLabel = resultType === "all"
    ? "Loại: Tất cả"
    : activityLabels[resultType as keyof typeof activityLabels];
  const selectedResultStatusLabel = resultStatus === "all"
    ? "Trạng thái: Tất cả"
    : `Trạng thái: ${taskResultStatusLabels[resultStatus as TaskResultStatus]}`;
  const matchesPeriod = (value: string | null, recordSessionId?: string) =>
    (month === MONTH_ALL || monthKey(value) === month)
    && (sessionId === SESSION_ALL || recordSessionId === sessionId);
  const filteredAttendance = attendance
    .filter(({ session }) => matchesPeriod(session.startTime, session.sessionId))
    .filter(({ status }) => attendanceStatus === "all" || status === attendanceStatus)
    .sort((left, right) => dateValue(left.session.startTime) - dateValue(right.session.startTime));
  const filteredResults = taskResults
    .filter(({ session }) => matchesPeriod(session.startTime, session.sessionId))
    .filter(({ content }) => resultType === "all" || content.type === resultType)
    .filter(({ status }) => resultStatus === "all" || status === resultStatus)
    .sort((left, right) =>
      dateValue(left.session.startTime) - dateValue(right.session.startTime)
      || left.content.order - right.content.order,
    );
  const filteredReviews = reviews
    .filter(review => month === MONTH_ALL || monthKey(review.createdAt) === month)
    .filter(review => reviewerId === "all" || review.reviewer.userId === reviewerId)
    .sort((left, right) => dateValue(right.createdAt) - dateValue(left.createdAt));

  const chartRangeAttendance = attendance.filter(({ session }) =>
    sessionId === SESSION_ALL || session.sessionId === sessionId,
  ).filter(({ session }) => month === MONTH_ALL || monthKey(session.startTime) === month);
  const chartRangeResults = taskResults.filter(({ session }) =>
    sessionId === SESSION_ALL || session.sessionId === sessionId,
  ).filter(({ session }) => month === MONTH_ALL || monthKey(session.startTime) === month);

  const progressRows = useMemo(() => {
    const selectedAttendance = attendance.filter(({ session }) =>
      matchesPeriod(session.startTime, session.sessionId),
    );
    const selectedResults = taskResults.filter(({ session }) =>
      matchesPeriod(session.startTime, session.sessionId),
    );
    const attend = attendanceCounts(selectedAttendance);
    return [
      {
        key: "attendance",
        label: "Điểm danh",
        icon: CalendarCheck2,
        iconClassName: "text-amber-700",
        done: attend.done,
        total: attend.total,
        unit: "buổi",
        score: "—",
      },
      ...activityTypes.map(type => {
        const rows = selectedResults.filter(result => result.content.type === type);
        const counts = completionCounts(rows);
        return {
          key: type,
          label: type === ContentType.QUIZ ? "Bài tập kiểm tra" : activityLabels[type],
          icon: type === ContentType.ASSIGNMENT
            ? ClipboardCheck
            : type === ContentType.QUIZ
              ? FileCheck2
              : House,
          iconClassName: type === ContentType.ASSIGNMENT
            ? "text-blue-700"
            : type === ContentType.QUIZ
              ? "text-purple-700"
              : "text-teal-700",
          done: counts.done,
          total: counts.total,
          unit: "bài",
          score: averageScore(rows),
        };
      }),
    ];
  }, [attendance, taskResults, month, sessionId]);

  const completionChartData = useMemo(() => {
    const buildRow = (label: string, a: StudentAttendance[], r: StudentTaskResult[]) => {
      const attendanceValue = attendanceCounts(a);
      const data: Record<string, string | number> = {
        label,
        attendance: percentage(attendanceValue.done, attendanceValue.total),
      };
      for (const type of activityTypes) {
        const counts = completionCounts(r.filter(result => result.content.type === type));
        data[type] = percentage(counts.done, counts.total);
      }
      return data;
    };

    if (sessionId !== SESSION_ALL) {
      const session = sessions.find(item => item.sessionId === sessionId);
      return chartRangeResults
        .filter(result => result.session.sessionId === sessionId)
        .sort((left, right) => left.content.order - right.content.order)
        .map(result => ({
          label: result.content.name,
          completion: result.status === TaskResultStatus.NOT_TAKEN
            || result.status === TaskResultStatus.COMPLETED
            ? 100
            : 0,
          sessionName: session?.name ?? result.session.name,
        }));
    }

    if (month !== MONTH_ALL) {
      return monthSessions.map(session => buildRow(
        session.name,
        chartRangeAttendance.filter(record => record.session.sessionId === session.sessionId),
        chartRangeResults.filter(result => result.session.sessionId === session.sessionId),
      ));
    }

    return monthOptions.map(key => buildRow(
      monthLabel(key),
      chartRangeAttendance.filter(record => monthKey(record.session.startTime) === key),
      chartRangeResults.filter(result => monthKey(result.session.startTime) === key),
    ));
  }, [sessionId, month, sessions, chartRangeResults, chartRangeAttendance, monthSessions, monthOptions]);

  const scoreChartData = useMemo(() => {
    const averageFor = (rows: StudentTaskResult[]) => {
      const scores = rows.flatMap(({ score }) => score === null ? [] : [score]);
      return scores.length
        ? scores.reduce((sum, score) => sum + score, 0) / scores.length
        : null;
    };
    if (sessionId !== SESSION_ALL) {
      return chartRangeResults
        .filter(result => result.session.sessionId === sessionId)
        .filter(result => activityTypes.includes(result.content.type as (typeof activityTypes)[number]))
        .sort((left, right) => left.content.order - right.content.order)
        .map(result => ({
          label: result.content.name,
          score: result.score,
        }));
    }
    const groups = month === MONTH_ALL
      ? monthOptions.map(key => ({
        key,
        label: monthLabel(key),
        results: chartRangeResults.filter(result => monthKey(result.session.startTime) === key),
      }))
      : monthSessions.map(session => ({
        key: session.sessionId,
        label: session.name,
        results: chartRangeResults.filter(result => result.session.sessionId === session.sessionId),
      }));
    return groups.map(group => {
      const data: Record<string, string | number | null> = { label: group.label };
      for (const type of activityTypes) {
        data[type] = averageFor(group.results.filter(result => result.content.type === type));
      }
      return data;
    });
  }, [sessionId, month, chartRangeResults, monthOptions, monthSessions]);

  const highestScore = Math.max(
    10,
    ...scoreChartData.flatMap(row =>
      Object.entries(row)
        .filter(([key]) => key !== "label")
        .flatMap(([, value]) => typeof value === "number" ? [value] : []),
    ),
  );
  const scoreAxisMax = Math.max(10, Math.ceil(highestScore / 2) * 2);
  const scoreAxisTicks = Array.from({ length: scoreAxisMax / 2 + 1 }, (_, index) => index * 2);

  const reviewers = [...new Map(reviews.map(review => [review.reviewer.userId, review.reviewer])).values()];
  const selectedReviewerLabel = reviewerId === "all"
    ? "Người nhận xét: Tất cả"
    : reviewers.find(reviewer => reviewer.userId === reviewerId)?.name ?? "Người nhận xét";
  const activeRows = tab === "attendance"
    ? filteredAttendance
    : tab === "results"
      ? filteredResults
      : filteredReviews;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const pagedAttendance = filteredAttendance.slice(pageStart, pageStart + pageSize);
  const pagedResults = filteredResults.slice(pageStart, pageStart + pageSize);
  const pagedReviews = filteredReviews.slice(pageStart, pageStart + pageSize);

  const resetPage = () => setPage(1);
  const changeMonth = (nextMonth: string) => {
    setMonth(nextMonth);
    setSessionId(SESSION_ALL);
    resetPage();
  };

  const exportStudentProgress = async () => {
    setExporting(true);
    try {
      const params: Record<string, string> = {};
      if (month !== MONTH_ALL) {
        const [year, monthNumber] = month.split("-").map(Number);
        params.monthStart = new Date(year, monthNumber - 1, 1).toISOString();
        params.monthEnd = new Date(year, monthNumber, 1).toISOString();
      }
      if (sessionId !== SESSION_ALL) params.sessionId = sessionId;
      if (attendanceStatus !== "all") params.attendanceStatus = attendanceStatus;
      if (resultType !== "all") params.contentType = resultType;
      if (resultStatus !== "all") params.taskStatus = resultStatus;
      if (reviewerId !== "all") params.reviewerId = reviewerId;

      const { data } = await api.get<Blob>(`/user-classes/${userClassId}/dashboard/export`, {
        params,
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "student-progress.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleApiError(error);
    } finally {
      setExporting(false);
    }
  };

  const handleSaved = (
    target: EditTarget,
    values: { status?: string; note?: string; score?: number | null; reviews?: string; content?: string },
  ) => {
    if (target.kind === "attendance") {
      setAttendance(current => current.map(item => item.session.sessionId === target.item.session.sessionId
        ? { ...item, status: values.status as AttendanceStatus, note: values.note ?? "" }
        : item));
    } else if (target.kind === "task") {
      setTaskResults(current => current.map(item =>
        item.session.sessionId === target.item.session.sessionId && item.content.contentId === target.item.content.contentId
          ? {
            ...item,
            status: values.status as TaskResultStatus,
            score: values.score ?? null,
            reviews: values.reviews ?? "",
          }
          : item,
      ));
    } else {
      setReviews(current => current.map(item => item.reviewId === target.item.reviewId
        ? { ...item, content: values.content ?? item.content }
        : item));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Tiến độ học tập</h2>
          <p className="text-sm text-muted-foreground">Tổng hợp chuyên cần, kết quả bài tập và điểm số.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={month} onValueChange={changeMonth}>
            <SelectTrigger className="w-auto min-w-32" style={filterTriggerStyle(month === MONTH_ALL ? "Toàn khóa" : monthLabel(month))}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={MONTH_ALL}>Toàn khóa</SelectItem>
              {monthOptions.map(value => <SelectItem key={value} value={value}>{monthLabel(value)}</SelectItem>)}
            </SelectContent>
          </Select>
          {month !== MONTH_ALL && (
            <Select value={sessionId} onValueChange={value => { setSessionId(value); resetPage(); }}>
              <SelectTrigger className="w-auto min-w-32" style={filterTriggerStyle(selectedSessionName)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SESSION_ALL}>Toàn tháng</SelectItem>
                {monthSessions.map(session => <SelectItem key={session.sessionId} value={session.sessionId}>{session.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" onClick={() => void exportStudentProgress()} disabled={exporting}>
            <Download className="mr-2 size-4" />{exporting ? "Đang xuất..." : "Xuất dữ liệu"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Tổng quan tiến độ</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                <TableHead className="pl-6">Hạng mục</TableHead>
                <TableHead>Tỷ lệ hoàn thành</TableHead>
                <TableHead>Điểm trung bình</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {progressRows.map(row => (
                <TableRow key={row.key}>
                  <TableCell className="pl-6">
                    <span className="flex items-center gap-2 font-medium">
                      <row.icon className={`size-4 shrink-0 ${row.iconClassName}`} />
                      {row.label}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">{percentage(row.done, row.total)}%</span>
                    <span className="ml-2 text-sm text-muted-foreground">({row.done} / {row.total} {row.unit})</span>
                  </TableCell>
                  <TableCell>{row.score}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Tỷ lệ chuyên cần và hoàn thành bài tập</CardTitle></CardHeader>
          <CardContent>
            {completionChartData.length ? (
              <div className="h-80 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={completionChartData} margin={{ top: 4, right: 0, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tick={<WrappedAxisTick />}
                      interval={0}
                      height={50}
                      padding={{ left: 0, right: 0 }}
                    />
                    <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={value => `${value}%`} />
                    <Tooltip formatter={value => `${value}%`} />
                    <Legend verticalAlign="top" height={36} />
                    {sessionId !== SESSION_ALL ? (
                      <Line type="linear" dataKey="completion" name="Hoàn thành bài tập" stroke="#2563eb" strokeWidth={2} connectNulls />
                    ) : (
                      <>
                        <Line type="linear" dataKey="attendance" name="Điểm danh" stroke="#f59e0b" strokeWidth={2} connectNulls />
                        <Line type="linear" dataKey={ContentType.ASSIGNMENT} name="Bài tập trên lớp" stroke="#2563eb" strokeWidth={2} connectNulls />
                        <Line type="linear" dataKey={ContentType.HOMEWORK} name="Bài tập về nhà" stroke="#0d9488" strokeWidth={2} connectNulls />
                        <Line type="linear" dataKey={ContentType.QUIZ} name="Bài kiểm tra" stroke="#9333ea" strokeWidth={2} connectNulls />
                      </>
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyMessage>Chưa có dữ liệu theo bộ lọc đã chọn.</EmptyMessage>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Điểm trung bình từng loại bài tập</CardTitle></CardHeader>
          <CardContent>
            {scoreChartData.length ? (
              <div className="h-80 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scoreChartData} margin={{ top: 4, right: 0, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={<WrappedAxisTick />} interval={0} height={50} padding={{ left: 0, right: 0 }} />
                    <YAxis domain={[0, scoreAxisMax]} ticks={scoreAxisTicks} />
                    <Tooltip formatter={value => typeof value === "number" ? value.toFixed(2) : value} />
                    <Legend verticalAlign="top" height={36} />
                    {sessionId !== SESSION_ALL ? (
                      <Line type="linear" dataKey="score" name="Điểm" stroke="#2563eb" strokeWidth={2} connectNulls />
                    ) : (
                      <>
                        <Line type="linear" dataKey={ContentType.ASSIGNMENT} name="Bài tập trên lớp" stroke="#2563eb" strokeWidth={2} connectNulls />
                        <Line type="linear" dataKey={ContentType.HOMEWORK} name="Bài tập về nhà" stroke="#0d9488" strokeWidth={2} connectNulls />
                        <Line type="linear" dataKey={ContentType.QUIZ} name="Bài kiểm tra" stroke="#9333ea" strokeWidth={2} connectNulls />
                      </>
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyMessage>Chưa có điểm số theo bộ lọc đã chọn.</EmptyMessage>}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <Tabs value={tab} onValueChange={value => { setTab(value); resetPage(); }} className="gap-0">
          <div className="border-b px-4 pt-3">
            <TabsList className="h-auto gap-6 rounded-none bg-transparent p-0">
              <TabsTrigger
                value="attendance"
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Lịch sử điểm danh <span className="ml-1 text-xs text-muted-foreground">{filteredAttendance.length}</span>
              </TabsTrigger>
              <TabsTrigger
                value="results"
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Bài tập & kiểm tra <span className="ml-1 text-xs text-muted-foreground">{filteredResults.length}</span>
              </TabsTrigger>
              <TabsTrigger
                value="reviews"
                className="h-10 rounded-none border-0 border-b-2 border-transparent px-1 data-[state=active]:border-blue-600 data-[state=active]:bg-transparent data-[state=active]:text-blue-700"
              >
                Nhận xét <span className="ml-1 text-xs text-muted-foreground">{filteredReviews.length}</span>
              </TabsTrigger>
            </TabsList>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
            {tab === "attendance" && (
              <Select value={attendanceStatus} onValueChange={value => { setAttendanceStatus(value); resetPage(); }}>
                <SelectTrigger
                  className="w-auto min-w-32 border-slate-300 bg-white"
                  style={filterTriggerStyle(selectedAttendanceLabel)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Trạng thái: Tất cả</SelectItem>
                  {Object.values(AttendanceStatus).map(value => (
                    <SelectItem key={value} value={value}>Trạng thái: {attendanceStatusLabels[value]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {tab === "results" && (
              <>
                <Select value={resultType} onValueChange={value => { setResultType(value); resetPage(); }}>
                  <SelectTrigger
                    className="w-auto min-w-32 border-slate-300 bg-white"
                    style={filterTriggerStyle(selectedResultTypeLabel)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Loại: Tất cả</SelectItem>
                    {activityTypes.map(type => <SelectItem key={type} value={type}>{activityLabels[type]}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={resultStatus} onValueChange={value => { setResultStatus(value); resetPage(); }}>
                  <SelectTrigger
                    className="w-auto min-w-32 border-slate-300 bg-white"
                    style={filterTriggerStyle(selectedResultStatusLabel)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Trạng thái: Tất cả</SelectItem>
                    {Object.values(TaskResultStatus).map(value => (
                      <SelectItem key={value} value={value}>Trạng thái: {taskResultStatusLabels[value]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}
            {tab === "reviews" && (
              <Select value={reviewerId} onValueChange={value => { setReviewerId(value); resetPage(); }}>
                <SelectTrigger
                  className="w-auto min-w-32 border-slate-300 bg-white"
                  style={filterTriggerStyle(selectedReviewerLabel)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Người nhận xét: Tất cả</SelectItem>
                  {reviewers.map(reviewer => <SelectItem key={reviewer.userId} value={reviewer.userId}>{reviewer.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>

        <TabsContent value="attendance">
            <div>
            <div className="overflow-x-auto">
              <Table className="[&_th:first-child]:pl-6 [&_td:first-child]:pl-6 [&_th:last-child]:pr-6 [&_td:last-child]:pr-6">
                <TableHeader><TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                  <TableHead>Buổi học</TableHead><TableHead>Ngày học</TableHead><TableHead>Trạng thái</TableHead><TableHead>Ghi chú</TableHead><TableHead className="text-right">Hành động</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {pagedAttendance.map(record => (
                    <TableRow key={record.session.sessionId}>
                      <TableCell className="font-medium">
                        <Link
                          to={`/sessions/${record.session.sessionId}`}
                          className="text-blue-700 hover:underline"
                        >
                          {record.session.name}
                        </Link>
                      </TableCell>
                      <TableCell>{record.session.startTime ? formatDateTime(record.session.startTime) : "Chưa xếp lịch"}</TableCell>
                      <TableCell><AttendanceStatusBadge status={record.status} /></TableCell>
                      <TableCell>{record.note || "—"}</TableCell>
                      <TableCell className="text-right">
                        {canManageRecords && <Button variant="outline" size="icon" className="size-8" aria-label="Chỉnh sửa điểm danh" onClick={() => setEditTarget({ kind: "attendance", item: record })}><Pencil className="size-4 text-blue-600" /></Button>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!filteredAttendance.length && <TableRow><TableCell colSpan={5}><EmptyMessage>Chưa có lịch sử điểm danh phù hợp.</EmptyMessage></TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
            <TablePagination total={filteredAttendance.length} page={currentPage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); resetPage(); }} />
            </div>
        </TabsContent>

        <TabsContent value="results">
          <div>
            <div className="overflow-x-auto">
              <Table className="[&_th:first-child]:pl-6 [&_td:first-child]:pl-6 [&_th:last-child]:pr-6 [&_td:last-child]:pr-6">
                <TableHeader><TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                  <TableHead>Buổi học</TableHead><TableHead>Nội dung</TableHead><TableHead>Loại</TableHead><TableHead>Trạng thái</TableHead><TableHead>Điểm</TableHead><TableHead>Nhận xét</TableHead><TableHead className="text-right">Hành động</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {pagedResults.map(result => (
                    <TableRow key={`${result.session.sessionId}-${result.content.contentId}`}>
                      <TableCell>
                        <Link
                          to={`/sessions/${result.session.sessionId}`}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          {result.session.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">{result.session.startTime ? formatDate(result.session.startTime) : "Chưa xếp lịch"}</div>
                      </TableCell>
                      <TableCell>{result.content.name}</TableCell>
                      <TableCell><Badge className={contentTypeColors[result.content.type]}>{contentTypeNames[result.content.type]}</Badge></TableCell>
                      <TableCell><TaskResultStatusBadge status={result.status} /></TableCell>
                      <TableCell className="whitespace-nowrap">{result.score === null ? "—" : `${result.score}${result.content.requiredScore === null ? "" : ` / ${result.content.requiredScore}`}`}</TableCell>
                      <TableCell className="max-w-sm whitespace-normal">{result.reviews || "—"}</TableCell>
                      <TableCell className="text-right">
                        {canManageRecords && <Button variant="outline" size="icon" className="size-8" aria-label="Chỉnh sửa kết quả bài tập" onClick={() => setEditTarget({ kind: "task", item: result })}><Pencil className="size-4 text-blue-600" /></Button>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!filteredResults.length && <TableRow><TableCell colSpan={7}><EmptyMessage>Chưa có kết quả bài tập hoặc kiểm tra phù hợp.</EmptyMessage></TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
            <TablePagination total={filteredResults.length} page={currentPage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); resetPage(); }} />
          </div>
        </TabsContent>

        <TabsContent value="reviews">
          <div>
            <div className="overflow-x-auto">
              <Table className="[&_th:first-child]:pl-6 [&_td:first-child]:pl-6 [&_th:last-child]:pr-6 [&_td:last-child]:pr-6">
                <TableHeader><TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                  <TableHead>Người nhận xét</TableHead><TableHead>Ngày tạo</TableHead><TableHead>Nội dung</TableHead><TableHead className="text-right">Hành động</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {pagedReviews.map(review => (
                    <TableRow key={review.reviewId}>
                      <TableCell className="font-medium">{review.reviewer.name}</TableCell>
                      <TableCell>{formatDateTime(review.createdAt)}</TableCell>
                      <TableCell className="max-w-2xl whitespace-pre-wrap">{review.content}</TableCell>
                      <TableCell className="text-right">
                        {canManageRecords && <Button variant="outline" size="icon" className="size-8" aria-label="Chỉnh sửa nhận xét" onClick={() => setEditTarget({ kind: "review", item: review })}><Pencil className="size-4 text-blue-600" /></Button>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!filteredReviews.length && <TableRow><TableCell colSpan={4}><EmptyMessage>Chưa có nhận xét phù hợp.</EmptyMessage></TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
            <TablePagination total={filteredReviews.length} page={currentPage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); resetPage(); }} />
          </div>
        </TabsContent>
        </Tabs>
      </Card>
      <EditStudentRecordDialog
        key={`${editTarget?.kind ?? "none"}-${editTarget?.kind === "review" ? editTarget.item.reviewId : editTarget?.kind === "task" ? editTarget.item.content.contentId : editTarget?.item.session.sessionId ?? "none"}`}
        target={editTarget}
        userClassId={userClassId}
        studentId={studentId}
        onOpenChange={open => { if (!open) setEditTarget(null); }}
        onSaved={handleSaved}
      />
    </div>
  );
}
