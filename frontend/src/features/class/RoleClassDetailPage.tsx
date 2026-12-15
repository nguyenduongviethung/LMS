import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CalendarDays,
  Check,
  Clock3,
  Coins,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { AttendanceResponse } from "@shared/src/dto/getAttendance/getAttendanceResponse";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { AccessRole } from "../../lib/role";
import { formatDate, formatDateTime, formatSessionDateTime } from "../../lib/DateTime";
import { useAuth } from "../auth/AuthContext";
import { useClass } from "./ClassContext";
import { useSession } from "../session/SessionContext";
import { apiPaths } from "../../lib/apiPaths";
import { api } from "../../lib/axios";
import { classResourcePath } from "../../lib/role";
import { handleApiError } from "../../lib/handleApiError";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Avatar, AvatarFallback } from "../../ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../ui/dialog";
import { ClassStatusBadge } from "./ClassBadge";
import { USER_CLASS_ROLE_CONFIG } from "../userClass/UserClassBadge";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { UserRole, UserStatus } from "@shared/src/enums/user.enum";
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { GetUsersResponse } from "@shared/src/dto/getUsers/getUsersResponse";
import { asWithData, WithData } from "../../lib/entityTypes";
import { UpdateClassDialog } from "./UpdateClassDialog";
import { DeleteClassDialog } from "./DeleteClassDialog";
import { CreateSessionDialog } from "../session/CreateSessionDialog";
import { CreateUserClassDialog } from "../userClass/CreateUserClassDialog";
import { toast } from "sonner";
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

interface AttendanceRow {
  attendanceId?: string | number;
  userId?: string | number;
  status: string;
  note?: string | null;
  session?: {
    sessionId: string | number;
    name: string;
    startTime?: string | Date | null;
  };
}

type RosterType = "teachers" | "assistants" | "students";
type RosterMember = {
  userClassId: string;
  userId?: string;
  name?: string;
  email?: string;
  enrolledAt?: string | Date;
  user?: { userId?: string; name?: string; email?: string };
};

type ScheduleRow = {
  scheduleId: string;
  weekday: number;
  startTime: string;
  duration: number;
};

const WEEKDAY_LABELS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

const scheduleTimeRange = (startTime: string, duration: number) => {
  const [hours = 0, minutes = 0] = startTime.split(":").map(Number);
  const totalMinutes = hours * 60 + minutes + duration;
  const endHours = Math.floor(totalMinutes / 60) % 24;
  const endMinutes = totalMinutes % 60;
  return `${startTime} - ${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`;
};

function ScheduleDialog({
  open,
  schedule,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  schedule: ScheduleRow | null;
  onOpenChange: (open: boolean) => void;
  onSave: (data: Omit<ScheduleRow, "scheduleId">) => Promise<void>;
}) {
  const [weekday, setWeekday] = useState(schedule?.weekday ?? 1);
  const [startTime, setStartTime] = useState(schedule?.startTime ?? "08:00");
  const [duration, setDuration] = useState(schedule?.duration ?? 90);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setWeekday(schedule?.weekday ?? 1);
    setStartTime(schedule?.startTime ?? "08:00");
    setDuration(schedule?.duration ?? 90);
  }, [schedule, open]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setWorking(true);
    try {
      await onSave({ weekday, startTime, duration });
      onOpenChange(false);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>{schedule ? "Cập nhật lịch học" : "Thêm lịch học"}</DialogTitle>
          <DialogDescription>
            Thiết lập thứ, giờ bắt đầu và thời lượng cho lịch học định kỳ.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="schedule-weekday">Thứ trong tuần</Label>
              <Select value={String(weekday)} onValueChange={value => setWeekday(Number(value))}>
                <SelectTrigger id="schedule-weekday" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WEEKDAY_LABELS.map((label, index) => (
                    <SelectItem key={index} value={String(index)}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="schedule-start">Giờ bắt đầu</Label>
              <Input
                id="schedule-start"
                type="time"
                value={startTime}
                onChange={event => setStartTime(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="schedule-duration">Thời lượng (phút)</Label>
              <Input
                id="schedule-duration"
                type="number"
                min={1}
                max={1440}
                value={duration}
                onChange={event => setDuration(Number(event.target.value))}
                required
              />
            </div>
          </div>
          <DialogFooter className="border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={working}>Hủy</Button>
            <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700" disabled={working}>
              {working ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const rosterConfig: Record<RosterType, { label: string; className: string }> = {
  teachers: USER_CLASS_ROLE_CONFIG[UserClassRole.TEACHER],
  assistants: USER_CLASS_ROLE_CONFIG[UserClassRole.TEACHER_ASSISTANT],
  students: USER_CLASS_ROLE_CONFIG[UserClassRole.STUDENT],
};

const initialsColor = (name: string) => {
  const colors = ["bg-indigo-600", "bg-cyan-600", "bg-orange-500", "bg-purple-600", "bg-rose-500", "bg-blue-500"];
  return colors[(name.codePointAt(0) ?? 0) % colors.length];
};

const sessionTime = (value: Date | string | null) => value ? new Date(value).getTime() : null;

const orderSessions = <T extends { data: { startTime: Date | string | null } }>(sessions: T[]) => {
  return [...sessions].sort((left, right) => {
    const leftTime = sessionTime(left.data.startTime);
    const rightTime = sessionTime(right.data.startTime);
    if (leftTime === null) return rightTime === null ? 0 : -1;
    if (rightTime === null) return 1;
    return rightTime - leftTime;
  });
};

const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map(part => part[0]).join("").toUpperCase();

export const RoleClassDetailPage: React.FC<{ role: AccessRole }> = ({ role }) => {
  const { classId: classIdParam } = useParams<{ classId: string }>();
  const classId = classIdParam ?? "";
  const { currentClass, fetchClass, updateClass, deleteClass } = useClass();
  const { sessions, fetchSessions } = useSession();
  const { currentUser } = useAuth();
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [attendanceError, setAttendanceError] = useState("");
  const [rosters, setRosters] = useState<Record<RosterType, RosterMember[]>>({
    teachers: [],
    assistants: [],
    students: [],
  });
  const [loadedRosters, setLoadedRosters] = useState<RosterType[]>([]);
  const [loadingRosters, setLoadingRosters] = useState<RosterType[]>([]);
  const [rosterErrors, setRosterErrors] = useState<Partial<Record<RosterType, string>>>({});
  const [createRosterType, setCreateRosterType] = useState<RosterType | null>(null);
  const [userOptions, setUserOptions] = useState<WithData<UserResponse>[]>([]);
  const [userOptionsLoaded, setUserOptionsLoaded] = useState(false);
  const [loadingUserOptionsFor, setLoadingUserOptionsFor] = useState<RosterType | null>(null);
  const [openCreateSession, setOpenCreateSession] = useState(false);
  const [openUpdateClass, setOpenUpdateClass] = useState(false);
  const [openDeleteClass, setOpenDeleteClass] = useState(false);
  const [confirmStatusChange, setConfirmStatusChange] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<ScheduleRow | null>(null);
  const [scheduleDeleteTarget, setScheduleDeleteTarget] = useState<ScheduleRow | null>(null);
  const [scheduleWorking, setScheduleWorking] = useState(false);
  const isAdministrator = role === AccessRole.ADMIN;
  const canManageClass = isAdministrator || role === AccessRole.TEACHER;
  const isStudent = role === AccessRole.STUDENT;

  useEffect(() => {
    if (!classId) return;
    void fetchClass(classId);
    void fetchSessions(classId);
  }, [classId]);

  const orderedSessions = useMemo(() => orderSessions(sessions), [sessions]);
  const recentSessions = orderedSessions.slice(0, 5);

  const loadRoster = async (type: RosterType, force = false) => {
    if ((!force && loadedRosters.includes(type)) || loadingRosters.includes(type)) return;
    setLoadingRosters(current => [...current, type]);
    setRosterErrors(current => ({ ...current, [type]: undefined }));
    try {
      const { data } = await api.get<RosterMember[] | { data: RosterMember[] }>(apiPaths.classRoster[type](classId));
      const members = Array.isArray(data) ? data : data.data;
      setRosters(current => ({ ...current, [type]: members }));
      setLoadedRosters(current => [...current, type]);
    } catch (error) {
      handleApiError(error);
      setRosterErrors(current => ({ ...current, [type]: "Không thể tải danh sách thành viên." }));
    } finally {
      setLoadingRosters(current => current.filter(loadingType => loadingType !== type));
    }
  };

  const openCreateUserClass = async (type: RosterType) => {
    if (!userOptionsLoaded) {
      setLoadingUserOptionsFor(type);
      try {
        const allUsers: WithData<UserResponse>[] = [];
        let page = 1;
        let total = 0;
        do {
          const { data } = await api.get<{ items: GetUsersResponse[]; total: number }>("/users", {
            params: { page, pageSize: 100, status: UserStatus.ACTIVE },
          });
          total = data.total;
          allUsers.push(...data.items.map(user => asWithData({
            ...user,
            role: user.role as UserRole,
            birthDate: user.birthDate ? new Date(user.birthDate) : null,
            createdAt: new Date(user.createdAt),
            updatedAt: new Date(user.updatedAt),
            deletedAt: user.deletedAt ? new Date(user.deletedAt) : null,
          })));
          page += 1;
        } while (allUsers.length < total);
        setUserOptions(allUsers);
        setUserOptionsLoaded(true);
      } catch (error) {
        handleApiError(error);
        return;
      } finally {
        setLoadingUserOptionsFor(null);
      }
    }
    setCreateRosterType(type);
  };

  useEffect(() => {
    if (isStudent) return;
    setRosters({ teachers: [], assistants: [], students: [] });
    setLoadedRosters([]);
    setLoadingRosters([]);
    setRosterErrors({});
    void Promise.all((Object.keys(rosterConfig) as RosterType[]).map(type => loadRoster(type)));
  }, [classId, isStudent]);

  const loadAttendance = async () => {
    if (!currentUser || attendanceLoaded || attendanceLoading) return;
    setAttendanceLoading(true);
    setAttendanceError("");
    try {
      const classSessions = sessions.length ? sessions : await fetchSessions(classId);
      const results = await Promise.all(classSessions.map(async session => {
        const { data } = await api.get<AttendanceResponse[]>(apiPaths.attendance.session(session.data.sessionId));
        return data
          .filter(row => String(row.userClass.user.userId) === String(currentUser.userId))
          .map(row => ({
            attendanceId: row.userClass.userClassId,
            userId: row.userClass.user.userId,
            status: row.status,
            note: row.note,
            session: row.session,
          }));
      }));
      setAttendance(results.flat());
      setAttendanceLoaded(true);
    } catch {
      setAttendance([]);
      setAttendanceError("Không thể tải dữ liệu điểm danh.");
    } finally {
      setAttendanceLoading(false);
    }
  };

  const toggleAttendance = () => {
    const nextOpen = !attendanceOpen;
    setAttendanceOpen(nextOpen);
    if (nextOpen) void loadAttendance();
  };

  const refreshClassData = () => {
    void fetchClass(classId);
    void fetchSessions(classId);
  };

  const toggleClassStatus = async () => {
    if (!currentClass) return;
    setStatusUpdating(true);
    try {
      const nextStatus = currentClass.data.status === ClassStatus.OPEN
        ? ClassStatus.CLOSED
        : ClassStatus.OPEN;
      await updateClass(classId, {
        name: cls.name,
        description: cls.description,
        defaultTuition: cls.defaultTuition,
        status: nextStatus,
      });
      await fetchClass(classId);
      toast.success(nextStatus === ClassStatus.CLOSED ? "Đã đóng lớp học" : "Đã mở lớp học");
      setConfirmStatusChange(false);
    } catch (error) {
      handleApiError(error);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleClassUpdateSuccess = () => {
    refreshClassData();
    setOpenUpdateClass(false);
  };

  const handleClassDeleteSuccess = () => {
    setOpenDeleteClass(false);
    window.location.assign("/classes");
  };

  const handleSessionCreated = async () => {
    await fetchSessions(classId);
    setOpenCreateSession(false);
  };

  const saveSchedule = async (data: Omit<ScheduleRow, "scheduleId">) => {
    const isUpdate = scheduleTarget !== null;
    try {
      if (scheduleTarget) {
        await api.put(`/classes/${classId}/schedules/${scheduleTarget.scheduleId}`, data);
      } else {
        await api.post(`/classes/${classId}/schedules`, data);
      }
      await fetchClass(classId);
      setScheduleTarget(null);
      toast.success(isUpdate ? "Đã cập nhật lịch học" : "Đã thêm lịch học");
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const deleteSchedule = async () => {
    if (!scheduleDeleteTarget) return;
    setScheduleWorking(true);
    try {
      await api.delete(`/classes/${classId}/schedules/${scheduleDeleteTarget.scheduleId}`);
      await fetchClass(classId);
      setScheduleDeleteTarget(null);
      toast.success("Đã xóa lịch học");
    } catch (error) {
      handleApiError(error);
    } finally {
      setScheduleWorking(false);
    }
  };


  if (!currentClass) return <p className="text-gray-500">Đang tải thông tin lớp...</p>;

  const cls = currentClass.data;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <Button variant="outline" asChild>
          <Link to="/classes"><ArrowLeft className="mr-2 size-4" />Quay lại danh sách lớp</Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-semibold tracking-tight">{cls.name}</h1>
          <p className="mt-1 text-gray-500">Chi tiết thông tin lớp học, quản lý thành viên và danh sách buổi học</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isStudent && (
            <Button variant="outline" asChild>
              <Link to={`/classes/${classId}/analytics`}>
                <CalendarDays className="mr-2 size-4" />Phân tích lớp
              </Link>
            </Button>
          )}
          {canManageClass && (
            <Button variant="outline" onClick={() => setOpenUpdateClass(true)}>
              <Pencil className="mr-2 size-4" />Chỉnh sửa
            </Button>
          )}
          {canManageClass && (
            <Button
              variant="outline"
              onClick={() => setConfirmStatusChange(true)}
              className={cls.status === ClassStatus.OPEN
                ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200"
                : "border-green-300 bg-green-100 text-green-900 hover:bg-green-200"}
            >
              {cls.status === ClassStatus.OPEN
                ? <><Ban className="mr-2 size-4" />Đóng lớp học</>
                : <><Check className="mr-2 size-4" />Mở lớp học</>}
            </Button>
          )}
          {isAdministrator && (
            <Button
              onClick={() => setOpenDeleteClass(true)}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              <Trash2 className="mr-2 size-4" />Xóa lớp học
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader><CardTitle>Thông tin lớp học</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-[160px_minmax(0,1fr)] items-start gap-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground"><FileText className="size-4" />Mô tả:</div>
              <p className="whitespace-pre-wrap">{cls.description || "Chưa có mô tả"}</p>
            </div>
            <div className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground"><Clock3 className="size-4" />Trạng thái:</div>
              <div><ClassStatusBadge status={cls.status} /></div>
            </div>
            <div className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground"><Coins className="size-4" />Học phí mặc định:</div>
              <span>{cls.defaultTuition != null ? `${cls.defaultTuition.toLocaleString("vi-VN")} đ / buổi` : "Chưa thiết lập"}</span>
            </div>
            <div className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground"><CalendarDays className="size-4" />Ngày tạo:</div>
              <span>{formatDate(cls.createdAt)}</span>
            </div>
            <div className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground"><RefreshCw className="size-4" />Cập nhật lần cuối:</div>
              <span>{formatDate(cls.updatedAt)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Lịch học định kỳ hàng tuần</CardTitle>
            {canManageClass && (
              <Button
                size="sm"
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => {
                  setScheduleTarget(null);
                  setScheduleDialogOpen(true);
                }}
              >
                <Plus className="mr-2 size-4" />Thêm lịch học
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {cls.schedules.length ? (
              <div className="space-y-2">
                {cls.schedules.map(schedule => (
                  <div key={schedule.scheduleId} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                    <span className="font-medium">
                      {WEEKDAY_LABELS[schedule.weekday] ?? `Ngày ${schedule.weekday}`}
                      {schedule.startTime ? `: ${scheduleTimeRange(schedule.startTime, schedule.duration)}` : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">{schedule.duration} phút</span>
                      {canManageClass && (
                        <>
                          <Button
                            variant="outline"
                            size="icon"
                            className="size-8"
                            title="Sửa lịch học"
                            onClick={() => {
                              setScheduleTarget(schedule);
                              setScheduleDialogOpen(true);
                            }}
                          >
                            <Pencil className="size-4 text-blue-600" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="size-8 text-red-600 hover:text-red-700"
                            title="Xóa lịch học"
                            onClick={() => setScheduleDeleteTarget(schedule)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Chưa có lịch học định kỳ.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Buổi học ({sessions.length} buổi)</CardTitle>
          {canManageClass && (
            <Button
              size="sm"
              onClick={() => setOpenCreateSession(true)}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              <Plus className="mr-2 size-4" />Thêm buổi học
            </Button>
          )}
        </CardHeader>
        {recentSessions.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">Chưa có buổi học.</CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-[#faf9fc] hover:bg-[#faf9fc]">
                <TableHead className="pl-6 pr-4">Tên buổi học</TableHead>
                <TableHead className="px-4">Thời gian</TableHead>
                <TableHead className="px-4">Mô tả</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSessions.map(({ data: session }) => (
                <TableRow key={session.sessionId}>
                  <TableCell className="pl-6 pr-4">
                    <Link className="font-medium text-blue-700 hover:underline" to={`/sessions/${session.sessionId}`}>
                      {session.name}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-4">
                    {session.startTime ? formatSessionDateTime(session.startTime, session.duration) : "Chưa xếp lịch"}
                  </TableCell>
                  <TableCell className="max-w-[240px] truncate px-4">
                    {session.description || "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
          <span className="text-muted-foreground">Hiển thị {Math.min(5, sessions.length)} / {sessions.length} buổi học</span>
          <Button variant="link" size="sm" asChild className="text-blue-700">
            <Link to={classResourcePath(role, classId, "sessions")}>
              Xem tất cả {sessions.length} buổi học <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
        </div>
      </Card>

      {!isStudent && (
        <div className="grid gap-4 lg:grid-cols-3">
          {(Object.keys(rosterConfig) as RosterType[]).map(type => (
            <Card key={type} className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">
                  {rosterConfig[type].label} ({loadedRosters.includes(type) ? rosters[type].length : "..."})
                </CardTitle>
                {(isAdministrator || (role === AccessRole.TEACHER && type === "students")) && (
                  <Button
                    size="sm"
                    disabled={loadingUserOptionsFor !== null}
                    onClick={() => void openCreateUserClass(type)}
                    className="bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <Plus className="mr-2 size-4" />
                    {loadingUserOptionsFor === type ? "Đang tải..." : "Thêm"}
                  </Button>
                )}
              </CardHeader>
              <CardContent className="flex min-h-[230px] flex-1 flex-col">
                <div className="flex-1 space-y-3 pb-3">
                  {loadingRosters.includes(type) && <p className="text-sm text-muted-foreground">Đang tải danh sách...</p>}
                  {rosterErrors[type] && <p role="alert" className="text-sm text-red-600">{rosterErrors[type]}</p>}
                  {!loadingRosters.includes(type) && !rosterErrors[type] && loadedRosters.includes(type) && rosters[type].length === 0 && (
                    <p className="text-sm text-muted-foreground">Chưa có thành viên.</p>
                  )}
                  {loadedRosters.includes(type) && rosters[type].slice(0, 5).map((member, index) => {
                    const user = member.user ?? member;
                    const name = user.name ?? "Người dùng";
                    const avatarColor = initialsColor(name);
                    return (
                      <Link
                        key={member.userClassId ?? user.userId ?? member.userId ?? index}
                        to={`/user-classes/${member.userClassId}`}
                        className="flex items-center gap-3 rounded-md p-1 transition-colors hover:bg-slate-50"
                      >
                        <Avatar className={`size-9 text-white ${avatarColor}`}>
                          <AvatarFallback className={`font-medium text-white ${avatarColor}`}>
                            {name.trim().slice(0, 1).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">{name}</p>
                          {user.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
                        </div>
                        <Badge variant="outline" className={`shrink-0 ${rosterConfig[type].className}`}>
                          {rosterConfig[type].label}
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
                <div className="mt-auto border-t pt-3">
                  <Button variant="outline" className="w-full" asChild>
                    <Link to={classResourcePath(role, classId, type)}>
                      Mở danh sách {rosterConfig[type].label.toLowerCase()}
                      {loadedRosters.includes(type) && type === "students" ? ` (${rosters[type].length})` : ""}
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isStudent && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Điểm danh</CardTitle>
              <Button variant="outline" onClick={toggleAttendance} aria-expanded={attendanceOpen}>
                {attendanceOpen ? "Thu gọn" : "Xem điểm danh"}
              </Button>
            </div>
          </CardHeader>
          {attendanceOpen && <CardContent>
            {attendanceLoading && <p className="text-gray-500">Đang tải điểm danh...</p>}
            {attendanceError && <p role="alert" className="text-red-600">{attendanceError}</p>}
            {!attendanceLoading && attendanceLoaded && attendance.length === 0 && (
              <p className="text-gray-500">Chưa có dữ liệu điểm danh.</p>
            )}
            {!attendanceLoading && attendance.length > 0 && (
              <Table>
                <TableHeader><TableRow><TableHead>Buổi học</TableHead><TableHead>Thời gian</TableHead><TableHead>Trạng thái</TableHead><TableHead>Ghi chú</TableHead></TableRow></TableHeader>
                <TableBody>
                  {attendance.map((row, index) => (
                    <TableRow key={row.attendanceId ?? `${row.session?.sessionId}-${index}`}>
                      <TableCell>{row.session?.name ?? "-"}</TableCell>
                      <TableCell>{row.session?.startTime ? formatDateTime(row.session.startTime) : "Chưa xếp lịch"}</TableCell>
                      <TableCell>{row.status}</TableCell>
                      <TableCell>{row.note || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>}
        </Card>
      )}

      {openUpdateClass && (
        <UpdateClassDialog
          open={openUpdateClass}
          onOpenChange={setOpenUpdateClass}
          onSuccess={handleClassUpdateSuccess}
          cls={currentClass}
        />
      )}
      {openDeleteClass && (
        <DeleteClassDialog
          open={openDeleteClass}
          onOpenChange={setOpenDeleteClass}
          onSuccess={handleClassDeleteSuccess}
          cls={currentClass}
        />
      )}
      <CreateSessionDialog
        open={openCreateSession}
        onOpenChange={setOpenCreateSession}
        onSuccess={handleSessionCreated}
        classId={classId}
        className={cls.name}
      />
      <ScheduleDialog
        open={scheduleDialogOpen}
        schedule={scheduleTarget}
        onOpenChange={open => {
          setScheduleDialogOpen(open);
          if (!open) setScheduleTarget(null);
        }}
        onSave={saveSchedule}
      />
      <AlertDialog open={scheduleDeleteTarget !== null} onOpenChange={open => { if (!open && !scheduleWorking) setScheduleDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa lịch học?</AlertDialogTitle>
            <AlertDialogDescription>
              Lịch học {scheduleDeleteTarget ? WEEKDAY_LABELS[scheduleDeleteTarget.weekday] : ""} lúc {scheduleDeleteTarget?.startTime} sẽ bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={scheduleWorking}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={scheduleWorking}
                onClick={event => { event.preventDefault(); void deleteSchedule(); }}
              >
                {scheduleWorking ? "Đang xóa..." : "Xóa"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {createRosterType && (
        <CreateUserClassDialog
          open
          onOpenChange={open => { if (!open) setCreateRosterType(null); }}
          onSuccess={() => {
            const type = createRosterType;
            setCreateRosterType(null);
            void loadRoster(type, true);
          }}
          fixedClass={currentClass}
          userOptions={userOptions.filter(option => !Object.values(rosters).flat().some(member =>
            (member.user?.userId ?? member.userId) === option.data.userId
          ))}
          role={{
            teachers: UserClassRole.TEACHER,
            assistants: UserClassRole.TEACHER_ASSISTANT,
            students: UserClassRole.STUDENT,
          }[createRosterType]}
          fixedRole={{
            teachers: UserClassRole.TEACHER,
            assistants: UserClassRole.TEACHER_ASSISTANT,
            students: UserClassRole.STUDENT,
          }[createRosterType]}
        />
      )}
      <AlertDialog open={confirmStatusChange} onOpenChange={setConfirmStatusChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{cls.status === ClassStatus.OPEN ? "Đóng lớp học?" : "Mở lại lớp học?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {cls.status === ClassStatus.OPEN
                ? "Học sinh và trợ giảng sẽ không thể truy cập lớp học này cho đến khi lớp được mở lại."
                : "Học sinh và trợ giảng sẽ có thể truy cập lớp học này trở lại."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={statusUpdating}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                onClick={event => { event.preventDefault(); void toggleClassStatus(); }}
                disabled={statusUpdating}
                className={cls.status === ClassStatus.OPEN
                  ? "bg-amber-500 text-white hover:bg-amber-600"
                  : "bg-green-600 text-white hover:bg-green-700"}
              >
                {statusUpdating ? "Đang cập nhật..." : cls.status === ClassStatus.OPEN ? "Đóng lớp học" : "Mở lớp học"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
