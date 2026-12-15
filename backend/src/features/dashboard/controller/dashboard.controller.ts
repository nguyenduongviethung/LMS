import { Request, Response } from "express";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserStatus } from "@shared/src/enums/user.enum";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { prisma } from "@/database/client";

const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthLabel = (date: Date) =>
  new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" }).format(date);

const startOfMonth = (date: Date, offset: number) =>
  new Date(date.getFullYear(), date.getMonth() + offset, 1);

const percent = (completed: number, total: number) =>
  total ? Math.round((completed / total) * 100) : 0;

export const dashboardController = {
  async getOverview(_req: Request, res: Response) {
    const now = new Date();
    const weekStart = new Date(now);
    const day = weekStart.getDay();
    const daysFromMonday = day === 0 ? 6 : day - 1;
    weekStart.setDate(weekStart.getDate() - daysFromMonday);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const trendStart = startOfMonth(now, -5);
    const monthlyEnd = startOfMonth(now, 6);

    const [
      openClasses,
      closedClasses,
      activeUsers,
      suspendedUsers,
      roleCounts,
      sessions,
    ] = await Promise.all([
      prisma.class.count({
        where: { deletedAt: null, status: ClassStatus.OPEN },
      }),
      prisma.class.count({
        where: { deletedAt: null, status: ClassStatus.CLOSED },
      }),
      prisma.user.count({
        where: { deletedAt: null, status: UserStatus.ACTIVE },
      }),
      prisma.user.count({
        where: { deletedAt: null, status: UserStatus.SUSPENDED },
      }),
      prisma.userClass.groupBy({
        by: ["role"],
        where: {
          deletedAt: null,
          status: UserClassStatus.ACTIVE,
          user: { deletedAt: null, status: UserStatus.ACTIVE },
        },
        _count: { _all: true },
      }),
      prisma.session.findMany({
        where: {
          deletedAt: null,
          startTime: { gte: trendStart, lt: monthlyEnd },
        },
        select: {
          startTime: true,
          attendances: {
            where: { deletedAt: null },
            select: { status: true },
          },
          sessionContents: {
            where: { deletedAt: null },
            select: {
              taskResults: {
                where: { deletedAt: null, sessionContent: { deletedAt: null } },
                select: { status: true },
              },
            },
          },
        },
      }),
    ]);

    const roleCountMap = new Map(
      roleCounts.map(({ role, _count }) => [role, _count._all]),
    );
    const studentCount = roleCountMap.get(UserClassRole.STUDENT) ?? 0;
    const staffCount =
      (roleCountMap.get(UserClassRole.TEACHER) ?? 0)
      + (roleCountMap.get(UserClassRole.TEACHER_ASSISTANT) ?? 0);

    const sessionsThisWeek = sessions.filter(session =>
      session.startTime !== null
      && session.startTime >= weekStart
      && session.startTime < weekEnd,
    );
    const completedThisWeek = sessionsThisWeek.filter(session =>
      session.startTime !== null && session.startTime < now,
    ).length;
    const upcomingThisWeek = sessionsThisWeek.length - completedThisWeek;

    const allAttendances = sessions.flatMap(session => session.attendances);
    const attendanceRecorded = allAttendances.filter(({ status }) =>
      status === AttendanceStatus.PRESENT || status === AttendanceStatus.ABSENT,
    ).length;
    const attendancePresent = allAttendances.filter(({ status }) =>
      status === AttendanceStatus.PRESENT,
    ).length;
    const allTaskResults = sessions.flatMap(session =>
      session.sessionContents.flatMap(content => content.taskResults),
    );
    const taskCompleted = allTaskResults.filter(({ status }) =>
      status === TaskResultStatus.COMPLETED,
    ).length;
    const taskTotal = allTaskResults.length;
    const attendancePercent = percent(attendancePresent, attendanceRecorded);
    const taskPercent = percent(taskCompleted, taskTotal);
    const overallPercent = Math.round((attendancePercent + taskPercent) / 2);

    const trend = Array.from({ length: 6 }, (_, index) => {
      const date = startOfMonth(now, index - 5);
      const key = monthKey(date);
      const monthSessions = sessions.filter(session =>
        session.startTime !== null && monthKey(session.startTime) === key,
      );
      const monthAttendances = monthSessions.flatMap(session => session.attendances)
        .filter(({ status }) =>
          status === AttendanceStatus.PRESENT || status === AttendanceStatus.ABSENT,
        );
      const monthTasks = monthSessions.flatMap(session =>
        session.sessionContents.flatMap(content => content.taskResults),
      );
      return {
        name: monthLabel(date),
        attendance: percent(
          monthAttendances.filter(({ status }) => status === AttendanceStatus.PRESENT).length,
          monthAttendances.length,
        ),
        completion: percent(
          monthTasks.filter(({ status }) => status === TaskResultStatus.COMPLETED).length,
          monthTasks.length,
        ),
      };
    });

    const monthlySessions = Array.from({ length: 6 }, (_, index) => {
      const date = startOfMonth(now, index);
      const key = monthKey(date);
      const monthSessions = sessions.filter(session =>
        session.startTime !== null && monthKey(session.startTime) === key,
      );
      return {
        name: monthLabel(date),
        completed: monthSessions.filter(session =>
          session.startTime !== null && session.startTime < now,
        ).length,
        upcoming: monthSessions.filter(session =>
          session.startTime !== null && session.startTime >= now,
        ).length,
      };
    });

    return res.json({
      classes: {
        open: openClasses,
        closed: closedClasses,
      },
      members: {
        active: activeUsers,
        suspended: suspendedUsers,
        students: studentCount,
        staff: staffCount,
      },
      sessionsThisWeek: {
        total: sessionsThisWeek.length,
        completed: completedThisWeek,
        upcoming: upcomingThisWeek,
      },
      progress: {
        overall: overallPercent,
        attendance: attendancePercent,
        completion: taskPercent,
        attendancePresent,
        attendanceRecorded,
        taskCompleted,
        taskTotal,
      },
      trend,
      monthlySessions,
    });
  },
};
