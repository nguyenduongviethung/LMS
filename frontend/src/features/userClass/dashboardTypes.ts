import type { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import type { ContentType } from "@shared/src/enums/content.enum";
import type { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import type { UserClassRole } from "@shared/src/enums/userClass.enum";

export interface UserClassDashboard {
  role: UserClassRole;
  canManageStudentRecords?: boolean;
  canManageSupport?: boolean;
  attendance?: StudentAttendance[];
  taskResults?: StudentTaskResult[];
  reviews?: StudentReview[];
  activeStudentCount?: number;
  reviewCount?: number;
  teachers?: { userId: string; name: string }[];
  sessions?: StaffSession[];
}

export interface StudentAttendance {
  session: {
    sessionId: string;
    name: string;
    description: string;
    startTime: string | null;
    duration: number | null;
  };
  status: AttendanceStatus;
  note: string;
}

export interface StudentTaskResult {
  status: TaskResultStatus;
  score: number | null;
  reviews: string;
  session: { sessionId: string; name: string; startTime: string | null };
  content: {
    contentId: string;
    name: string;
    type: ContentType;
    requiredScore: number | null;
    order: number;
  };
}

export interface StudentReview {
  reviewId: string;
  content: string;
  createdAt: string;
  reviewer: { userId: string; name: string };
}

export interface StaffSession {
  sessionId: string;
  name: string;
  description: string;
  startTime: string | null;
  duration: number | null;
  attendanceTaken: number;
  attendanceTotal: number;
  gradingComplete: number;
  gradingTotal: number;
  supportStatus: AttendanceStatus;
  contents: { contentId: string; name: string; type: ContentType }[];
}
