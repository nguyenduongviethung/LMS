import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { CreateSessionRequest } from "@shared/src/dto/createSession/createSessionRequest";
import { Label } from "../../ui/label"
import { Input } from "../../ui/input"
import { Button } from "../../ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { toast } from "sonner"
import { useSession } from "./SessionContext"
import { useClass } from "../class/ClassContext"
import { toDatetimeLocal } from "../../lib/DateTime"

/* =======================
   1. Hook: form logic
   ======================= */
function useCreateSessionForm(onSuccess: () => void, classId?: string) {
  const { addSession } = useSession();
  const [formData, setFormData] = useState<Omit<CreateSessionRequest, "classId"> & { classId: string | null }>({
    classId: classId ?? null,
    name: '',
    description: '',
    startTime: null,
    duration: null,
    templateSessionId: null
  })

  const handleChange =
    <K extends keyof CreateSessionRequest>(key: K) =>
      (value: CreateSessionRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.classId === null) {
      alert("Chưa chọn lớp học");
      return;
    }
    try {
      await addSession({
        ...formData,
        classId: formData.classId
      });
      toast.success("Thêm buổi học thành công");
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
function CreateSessionForm({
  onSuccess,
  onCancel,
  classId,
  className,
}: {
  onSuccess: () => void,
  onCancel: () => void,
  classId?: string,
  className?: string,
}) {
  const { formData, handleChange, handleSubmit } =
    useCreateSessionForm(onSuccess, classId)
  const { classes } = useClass();

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        {!classId && <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="class">Lớp học *</Label>
          <Select
            name="class"
            value={formData.classId?.toString()}
            onValueChange={(value: string) => handleChange("classId")(value)}
            required
          >
            <SelectTrigger className="w-full" id="class">
              <SelectValue placeholder="Chọn lớp học" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((cls) => (
                <SelectItem key={cls.data.classId} value={cls.data.classId}>
                  {cls.data.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>}
        {classId && (
          <div className="space-y-2 sm:col-span-2">
            <Label>Lớp học</Label>
            <Input value={className ?? ""} readOnly />
          </div>
        )}
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="name">Tên buổi học *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={e => handleChange("name")(e.target.value)}
            required
            autoComplete="off"
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Mô tả</Label>
          <Input
            id="description"
            value={formData.description}
            onChange={e => handleChange("description")(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="startTime">Thời gian bắt đầu</Label>
          <Input
            id="startTime"
            type="datetime-local"
            value={toDatetimeLocal(formData.startTime)}
            onChange={e => handleChange("startTime")(e.target.value ? new Date(e.target.value) : null)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="duration">Thời lượng (phút)</Label>
          <Input
            id="duration"
            type="number"
            min={1}
            value={formData.duration ?? ""}
            onChange={e => handleChange("duration")(e.target.value ? Number(e.target.value) : null)}
          />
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
export function CreateSessionDialog({
  open,
  onOpenChange,
  onSuccess,
  classId,
  className,
}: {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  onSuccess: () => void,
  classId?: string,
  className?: string,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Thêm buổi học mới</DialogTitle>
          <DialogDescription>
            Điền thông tin để thêm buổi học mới.
          </DialogDescription>
        </DialogHeader>

        <CreateSessionForm
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
          classId={classId}
          className={className}
        />
      </DialogContent>
    </Dialog>
  )
}
