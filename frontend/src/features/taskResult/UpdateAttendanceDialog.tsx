import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { UpdateTaskResultRequest } from "@shared/src/dto/updateTaskResult/updateTaskResultRequest";
import { SessionTaskResultResponse } from "@shared/src/dto/getSessionTaskResults/getSessionTaskResultsResponse";
import { Label } from "../../ui/label"
import { Input } from "../../ui/input"
import { Textarea } from "../../ui/textarea"
import { Button } from "../../ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { toast } from "sonner"
import { useTaskResult } from "./TaskResultContext"
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum"
import { TaskResultStatusBadge } from "./TaskResultBadge"
import { ContentType } from "@shared/src/enums/content.enum"

const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  [ContentType.ASSIGNMENT]: "bài tập",
  [ContentType.HOMEWORK]: "bài về nhà",
  [ContentType.QUIZ]: "bài kiểm tra",
  [ContentType.LECTURE_MATERIAL]: "bài học",
};

/* =======================
   1. Hook: form logic
   ======================= */
function useUpdateTaskResultForm(taskResult: SessionTaskResultResponse, requiredScore: number | null, onSuccess: () => void) {
  const { updateTaskResult } = useTaskResult();
  const [formData, setFormData] = useState<UpdateTaskResultRequest>({
    score: taskResult.score,
    status: taskResult.status,
    reviews: taskResult.reviews
  })

  const handleChange =
    <K extends keyof UpdateTaskResultRequest>(key: K) =>
      (value: UpdateTaskResultRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateTaskResult(taskResult.sessionId, taskResult.contentId, taskResult.userClass.user.userId, formData)

      toast.success("Cập nhật kết quả thành công");
      onSuccess();
    } catch (err) { }
  }

  return {
    formData,
    handleChange,
    handleSubmit,
  }
}

/* =======================
   2. Form: chỉ render
   ======================= */
function UpdateTaskResultForm({
  taskResult,
  requiredScore,
  onSuccess,
  onCancel
}: {
  taskResult: SessionTaskResultResponse
  requiredScore: number | null
  onSuccess: () => void,
  onCancel: () => void
}) {
  const { formData, handleChange, handleSubmit } =
    useUpdateTaskResultForm(taskResult, requiredScore, onSuccess)

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="score">Điểm</Label>
          <Input
            id="score"
            type="number"
            value={formData.score?.toString()}
            onChange={e => {
              if (requiredScore && Number(e.target.value)) {
                if (Number(e.target.value) >= requiredScore) handleChange("status")(TaskResultStatus.COMPLETED);
                else handleChange("status")(TaskResultStatus.PENDING);
              }
              handleChange("score")(Number(e.target.value) ?? null)
            }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Trạng thái *</Label>
          <Select
            value={formData.status}
            onValueChange={(value: TaskResultStatus) => handleChange("status")(value)}
          >
            <SelectTrigger id="status" className="w-full">
              <SelectValue placeholder="Chọn trạng thái">
                <TaskResultStatusBadge status={formData.status} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.values(TaskResultStatus).map((status) => (
                <SelectItem key={status} value={status}>
                  <TaskResultStatusBadge status={status} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="reviews">Nhận xét</Label>
          <Textarea
            id="reviews"
            value={formData.reviews}
            onChange={e => handleChange("reviews")(e.target.value)}
            rows={3}
          />
        </div>
      </div>
      <DialogFooter className="border-t px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy bỏ
        </Button>
        <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Lưu</Button>
      </DialogFooter>
    </form>
  )
}

/* =======================
   3. Dialog: export
   ======================= */
export function UpdateTaskResultDialog({
  taskResult,
  requiredScore,
  contentType,
  contentName,
  open,
  onOpenChange,
  onSuccess
}: {
  taskResult: SessionTaskResultResponse
  requiredScore: number | null
  contentType: ContentType
  contentName: string
  open: boolean,
  onOpenChange: (open: boolean) => void,
  onSuccess: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Cập nhật kết quả {CONTENT_TYPE_LABEL[contentType]}</DialogTitle>
          <DialogDescription>
            Cập nhật điểm số, trạng thái và nhận xét cho “{contentName}”.
          </DialogDescription>
        </DialogHeader>
        <UpdateTaskResultForm
          taskResult={taskResult}
          requiredScore={requiredScore}
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
