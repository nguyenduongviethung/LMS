import type { ClassResponse } from "../getClass/getClassResponse";
import type { UserClassRole } from "../../enums/userClass.enum";

export interface ClassTeacherSummary {
  userId: string;
  name: string;
}

export interface ClassListItem extends ClassResponse {
  currentUserRoles: UserClassRole[];
  teachers: ClassTeacherSummary[];
  teacherAssistants: ClassTeacherSummary[];
  currentStudentCount: number;
  totalStudentCount: number;
}

export interface ListClassesResponse {
  items: ClassListItem[];
  page: number;
  pageSize: number;
  total: number;
  statusCounts: {
    open: number;
    closed: number;
  };
}

export interface ClassTeacherOption extends ClassTeacherSummary {}
export interface ClassAssistantOption extends ClassTeacherSummary {}
