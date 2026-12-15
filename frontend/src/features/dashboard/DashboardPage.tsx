import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import type { UserClassResponse } from "@shared/src/dto/getUserClass/getUserClassResponse";
import type { UserClassDashboard, StudentTaskResult, StaffSession } from "../userClass/dashboardTypes";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { classDetailPath, isAdmin } from "../../lib/role";
import { formatDate, formatSessionDateTime } from "../../lib/DateTime";
import { useAuth } from "../auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../ui/accordion";
import { TaskResultStatusBadge } from "../taskResult/TaskResultBadge";

type UserClassListResponse = {
  items: UserClassResponse[];
  total: number;
};

type OverviewResponse = {
  classes: { open: number; closed: number };
  members: { active: number; suspended: number; students: number; staff: number };
  sessionsThisWeek: { total: number; completed: number; upcoming: number };
  progress: {
    overall: number;
    attendance: number;
    completion: number;
    attendancePresent: number;
    attendanceRecorded: number;
    taskCompleted: number;
    taskTotal: number;
  };
  trend: { name: string; attendance: number; completion: number }[];
  monthlySessions: { name: string; completed: number; upcoming: number }[];
};

type DashboardProfile = {
  membership: UserClassResponse;
  dashboard: UserClassDashboard;
};

type ScheduleItem = {
  sessionId: string;
  name: string;
  className: string;
  startTime: string;
  duration: number | null;
  supportStatus?: AttendanceStatus;
};

type IconType = typeof Users;
type Tone = "blue" | "purple" | "amber" | "green";

const ROLE_ORDER = [UserClassRole.TEACHER, UserClassRole.TEACHER_ASSISTANT, UserClassRole.STUDENT];
const ROLE_LABEL: Record<UserClassRole, string> = {
  TEACHER: "Giáo viên",
  TEACHER_ASSISTANT: "Trợ giảng",
  STUDENT: "Học sinh",
};

const TONE_CLASS: Record<Tone, string> = {
  blue: "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
  amber: "bg-amber-50 text-amber-700",
  green: "bg-green-50 text-green-700",
};

const percent = (complete: number, total: number) =>
  total ? Math.round((complete / total) * 100) : 0;

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = "blue",
}: {
  title: string;
  value: string | number;
  detail: string;
  icon: IconType;
  tone?: Tone;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold tracking-tight">{value}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className={`rounded-lg p-2 ${TONE_CLASS[tone]}`}>
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

function scheduleItemsForProfiles(profiles: DashboardProfile[]): ScheduleItem[] {
  const items: ScheduleItem[] = profiles.flatMap(profile => {
    const className = profile.membership.class.name;
    if (profile.dashboard.role === UserClassRole.STUDENT) {
      const sessions = [
        ...(profile.dashboard.attendance ?? []).map(item => item.session),
        ...(profile.dashboard.taskResults ?? []).map(item => item.session),
      ];
      return sessions
        .filter(session => session.startTime)
        .map(session => ({
          sessionId: session.sessionId,
          name: session.name,
          className,
          startTime: session.startTime as string,
          duration: "duration" in session && typeof session.duration === "number"
            ? session.duration
            : null,
          supportStatus: undefined,
        })) as ScheduleItem[];
    }

    return (profile.dashboard.sessions ?? [])
      .filter(session => session.startTime)
      .map(session => ({
        sessionId: session.sessionId,
        name: session.name,
        className,
        startTime: session.startTime as string,
        duration: session.duration,
        supportStatus: session.supportStatus,
      })) as ScheduleItem[];
  });

  return [...new Map(items.map(item => [item.sessionId, item])).values()];
}

function nextSchedule(sessions: ScheduleItem[]) {
  const upcoming = sessions
    .filter(session => new Date(session.startTime).getTime() >= Date.now())
    .sort((left, right) => new Date(left.startTime).getTime() - new Date(right.startTime).getTime())[0];
  if (!upcoming) return null;

  const date = new Date(upcoming.startTime);
  const weekday = new Intl.DateTimeFormat("vi-VN", { weekday: "long" }).format(date);
  const dateLabel = formatDate(date);
  const time = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  const end = upcoming.duration
    ? new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(date.getTime() + upcoming.duration * 60_000))
    : null;

  return {
    value: `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} · ${dateLabel}`,
    detail: `${time}${end ? ` - ${end}` : ""} · ${upcoming.className}`,
  };
}

function ScheduleCard({
  sessions,
  title,
  actionLabel,
  assistant = false,
}: {
  sessions: ScheduleItem[];
  title: string;
  actionLabel: string;
  assistant?: boolean;
}) {
  const upcoming = sessions
    .filter(session => new Date(session.startTime).getTime() >= Date.now())
    .sort((left, right) => new Date(left.startTime).getTime() - new Date(right.startTime).getTime())
    .slice(0, 5);

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {upcoming.length ? upcoming.map(session => (
          <div key={session.sessionId} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{formatSessionDateTime(session.startTime, session.duration)}</p>
              <Link to={`/sessions/${session.sessionId}`} className="font-medium text-blue-700 hover:underline">
                {session.className} - {session.name}
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="border-transparent bg-slate-100 text-slate-700">Sắp tới</Badge>
              <Button asChild size="sm" className="bg-blue-600 text-white hover:bg-blue-700">
                <Link to={`/sessions/${session.sessionId}`}>
                  {assistant && session.supportStatus !== AttendanceStatus.PRESENT ? "Điểm danh" : actionLabel}
                </Link>
              </Button>
            </div>
          </div>
        )) : (
          <p className="py-8 text-center text-sm text-muted-foreground">Chưa có buổi học sắp tới.</p>
        )}
      </CardContent>
    </Card>
  );
}

function WarningCard({
  title,
  items,
}: {
  title: string;
  items: { title: string; detail: string; href?: string; actionLabel?: string }[];
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {items.length ? items.map((item, index) => (
          <div key={`${item.title}-${index}`} className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-medium text-amber-900">{item.title}</p>
              <p className="text-xs text-amber-800">{item.detail}</p>
            </div>
            {item.href && (
              <Button asChild size="sm" className="ml-auto bg-blue-600 text-white hover:bg-blue-700">
                <Link to={item.href}>{item.actionLabel ?? "Xử lý ngay"}</Link>
              </Button>
            )}
          </div>
        )) : (
          <p className="py-8 text-center text-sm text-muted-foreground">Không có cảnh báo mới.</p>
        )}
      </CardContent>
    </Card>
  );
}

function BarProgressChart({
  title,
  data,
  bars,
}: {
  title: string;
  data: Record<string, string | number>[];
  bars: { key: string; label: string; color: string }[];
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 12, right: 8, bottom: 8, left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tickFormatter={value => `${value}%`} />
              <Tooltip formatter={(value: number) => `${value}%`} />
              <Legend />
              {bars.map(bar => (
                <Bar key={bar.key} dataKey={bar.key} name={bar.label} fill={bar.color} radius={[3, 3, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function OverviewContent({ data }: { data: OverviewResponse }) {
  const classTotal = data.classes.open + data.classes.closed;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Lớp học đang mở" value={`${data.classes.open}/${classTotal}`} detail={`${data.classes.open} đang mở · ${data.classes.closed} đã đóng`} icon={BookOpen} tone="blue" />
        <MetricCard title="Thành viên hoạt động" value={data.members.active} detail={`${data.members.students} học sinh · ${data.members.staff} giáo viên/trợ giảng`} icon={Users} tone="purple" />
        <MetricCard title="Buổi học tuần này" value={data.sessionsThisWeek.total} detail={`${data.sessionsThisWeek.completed} đã diễn ra · ${data.sessionsThisWeek.upcoming} sắp tới`} icon={Calendar} tone="amber" />
        <MetricCard title="Chuyên cần & Hoàn thành bài" value={`${data.progress.overall}%`} detail={`${data.progress.attendance}% chuyên cần · ${data.progress.completion}% hoàn thành`} icon={GraduationCap} tone="green" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Xu hướng tỷ lệ điểm danh & Hoàn thành bài tập (6 tháng gần nhất)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.trend} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tickFormatter={value => `${value}%`} />
                  <Tooltip formatter={(value: number) => `${value}%`} />
                  <Legend />
                  <Line type="monotone" dataKey="attendance" name="Tỷ lệ chuyên cần" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="completion" name="Tỷ lệ hoàn thành bài tập" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Số buổi học theo tháng (6 tháng gần nhất)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlySessions} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 20]} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="completed" name="Buổi đã diễn ra" stackId="sessions" fill="#2563eb" />
                  <Bar dataKey="upcoming" name="Buổi sắp tới" stackId="sessions" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StaffRoleContent({
  role,
  profiles,
}: {
  role: UserClassRole;
  profiles: DashboardProfile[];
}) {
  const roleProfiles = profiles.filter(profile => profile.dashboard.role === role);
  const sessions = roleProfiles.flatMap(profile =>
    (profile.dashboard.sessions ?? []).map(session => ({ ...session, className: profile.membership.class.name })),
  );
  const schedules = scheduleItemsForProfiles(roleProfiles);
  const next = nextSchedule(schedules);
  const activeStudents = roleProfiles.reduce((total, profile) => total + (profile.dashboard.activeStudentCount ?? 0), 0);
  const attendanceTaken = sessions.reduce((total, session) => total + session.attendanceTaken, 0);
  const attendanceTotal = sessions.reduce((total, session) => total + session.attendanceTotal, 0);
  const gradingComplete = sessions.reduce((total, session) => total + session.gradingComplete, 0);
  const gradingTotal = sessions.reduce((total, session) => total + session.gradingTotal, 0);
  const assistant = role === UserClassRole.TEACHER_ASSISTANT;
  const unassigned = sessions.filter(session => session.startTime === null);
  const incompleteAttendance = sessions.filter(session => session.attendanceTaken < session.attendanceTotal);
  const chartData = roleProfiles.map(profile => {
    const profileSessions = profile.dashboard.sessions ?? [];
    const taken = profileSessions.reduce((total, session) => total + session.attendanceTaken, 0);
    const attendance = profileSessions.reduce((total, session) => total + session.attendanceTotal, 0);
    const complete = profileSessions.reduce((total, session) => total + session.gradingComplete, 0);
    const grading = profileSessions.reduce((total, session) => total + session.gradingTotal, 0);
    return {
      name: profile.membership.class.name,
      attendance: percent(taken, attendance),
      grading: percent(complete, grading),
      remaining: 100 - percent(complete, grading),
    };
  });

  const warningItems = assistant
    ? [
      ...incompleteAttendance.slice(0, 3).map(session => ({
        title: `${session.className} - ${session.name}`,
        detail: "Chưa điểm danh đầy đủ học sinh.",
        href: `/sessions/${session.sessionId}`,
        actionLabel: "Điểm danh ngay",
      })),
      ...sessions.filter(session => session.gradingComplete < session.gradingTotal).slice(0, 3).map(session => ({
        title: `${session.className} - ${session.name}`,
        detail: "Còn bài tập chưa chấm điểm.",
        href: `/sessions/${session.sessionId}`,
        actionLabel: "Chấm bài ngay",
      })),
    ]
    : unassigned.slice(0, 3).map(session => ({
      title: `${session.className} - ${session.name}`,
      detail: "Chưa tạo buổi học mới tuần này.",
      href: `/sessions/${session.sessionId}`,
      actionLabel: "Tạo buổi học ngay",
    }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title={assistant ? "Lớp hỗ trợ" : "Lớp đang giảng dạy"}
          value={roleProfiles.length}
          detail={`${roleProfiles.length} lớp đang hoạt động`}
          icon={BookOpen}
          tone="blue"
        />
        <MetricCard
          title={assistant ? "Buổi học chưa điểm danh" : "Buổi dạy sắp tới"}
          value={assistant ? incompleteAttendance.length : (next?.value ?? "Chưa có lịch")}
          detail={assistant ? "Cần kiểm tra điểm danh" : (next?.detail ?? "Chưa có buổi học")}
          icon={Calendar}
          tone="purple"
        />
        <MetricCard
          title={assistant ? "Bài tập chưa chấm điểm" : "Lớp chưa có buổi học mới tuần này"}
          value={assistant ? gradingTotal - gradingComplete : unassigned.length}
          detail={assistant ? `${gradingComplete}/${gradingTotal} bài đã chấm` : "Cần cập nhật lịch buổi học"}
          icon={ClipboardCheck}
          tone="amber"
        />
        <MetricCard
          title={assistant
            ? `Nhận xét tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()} đã viết`
            : "Tỷ lệ chuyên cần trung bình"}
          value={assistant
            ? `${roleProfiles.reduce((total, profile) => total + (profile.dashboard.reviewCount ?? 0), 0)} / ${activeStudents} học sinh`
            : `${percent(attendanceTaken, attendanceTotal)}%`}
          detail={assistant
            ? `${percent(
              roleProfiles.reduce((total, profile) => total + (profile.dashboard.reviewCount ?? 0), 0),
              activeStudents,
            )}% đã hoàn thành`
            : `${attendanceTaken}/${attendanceTotal} buổi đã điểm danh`}
          icon={assistant ? ShieldCheck : GraduationCap}
          tone="green"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <BarProgressChart
          title={assistant ? "Tiến độ chấm bài & nhận xét tháng theo lớp" : "Tỷ lệ chuyên cần & Hoàn thành bài tập theo lớp phụ trách"}
          data={chartData}
          bars={assistant
            ? [
              { key: "grading", label: "Đã chấm/nhận xét", color: "#2563eb" },
              { key: "remaining", label: "Chưa chấm", color: "#f59e0b" },
            ]
            : [
              { key: "attendance", label: "Chuyên cần", color: "#06b6d4" },
              { key: "grading", label: "Hoàn thành bài tập", color: "#2563eb" },
            ]}
        />
        <WarningCard
          title={assistant ? "Việc cần xử lý" : "Cảnh báo lớp chưa tạo buổi học mới tuần này"}
          items={warningItems}
        />
      </div>

      <ScheduleCard
        sessions={schedules}
        title={assistant ? "Lịch các buổi học sắp tới" : "Lịch các buổi dạy sắp tới"}
        actionLabel={assistant ? "Vào buổi học" : "Vào buổi học"}
        assistant={assistant}
      />
    </div>
  );
}

function StudentTasks({
  taskResults,
  profiles,
}: {
  taskResults: StudentTaskResult[];
  profiles: DashboardProfile[];
}) {
  const applicableStatuses = new Set<TaskResultStatus>([
    TaskResultStatus.COMPLETED,
    TaskResultStatus.PENDING,
    TaskResultStatus.OVERDUE,
  ]);
  const sessionGroups = new Map<string, {
    sessionId: string;
    sessionName: string;
    className: string;
    startTime: string | null;
    tasks: StudentTaskResult[];
  }>();

  taskResults
    .filter(task => applicableStatuses.has(task.status))
    .forEach(task => {
      const existing = sessionGroups.get(task.session.sessionId);
      const className = profiles.find(profile =>
        profile.dashboard.taskResults?.some(item =>
          item.session.sessionId === task.session.sessionId,
        ),
      )?.membership.class.name ?? "Lớp học";
      const group = existing ?? {
        sessionId: task.session.sessionId,
        sessionName: task.session.name,
        className,
        startTime: task.session.startTime,
        tasks: [],
      };
      group.tasks.push(task);
      sessionGroups.set(task.session.sessionId, group);
    });

  const sessions = [...sessionGroups.values()]
    .sort((left, right) => {
      const leftDate = left.startTime ? new Date(left.startTime).getTime() : 0;
      const rightDate = right.startTime ? new Date(right.startTime).getTime() : 0;
      return rightDate - leftDate;
    })
    .slice(0, 5);

  const removeSessionPrefix = (contentName: string, sessionName: string) => {
    const normalizedName = contentName.trim();
    const normalizedSession = sessionName.trim();
    const prefix = `${normalizedSession} - `;
    return normalizedName.startsWith(prefix)
      ? normalizedName.slice(prefix.length).trim()
      : normalizedName;
  };

  return (
    <Card>
      <CardHeader><CardTitle>Tiến độ làm bài theo từng buổi học</CardTitle></CardHeader>
      <CardContent>
        <Accordion type="multiple" className="space-y-3">
          {sessions.map(session => {
            const completed = session.tasks.filter(task => task.status === TaskResultStatus.COMPLETED).length;
            const completion = percent(completed, session.tasks.length);
            return (
              <AccordionItem
                key={session.sessionId}
                value={session.sessionId}
                className="rounded-md border px-3 last:border-b"
              >
                <AccordionTrigger className="py-3 hover:no-underline">
                  <div className="flex w-full flex-wrap items-start justify-between gap-3 pr-2">
                    <div className="text-left">
                      <p className="font-medium">{session.className} - {session.sessionName}</p>
                      <p className="text-xs font-normal text-muted-foreground">
                        {session.startTime ? formatDate(session.startTime) : "Chưa xếp lịch"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{completion}% hoàn thành</p>
                      <p className="text-xs font-normal text-muted-foreground">{completed}/{session.tasks.length} bài</p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="border-t pt-3">
                  <div className="space-y-2">
                    {session.tasks.map(task => (
                      <div key={`${task.session.sessionId}-${task.content.contentId}`} className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">
                            {removeSessionPrefix(task.content.name, session.sessionName)}
                          </p>
                          {task.score !== null && (
                            <p className="text-xs text-muted-foreground">
                              Điểm: {task.score}/{task.content.requiredScore ?? "—"}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <TaskResultStatusBadge status={task.status} />
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/sessions/${task.session.sessionId}`}>Xem chi tiết</Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
        {!sessions.length && <p className="py-8 text-center text-sm text-muted-foreground">Chưa có bài tập.</p>}
      </CardContent>
    </Card>
  );
}

function StudentRoleContent({ profiles }: { profiles: DashboardProfile[] }) {
  const roleProfiles = profiles.filter(profile => profile.dashboard.role === UserClassRole.STUDENT);
  const attendance = roleProfiles.flatMap(profile => profile.dashboard.attendance ?? []);
  const taskResults = roleProfiles.flatMap(profile => profile.dashboard.taskResults ?? []);
  const applicableTaskResults = taskResults.filter(task =>
    task.status === TaskResultStatus.COMPLETED
    || task.status === TaskResultStatus.PENDING
    || task.status === TaskResultStatus.OVERDUE,
  );
  const schedules = scheduleItemsForProfiles(roleProfiles);
  const next = nextSchedule(schedules);
  const attendanceTaken = attendance.filter(item => item.status !== AttendanceStatus.NOT_TAKEN);
  const attendancePresent = attendanceTaken.filter(item => item.status === AttendanceStatus.PRESENT);
  const completed = applicableTaskResults.filter(item => item.status === TaskResultStatus.COMPLETED);
  const incomplete = applicableTaskResults.filter(item =>
    item.status === TaskResultStatus.PENDING || item.status === TaskResultStatus.OVERDUE,
  );
  const chartData = roleProfiles.map(profile => {
    const profileAttendance = profile.dashboard.attendance ?? [];
    const profileTasks = (profile.dashboard.taskResults ?? []).filter(task =>
      task.status === TaskResultStatus.COMPLETED
      || task.status === TaskResultStatus.PENDING
      || task.status === TaskResultStatus.OVERDUE,
    );
    const taken = profileAttendance.filter(item => item.status !== AttendanceStatus.NOT_TAKEN);
    const present = taken.filter(item => item.status === AttendanceStatus.PRESENT);
    return {
      name: profile.membership.class.name,
      attendance: percent(present.length, taken.length),
      tasks: percent(
        profileTasks.filter(item => item.status === TaskResultStatus.COMPLETED).length,
        profileTasks.length,
      ),
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Lớp đang theo học" value={roleProfiles.length} detail={`${roleProfiles.length} lớp đang hoạt động`} icon={BookOpen} tone="blue" />
        <MetricCard title="Buổi học sắp tới" value={next?.value ?? "Chưa có lịch"} detail={next?.detail ?? "Chưa có buổi học"} icon={Calendar} tone="purple" />
        <MetricCard title="Bài tập chưa hoàn thành" value={incomplete.length} detail={`${completed.length}/${applicableTaskResults.length} bài đã hoàn thành`} icon={ClipboardCheck} tone="amber" />
        <MetricCard title="Tỷ lệ chuyên cần" value={`${percent(attendancePresent.length, attendanceTaken.length)}%`} detail={`${attendancePresent.length}/${attendanceTaken.length} buổi có mặt`} icon={GraduationCap} tone="green" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <BarProgressChart
          title="Tỷ lệ chuyên cần & Hoàn thành bài tập theo từng lớp đang học"
          data={chartData}
          bars={[
            { key: "attendance", label: "Chuyên cần", color: "#06b6d4" },
            { key: "tasks", label: "Hoàn thành bài tập", color: "#2563eb" },
          ]}
        />
        <StudentTasks taskResults={taskResults} profiles={roleProfiles} />
      </div>

      <ScheduleCard sessions={schedules} title="Lịch các buổi học sắp tới" actionLabel="Vào buổi học" />
    </div>
  );
}

export const DashboardPage: React.FC = () => {
  const { currentUser } = useAuth();
  const administrator = isAdmin(currentUser?.role);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [profiles, setProfiles] = useState<DashboardProfile[]>([]);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(false);
      try {
        const profileRequest = api.get<UserClassListResponse>(
          `/users/${currentUser?.userId}/classes`,
          { params: { page: 1, pageSize: 100 } },
        );
        const overviewRequest = api.get<OverviewResponse>("/dashboard/overview");
        const [profileResponse, overviewResponse] = await Promise.all([profileRequest, overviewRequest]);
        const membershipPages = Math.max(1, Math.ceil(profileResponse.data.total / 100));
        const remainingMemberships = await Promise.all(
          Array.from({ length: membershipPages - 1 }, (_, index) =>
            api.get<UserClassListResponse>(`/users/${currentUser?.userId}/classes`, {
              params: { page: index + 2, pageSize: 100 },
            }),
          ),
        );
        const memberships = [
          ...profileResponse.data.items,
          ...remainingMemberships.flatMap(response => response.data.items),
        ];
        const profileDashboards = await Promise.all(
          memberships.map(membership =>
            api.get<UserClassDashboard>(`/user-classes/${membership.userClassId}/dashboard`)
              .then(response => ({ membership, dashboard: response.data })),
          ),
        );
        if (!active) return;
        setProfiles(profileDashboards);
        setOverview(overviewResponse.data);
      } catch (loadError) {
        if (!active) return;
        setError(true);
        handleApiError(loadError);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [administrator, currentUser?.userId]);

  const availableRoles = useMemo(() => {
    const roles = new Set(profiles.map(profile => profile.dashboard.role));
    return ROLE_ORDER.filter(role => roles.has(role));
  }, [profiles]);

  useEffect(() => {
    if (activeTab !== "overview" && !availableRoles.includes(activeTab as UserClassRole)) {
      setActiveTab("overview");
    }
  }, [activeTab, availableRoles]);

  if (loading) return <p className="text-sm text-muted-foreground">Đang tải dashboard...</p>;
  if (error) return <p role="alert" className="text-sm text-red-600">Không thể tải dữ liệu dashboard.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-gray-500">
          {administrator
            ? "Tổng quan hệ thống quản lý học tập"
            : "Tổng quan theo vai trò và các buổi học của bạn"}
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto w-fit gap-1 rounded-xl bg-slate-100 p-1">
          <TabsTrigger value="overview" className="h-9 rounded-lg px-4 data-[state=active]:bg-blue-600 data-[state=active]:text-white">
            Tổng quan
          </TabsTrigger>
          {availableRoles.map(role => (
            <TabsTrigger
              key={role}
              value={role}
              className="h-9 rounded-lg px-4 data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              {ROLE_LABEL[role]}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          {overview && <OverviewContent data={overview} />}
        </TabsContent>

        {availableRoles.map(role => (
          <TabsContent key={role} value={role} className="mt-6">
            {role === UserClassRole.STUDENT
              ? <StudentRoleContent profiles={profiles} />
              : <StaffRoleContent role={role} profiles={profiles} />}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};
