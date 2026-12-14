import { Badge } from "../../ui/badge"
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; className: string }> = {
  PRESENT: { label: "Có mặt", className: "border-transparent bg-green-100 text-green-800" },
  ABSENT: { label: "Vắng mặt", className: "border-transparent bg-red-100 text-red-800" },
  NOT_TAKEN: { label: "Chưa điểm danh", className: "border-transparent bg-gray-100 text-gray-700" },
}

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  const cfg = STATUS_CONFIG[status]
  return <Badge className={cfg.className}>{cfg.label}</Badge>
}