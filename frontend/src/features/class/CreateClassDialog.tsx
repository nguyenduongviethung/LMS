import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { CreateClassRequest } from "@shared/src/dto/createClass/createClassRequest";
import { Label } from "../../ui/label"
import { Input } from "../../ui/input"
import { Button } from "../../ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { toast } from "sonner"
import { useClass } from "./ClassContext"
import { ClassStatus } from "@shared/src/enums/class.enum"
import { ClassStatusBadge } from "./ClassBadge"

/* =======================
   1. Hook: form logic
   ======================= */
function useCreateClassForm(onSuccess: () => void) {
  const { addClass } = useClass();
  const [formData, setFormData] = useState<CreateClassRequest>({
    name: '',
    description: '',
    defaultTuition: null,
    status: ClassStatus.OPEN
  })

  const handleChange =
    <K extends keyof CreateClassRequest>(key: K) =>
      (value: CreateClassRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addClass(formData)
      toast.success("Thêm lớp học thành công")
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
function CreateClassForm({
  onSuccess,
  onCancel
}: {
  onSuccess: () => void,
  onCancel: () => void
}) {
  const { formData, handleChange, handleSubmit } =
    useCreateClassForm(onSuccess)

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="name">Tên lớp học *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={e => handleChange("name")(e.target.value)}
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Mô tả</Label>
          <Input
            id="description"
            value={formData.description}
            onChange={e => handleChange("description")(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="defaultTuition">Học phí mặc định / buổi (VNĐ)</Label>
          <Input
            id="defaultTuition"
            type="number"
            min="0"
            value={formData.defaultTuition ?? ""}
            onChange={e => handleChange("defaultTuition")(Number.isNaN(parseInt(e.target.value)) ? null : parseInt(e.target.value))}
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Trạng thái *</Label>
          <Select
            name="status"
            value={formData.status}
            onValueChange={(value: ClassStatus) => handleChange("status")(value)}
          >
            <SelectTrigger className="w-full bg-white" id="status">
              <SelectValue placeholder="Chọn trạng thái">
                <ClassStatusBadge status={formData.status} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.values(ClassStatus).map(status => (
                <SelectItem key={status} value={status}>
                  <ClassStatusBadge status={status} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter className="border-t px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy bỏ
        </Button>
        <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Thêm</Button>
      </DialogFooter>
    </form>
  )
}

/* =======================
   3. Dialog: export
   ======================= */
export function CreateClassDialog({
  open,
  onOpenChange,
  onSuccess
}: {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  onSuccess: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Thêm lớp học mới</DialogTitle>
          <DialogDescription>
            Điền thông tin để thêm lớp học mới.
          </DialogDescription>
        </DialogHeader>

        <CreateClassForm
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
