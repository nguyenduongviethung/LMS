import { Badge } from "../../ui/badge"
import { UserRole, UserStatus } from "@shared/src/enums/user.enum"

export const getUserInitialsColor = (name: string) => {
  const colors = ["bg-indigo-600", "bg-cyan-600", "bg-orange-500", "bg-purple-600", "bg-rose-500", "bg-blue-500"];
  return colors[(name.codePointAt(0) ?? 0) % colors.length];
};

const STATUS_CONFIG: Record<UserStatus, { label: string, className: string }> = {
  ACTIVE: { label: "Hoạt động", className: "border-transparent bg-green-100 text-green-800" },
  SUSPENDED: { label: "Bị chặn", className: "border-transparent bg-red-100 text-red-800" },
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const cfg = STATUS_CONFIG[status]
  const dotClassName = status === UserStatus.ACTIVE ? "bg-green-600" : "bg-red-600";
  return (
    <Badge className={cfg.className}>
      <span aria-hidden="true" className={`size-2 rounded-full ${dotClassName}`} />
      {cfg.label}
    </Badge>
  )
}

const USER_ROLE_CONFIG: Record<UserRole, { label: string; className: string }> = {
  ADMIN: { label: "Quản trị viên", className: "bg-slate-700 text-white" },
  USER: { label: "Người dùng", className: "bg-blue-100 text-blue-800" },
};

export function UserRoleBadge({ role }: { role: UserRole }) {
  const cfg = USER_ROLE_CONFIG[role];
  return <Badge className={cfg.className}>{cfg.label}</Badge>
}
