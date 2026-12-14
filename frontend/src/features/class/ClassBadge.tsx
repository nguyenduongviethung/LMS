import { Badge } from "../../ui/badge"
import { ClassStatus } from "@shared/src/enums/class.enum";

const STATUS_CONFIG: Record<ClassStatus, { label: string; className: string }> = {
  OPEN: { label: "Đang mở", className: "border-transparent bg-green-100 text-green-800 hover:bg-green-100" },
  CLOSED: { label: "Đã đóng", className: "border-transparent bg-gray-100 text-gray-700 hover:bg-gray-100" },
}

export function ClassStatusBadge({ status }: { status: ClassStatus }) {
  const cfg = STATUS_CONFIG[status]
  const dotClassName = status === ClassStatus.OPEN ? "bg-green-600" : "bg-gray-500"
  return (
    <Badge className={cfg.className}>
      <span aria-hidden="true" className={`size-2 rounded-full ${dotClassName}`} />
      {cfg.label}
    </Badge>
  )
}