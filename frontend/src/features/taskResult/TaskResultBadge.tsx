import { Badge } from "../../ui/badge"
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";

const STATUS_CONFIG: Record<TaskResultStatus, { label: string; className: string }> = {
  COMPLETED: { label: "Hoàn thành", className: "border-transparent bg-green-100 text-green-800" },
  PENDING: { label: "Chưa hoàn thành", className: "border-transparent bg-amber-100 text-amber-800" },
  OVERDUE: { label: "Quá hạn", className: "border-transparent bg-red-100 text-red-800" },
  NOT_TAKEN: { label: "Chưa chấm điểm", className: "border-transparent bg-gray-100 text-gray-700" },
}

export function TaskResultStatusBadge({ status }: { status: TaskResultStatus }) {
  const cfg = STATUS_CONFIG[status]
  return <Badge className={cfg.className}>{cfg.label}</Badge>
}