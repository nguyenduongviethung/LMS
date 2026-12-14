import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  House,
  MessageSquareText,
  Users,
} from "lucide-react";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { ContentType } from "@shared/src/enums/content.enum";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { formatSessionDateTime } from "../../lib/DateTime";
import { getPageItems } from "../../lib/pagination";
import { Button } from "../../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { AttendanceStatusBadge } from "../attendance/AttendanceBadge";
import type { StaffSession } from "./dashboardTypes";

const contentTypeNames: Record<ContentType, string> = {
  LECTURE_MATERIAL: "Bài học",
  HOMEWORK: "Bài về nhà",
  ASSIGNMENT: "Bài tập",
  QUIZ: "Bài kiểm tra",
};

const contentTypeIcons: Record<ContentType, typeof BookOpen> = {
  LECTURE_MATERIAL: BookOpen,
  HOMEWORK: House,
  ASSIGNMENT: ClipboardList,
  QUIZ: FileCheck2,
};

const PAGE_SIZES = [10, 20, 50];
const MONTH_ALL = "all";
const MONTH_UNSCHEDULED = "unscheduled";

function monthKey(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(value: string) {
  const [year, month] = value.split("-");
  return `Tháng ${month}/${year}`;
}

function filterTriggerStyle(value: string) {
  return {
    width: `${Math.max(12, value.length + 7)}ch`,
    maxWidth: "100%",
  };
}

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
}: {
  title: string;
  value: string;
  detail: string;
  icon: typeof CalendarCheck2;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold tracking-tight">{value}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

function ContentCounts({ contents }: { contents: StaffSession["contents"] }) {
  const counts = contents.reduce<Record<ContentType, number>>((result, content) => {
    result[content.type] += 1;
    return result;
  }, {
    LECTURE_MATERIAL: 0,
    ASSIGNMENT: 0,
    QUIZ: 0,
    HOMEWORK: 0,
  });

  const types = [ContentType.LECTURE_MATERIAL, ContentType.ASSIGNMENT, ContentType.QUIZ, ContentType.HOMEWORK];
  const populatedTypes = types.filter(type => counts[type] > 0);

  if (!populatedTypes.length) {
    return <span className="text-sm text-muted-foreground">Chưa có nội dung</span>;
  }

  return (
    <ul className="space-y-1.5">
      {populatedTypes.map(type => {
        const Icon = contentTypeIcons[type];
        return (
          <li key={type} className="flex items-center gap-2 text-sm">
            <Icon className="size-4 shrink-0 text-slate-500" />
            <span>{counts[type]} {contentTypeNames[type]}</span>
          </li>
        );
      })}
    </ul>
  );
}

function completionLabel(completed: number, total: number) {
  return total ? `${completed} / ${total} · ${Math.round((completed / total) * 100)}%` : "Chưa có dữ liệu";
}

function SessionTable({
  sessions,
  isAssistant,
  canManageSupport,
  onSupportStatusChange,
}: {
  sessions: StaffSession[];
  isAssistant: boolean;
  canManageSupport: boolean;
  onSupportStatusChange: (sessionId: string, status: AttendanceStatus) => void;
}) {
  if (!sessions.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Lớp học chưa có buổi học nào.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <Table className="[&_th:first-child]:pl-6 [&_td:first-child]:pl-6">
        <TableHeader>
          <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
            <TableHead>Buổi học</TableHead>
            <TableHead>Thời gian</TableHead>
            <TableHead>Nội dung</TableHead>
            <TableHead>Điểm danh học sinh</TableHead>
            {isAssistant && <TableHead>Hỗ trợ buổi học</TableHead>}
            {isAssistant && <TableHead>Tiến độ chấm bài</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map(session => (
            <TableRow key={session.sessionId}>
              <TableCell className="font-medium">
                <Link
                  to={`/sessions/${session.sessionId}`}
                  className="text-blue-700 hover:underline"
                >
                  {session.name}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {session.startTime ? formatSessionDateTime(session.startTime, session.duration) : "Chưa xếp lịch"}
              </TableCell>
              <TableCell className="min-w-52">
                <ContentCounts contents={session.contents} />
              </TableCell>
              <TableCell className="min-w-44">
                <p className="mb-2 text-sm">{completionLabel(session.attendanceTaken, session.attendanceTotal)}</p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-green-600"
                    style={{
                      width: `${session.attendanceTotal
                        ? Math.min(100, (session.attendanceTaken / session.attendanceTotal) * 100)
                        : 0}%`,
                    }}
                  />
                </div>
              </TableCell>
              {isAssistant && (
                <TableCell>
                  {canManageSupport ? (
                    <Select
                      value={session.supportStatus}
                      onValueChange={value => {
                        if (Object.values(AttendanceStatus).includes(value as AttendanceStatus)) {
                          onSupportStatusChange(session.sessionId, value as AttendanceStatus);
                        }

                      }}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue><AttendanceStatusBadge status={session.supportStatus} /></SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(AttendanceStatus).map(status => (
                          <SelectItem key={status} value={status}>
                            <AttendanceStatusBadge status={status} />
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : <AttendanceStatusBadge status={session.supportStatus} />}
                </TableCell>
              )}
              {isAssistant && (
                <TableCell className="whitespace-nowrap">
                  {completionLabel(session.gradingComplete, session.gradingTotal)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function SessionPagination({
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

export function StaffDashboard({
  role,
  sessions,
  activeStudentCount,
  reviewCount,
  canManageSupport,
  onSupportStatusChange,
}: {
  role: UserClassRole;
  sessions: StaffSession[];
  activeStudentCount: number;
  reviewCount: number;
  canManageSupport: boolean;
  onSupportStatusChange: (sessionId: string, status: AttendanceStatus) => void;
}) {
  const isAssistant = role === UserClassRole.TEACHER_ASSISTANT;
  const [month, setMonth] = useState(MONTH_ALL);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const now = Date.now();
  const elapsedSessions = sessions.filter(({ startTime }) => startTime && new Date(startTime).getTime() < now).length;
  const upcomingSessions = sessions.filter(({ startTime }) => startTime && new Date(startTime).getTime() >= now).length;
  const supportedSessions = sessions.filter(({ supportStatus }) => supportStatus === AttendanceStatus.PRESENT).length;
  const gradedCount = sessions.reduce((total, session) => total + session.gradingComplete, 0);
  const gradingTotal = sessions.reduce((total, session) => total + session.gradingTotal, 0);
  const gradingProgress = gradingTotal ? Math.round((gradedCount / gradingTotal) * 100) : 0;
  const monthOptions = useMemo(() => [...new Set(
    sessions.flatMap(session => {
      const key = monthKey(session.startTime);
      return key ? [key] : [];
    }),
  )].sort(), [sessions]);
  const filteredSessions = useMemo(() => sessions.filter(session => {
    if (month === MONTH_ALL) return true;
    if (month === MONTH_UNSCHEDULED) return session.startTime === null;
    return monthKey(session.startTime) === month;
  }), [sessions, month]);
  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / pageSize));
  const pagedSessions = filteredSessions.slice((page - 1) * pageSize, page * pageSize);
  const monthLabelValue = month === MONTH_ALL
    ? "Tháng: Tất cả"
    : month === MONTH_UNSCHEDULED
      ? "Chưa xếp lịch"
      : monthLabel(month);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <div className="space-y-6">
      <div className={`grid gap-4 sm:grid-cols-2 ${isAssistant ? "xl:grid-cols-4" : "xl:grid-cols-5"}`}>
        <MetricCard
          title="Tổng số buổi học"
          value={String(sessions.length)}
          detail={isAssistant ? `${supportedSessions} buổi đã ghi nhận hỗ trợ` : "Trong lớp học"}
          icon={CalendarCheck2}
        />
        <MetricCard
          title={isAssistant ? "Buổi đã hỗ trợ" : "Buổi đã diễn ra"}
          value={isAssistant ? `${supportedSessions} / ${sessions.length}` : String(elapsedSessions)}
          detail={isAssistant ? "Đã xác nhận tham gia" : "Theo lịch buổi học"}
          icon={ClipboardCheck}
        />
        <MetricCard
          title={isAssistant ? "Bài đã chấm/nhận xét" : "Buổi sắp tới"}
          value={isAssistant ? `${gradedCount} / ${gradingTotal}` : String(upcomingSessions)}
          detail={isAssistant ? `${gradingProgress}% tiến độ chấm bài toàn lớp` : "Theo lịch buổi học"}
          icon={isAssistant ? ClipboardCheck : CalendarCheck2}
        />
        {!isAssistant && (
          <MetricCard
            title="Học sinh đang hoạt động"
            value={String(activeStudentCount)}
            detail="Sĩ số hiện tại"
            icon={Users}
          />
        )}
        <MetricCard
          title="Nhận xét đã viết"
          value={String(reviewCount)}
          detail="Trong lớp học này"
          icon={MessageSquareText}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2">
            {isAssistant ? <ClipboardCheck className="size-5 text-purple-700" /> : <GraduationCap className="size-5 text-blue-700" />}
            {isAssistant ? "Buổi học và tiến độ hỗ trợ" : "Danh sách buổi học phụ trách"}
          </CardTitle>
          <Select
            value={month}
            onValueChange={value => {
              setMonth(value);
              setPage(1);
            }}
          >
            <SelectTrigger
              className="h-8 w-auto min-w-32 border-slate-300 bg-white"
              style={filterTriggerStyle(monthLabelValue)}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={MONTH_ALL}>Tháng: Tất cả</SelectItem>
              {sessions.some(session => session.startTime === null) && (
                <SelectItem value={MONTH_UNSCHEDULED}>Chưa xếp lịch</SelectItem>
              )}
              {monthOptions.map(value => (
                <SelectItem key={value} value={value}>{monthLabel(value)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          <SessionTable
            sessions={pagedSessions}
            isAssistant={isAssistant}
            canManageSupport={canManageSupport}
            onSupportStatusChange={onSupportStatusChange}
          />
          <SessionPagination
            total={filteredSessions.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={size => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
