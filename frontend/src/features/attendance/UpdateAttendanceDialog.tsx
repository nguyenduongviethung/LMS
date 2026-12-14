import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { UpdateAttendanceRequest } from "@shared/src/dto/updateAttendance/updateAttendanceRequest";
import { AttendanceResponse } from "@shared/src/dto/getAttendance/getAttendanceResponse";
import { Label } from "../../ui/label"
import { Textarea } from "../../ui/textarea"
import { Button } from "../../ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { toast } from "sonner"
import { useAttendance } from "./AttendanceContext"
import { AttendanceStatus } from "@shared/src/enums/attendance.enum"
import { AttendanceStatusBadge } from "./AttendanceBadge"

/* =======================
   1. Hook: form logic
   ======================= */
function useUpdateAttendanceForm(attendance: AttendanceResponse, onSuccess: () => void) {
  const { updateAttendance } = useAttendance();
  const [formData, setFormData] = useState<UpdateAttendanceRequest>({
    status: attendance.status,
    note: attendance.note
  })

  const handleChange =
    <K extends keyof UpdateAttendanceRequest>(key: K) =>
      (value: UpdateAttendanceRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateAttendance(attendance.session.sessionId, attendance.userClass.userClassId, formData)
      toast.success("Cập nhật điểm danh thành công")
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
function UpdateAttendanceForm({
  attendance,
  onSuccess,
  onCancel
}: {
  attendance: AttendanceResponse
  onSuccess: () => void,
  onCancel: () => void
}) {
  const { formData, handleChange, handleSubmit } =
    useUpdateAttendanceForm(attendance, onSuccess)

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="status">Trạng thái *</Label>
          <Select
            value={formData.status}
            onValueChange={(value: AttendanceStatus) => handleChange("status")(value)}
          >
            <SelectTrigger id="status" className="w-full">
              <SelectValue placeholder="Chọn trạng thái">
                <AttendanceStatusBadge status={formData.status} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.values(AttendanceStatus).map((status) => (
                <SelectItem key={status} value={status}>
                  <AttendanceStatusBadge status={status} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="note">Ghi chú</Label>
          <Textarea
            id="note"
            value={formData.note}
            onChange={e => handleChange("note")(e.target.value)}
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
export function UpdateAttendanceDialog({
  attendance,
  open,
  onOpenChange,
  onSuccess
}: {
  attendance: AttendanceResponse
  open: boolean,
  onOpenChange: (open: boolean) => void,
  onSuccess: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Cập nhật điểm danh</DialogTitle>
          <DialogDescription>
            Cập nhật trạng thái và ghi chú điểm danh.
          </DialogDescription>
        </DialogHeader>
        <UpdateAttendanceForm
          attendance={attendance}
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
