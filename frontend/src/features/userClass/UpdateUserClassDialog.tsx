import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { UpdateUserClassDTO, UserClassPublicDTO } from "./types"
import { useUserClass } from "./UserClassContext"
import { UserClassRole } from "@shared/src/enums/userClass.enum"
import { Label } from "../../ui/label"
import { Button } from "../../ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { UserClassRoleBadge } from "./UserClassBadge"
import { toast } from "sonner"
import { Input } from "../../ui/input"
import { toDatetimeLocal } from "../../lib/DateTime"
import { WithData } from "../../lib/entityTypes"

function useUpdateUserClassForm(onSuccess: () => void, userClass: UserClassPublicDTO) {
  const { updateUserClass } = useUserClass();
  const [formData, setFormData] = useState<Omit<UpdateUserClassDTO, "userId" | "classId">>({
    role: userClass.role,
    enrolledAt: userClass.enrolledAt,
  })

  const handleChange =
    <K extends keyof UpdateUserClassDTO>(key: K) =>
      (value: UpdateUserClassDTO[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserClass(userClass.userClassId, formData)

      toast.success("Cập nhật người dùng trong lớp học thành công")
      onSuccess();
    } catch (err) { }
  }

  return {
    formData,
    handleChange,
    handleSubmit,
  }
}

function UpdateUserClassForm({
  userClass,
  onSuccess,
  onCancel
}: {
  userClass: UserClassPublicDTO,
  onSuccess: () => void,
  onCancel: () => void
}) {
  const { formData, handleChange, handleSubmit } = useUpdateUserClassForm(onSuccess, userClass)

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="role">Vai trò</Label>
          <Select
            name="role"
            value={formData.role ?? userClass.role}
            onValueChange={(value: UserClassRole) => handleChange("role")(value)}
          >
            <SelectTrigger className="w-full" id="role">
              <SelectValue placeholder="Chọn trạng thái">
                <UserClassRoleBadge role={formData.role ?? userClass.role} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.values(UserClassRole).map((role) => (
                <SelectItem key={role} value={role}>
                  <UserClassRoleBadge role={role} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="enrolledAt">Ngày tham gia</Label>
          <Input
            id="enrolledAt"
            type="datetime-local"
            value={toDatetimeLocal(formData.enrolledAt ?? null)}
            onChange={e => handleChange("enrolledAt")(new Date(e.target.value))}
            required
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

export function UpdateUserClassDialog({
  open,
  onOpenChange,
  userClass,
  onSuccess,
}: {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  userClass: WithData<UserClassPublicDTO>,
  onSuccess: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Cập nhật người dùng trong lớp học</DialogTitle>
          <DialogDescription>
            Cập nhật thông tin người dùng trong lớp học.
          </DialogDescription>
        </DialogHeader>

        <UpdateUserClassForm
          userClass={userClass.data}
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
