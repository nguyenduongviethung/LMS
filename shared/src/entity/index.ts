import type { AttendanceStatus } from "../enums/attendance.enum";
import type { ClassStatus } from "../enums/class.enum";
import type { ContentFileRole } from "../enums/contentFile.enum";
import type { ContentType } from "../enums/content.enum";
import type { FileType } from "../enums/file.enum";
import type { TaskResultStatus } from "../enums/taskResult.enum";
import type { UserClassRole, UserClassStatus } from "../enums/userClass.enum";
import type { UserRole } from "../enums/user.enum";

type TuitionStatus = "PAID" | "UNPAID" | "PENDING";
type ProgramStatus = "DRAFT" | "ACTIVE" | "DEPRECATED" | "ARCHIVED";
type UserProgramRole = "OWNER" | "EDITOR" | "VIEWER";

export class User {
  userId!: string; name!: string; email!: string; phone!: string; password!: string;
  avatarKey!: string | null; avatarContentType!: string | null;
  birthDate!: Date | null; studyPlace!: string; workPlace!: string; status!: "ACTIVE" | "SUSPENDED";
  refreshToken!: string | null; otp!: string | null; createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null;
  role!: UserRole; userClasses!: UserClass[]; studentReviews!: Review[]; reviewerReviews!: Review[];
  tuitions!: Tuition[]; userPrograms!: UserProgram[];
}

export class Class {
  classId!: string; status!: ClassStatus; name!: string; description!: string; defaultTuition!: number | null;
  createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null; userClasses!: UserClass[]; reviews!: Review[];
  tuitions!: Tuition[]; schedules!: Schedule[]; sessions!: Session[];
}

export class UserClass {
  userClassId!: string; userId!: string; classId!: string; role!: UserClassRole; status!: UserClassStatus;
  enrolledAt!: Date; createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null;
  user!: User; class!: Class;
  attendances!: Attendance[]; taskResults!: TaskResult[]; supportAttendances!: SessionSupport[];
}

export class Review {
  reviewId!: string; studentId!: string; reviewerId!: string; classId!: string; content!: string;
  createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null;
  student!: User; reviewer!: User; class!: Class;
}

export class Tuition {
  userId!: string; classId!: string; status!: TuitionStatus; month!: number; year!: number; amount!: number;
  user!: User; class!: Class;
}

export class Schedule {
  scheduleId!: string; classId!: string; weekday!: number; startTime!: string; duration!: number;
  class!: Class;
}

export class Session {
  sessionId!: string; templateSessionId!: string | null; classId!: string; name!: string; description!: string;
  startTime!: Date | null; duration!: number | null; createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null;
  templateSession!: TemplateSession | null; class!: Class;
  attendances!: Attendance[]; sessionContents!: SessionContent[]; supportAttendances!: SessionSupport[];
}

export class Attendance {
  userClassId!: string; sessionId!: string; status!: AttendanceStatus; note!: string; deletedAt!: Date | null;
  userClass!: UserClass; session!: Session;
}

export class SessionSupport {
  userClassId!: string; sessionId!: string; status!: AttendanceStatus;
  createdAt!: Date; updatedAt!: Date;
  userClass!: UserClass; session!: Session;
}

export class TaskResult {
  userClassId!: string; sessionId!: string; contentId!: string; status!: TaskResultStatus;
  score!: number | null; reviews!: string; deletedAt!: Date | null;
  userClass!: UserClass; sessionContent!: SessionContent;
}

export class Program {
  programId!: string; name!: string; description!: string; status!: ProgramStatus; createdAt!: Date;
  updatedAt!: Date; deletedAt!: Date | null; templateSessions!: TemplateSession[]; userPrograms!: UserProgram[];
}

export class UserProgram {
  userProgramId!: string; userId!: string; programId!: string; role!: UserProgramRole; createdAt!: Date;
  updatedAt!: Date; deletedAt!: Date | null;
  user!: User; program!: Program;
}

export class TemplateSession {
  templateSessionId!: string; name!: string; description!: string; programId!: string; createdAt!: Date;
  updatedAt!: Date; deletedAt!: Date | null; sessions!: Session[]; templateSessionContents!: TemplateSessionContent[];
  program!: Program;
}

export class SessionContent {
  sessionId!: string; contentId!: string; taskResults!: TaskResult[];
  session!: Session; content!: Content;
}

export class TemplateSessionContent {
  templateSessionId!: string; contentId!: string;
  templateSession!: TemplateSession; content!: Content;
}

export class Content {
  contentId!: string; name!: string; description!: string; deadline!: Date | null; requiredScore!: number | null;
  type!: ContentType; createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null;
  sessionContents!: SessionContent[]; templateSessionContents!: TemplateSessionContent[]; contentFiles!: ContentFile[];
}

export class File {
  fileId!: string; filename!: string; filetype!: FileType; filepath!: string; url!: string; filesize!: number | null;
  uploadedAt!: Date; contentFiles?: ContentFile[];
}

export class ContentFile {
  contentId!: string; fileId!: string; role!: ContentFileRole;
  content!: Content; file!: File;
}

export interface UserIdentity {
  userId: string;
  role: UserRole | UserClassRole | null;
  accountRole: UserRole;
  classRoles: UserClassRole[];
  tokenType?: "access" | "refresh";
  name: string;
  email: string;
}

export interface UserRecord {
  userId: string;
  name: string;
  birthDate: Date | null;
  studyPlace: string;
  workPlace: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  classRoles: UserClassRole[];
  status: User["status"];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
