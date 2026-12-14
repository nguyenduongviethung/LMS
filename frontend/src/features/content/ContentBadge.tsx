import { Badge } from "../../ui/badge"
import { ContentType } from "@shared/src/enums/content.enum";

const TYPE_CONFIG: Record<ContentType, { label: string; className: string }> = {
  LECTURE_MATERIAL: { label: "Bài học", className: "border-emerald-200 bg-emerald-100 text-emerald-800" },
  ASSIGNMENT: { label: "Bài tập", className: "border-blue-200 bg-blue-100 text-blue-800" },
  HOMEWORK: { label: "Bài tập về nhà", className: "border-purple-200 bg-purple-100 text-purple-800" },
  QUIZ: { label: "Bài kiểm tra", className: "border-amber-200 bg-amber-100 text-amber-800" },
}

export function ContentTypeBadge({ type, className }: { type: ContentType; className?: string }) {
  const cfg = TYPE_CONFIG[type]
  return <Badge variant="outline" className={`justify-center ${cfg.className} ${className ?? ""}`}>{cfg.label}</Badge>
}