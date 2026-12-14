import { Badge } from "../../ui/badge"
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";

export const USER_CLASS_ROLE_CONFIG: Record<UserClassRole, { label: string; className: string }> = {
  TEACHER: { label: "Giáo viên", className: "border-transparent bg-blue-100 text-blue-800" },
  TEACHER_ASSISTANT: { label: "Trợ giảng", className: "border-transparent bg-purple-100 text-purple-800" },
  STUDENT: { label: "Học sinh", className: "border-transparent bg-teal-100 text-teal-800" },
}

export function UserClassRoleBadge({ role }: { role: UserClassRole }) {
  const cfg = USER_CLASS_ROLE_CONFIG[role]
  return <Badge className={cfg.className}>{cfg.label}</Badge>
}

const USER_CLASS_STATUS_CONFIG: Record<UserClassStatus, { label: string; className: string }> = {
  ACTIVE: { label: "Hoạt động", className: "border-transparent bg-green-100 text-green-800" },
  SUSPENDED: { label: "Bị cấm", className: "border-transparent bg-red-100 text-red-800" },
};

export function UserClassStatusBadge({ status }: { status: UserClassStatus }) {
  const config = USER_CLASS_STATUS_CONFIG[status];
  return <Badge className={config.className}>{config.label}</Badge>;
}