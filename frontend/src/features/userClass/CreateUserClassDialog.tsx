import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { CreateUserClassDTO } from "./types"
import { useUserClass } from "./UserClassContext"
import { UserClassRole } from "@shared/src/enums/userClass.enum"
import { Label } from "../../ui/label"
import { Button } from "../../ui/button"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { UserClassRoleBadge } from "./UserClassBadge"
import { toast } from "sonner"
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { ClassResponse } from "@shared/src/dto/getClass/getClassResponse";
import { Input } from "../../ui/input"
import { toDatetimeLocal } from "../../lib/DateTime"
import { WithData } from "../../lib/entityTypes"

function useCreateUserClassForm(onSuccess: () => void, fixedUser?: WithData<UserResponse>, fixedClass?: WithData<ClassResponse>, role?: UserClassRole) {
  const { createUserClass } = useUserClass();
  const [formData, setFormData] = useState<Omit<CreateUserClassDTO, "userId" | "classId"> & { userId: string | null; classId: string | null }>({
    userId: fixedUser?.data.userId ?? null,
    classId: fixedClass?.data.classId ?? null,
    role: role ?? UserClassRole.STUDENT,
    enrolledAt: new Date()
  })

  const handleChange =
    <K extends keyof CreateUserClassDTO>(key: K) =>
      (value: CreateUserClassDTO[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.userId === null) {
      alert("Chưa chọn người dùng");
      return;
    }
    if (formData.classId === null) {
      alert("Chưa chọn lớp học");
      return;
    }
    try {
      await createUserClass({
        ...formData,
        userId: formData.userId,
        classId: formData.classId,
      })

      toast.success("Thêm người dùng vào lớp học thành công")
      onSuccess();
    } catch (err) { }
  }

  return {
    formData,
    handleChange,
    handleSubmit,
  }
}

function CreateUserClassForm({
  fixedUser,
  fixedClass,
  userOptions,
  classOptions,
  role,
  fixedRole,
  onSuccess,
  onCancel
}: {
  fixedUser?: WithData<UserResponse>,
  fixedClass?: WithData<ClassResponse>,
  userOptions?: WithData<UserResponse>[],
  classOptions?: WithData<ClassResponse>[],
  role?: UserClassRole,
  fixedRole?: UserClassRole,
  onSuccess: () => void,
  onCancel: () => void
}) {
  const { formData, handleChange, handleSubmit } = useCreateUserClassForm(onSuccess, fixedUser, fixedClass, role)

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        {userOptions && (
          <div className="space-y-2">
            <Label htmlFor="user">Người dùng</Label>
            <Select
              name="user"
              value={formData.userId?.toString()}
              onValueChange={(value: string) => handleChange("userId")(value)}
            >
              <SelectTrigger className="w-full" id="user">
                <SelectValue placeholder="Chọn người dùng" />
              </SelectTrigger>
              <SelectContent>
                {userOptions.map(user => (
                  <SelectItem key={user.data.userId} value={user.data.userId}>
                    {user.data.name} {user.data.studyPlace ? `(${user.data.studyPlace})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {classOptions && (
          <div className="space-y-2">
            <Label htmlFor="class">Lớp học</Label>
            <Select
              name="class"
              value={formData.classId?.toString()}
              onValueChange={(value: string) => handleChange("classId")(value)}
            >
              <SelectTrigger className="w-full" id="class">
                <SelectValue placeholder="Chọn lớp học" />
              </SelectTrigger>
              <SelectContent>
                {classOptions.map(cls => (
                  <SelectItem key={cls.data.classId} value={cls.data.classId}>
                    {cls.data.name} {cls.data.description ? `(${cls.data.description})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {!fixedRole && <div className="space-y-2">
          <Label htmlFor="role">Vai trò</Label>
          <Select
            name="role"
            value={formData.role}
            onValueChange={(value: UserClassRole) => handleChange("role")(value)}
          >
            <SelectTrigger className="w-full" id="role">
              <SelectValue placeholder="Chọn trạng thái">
                <UserClassRoleBadge role={formData.role} />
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
        </div>}
        <div className="space-y-2">
          <Label htmlFor="enrolledAt">Thời gian vào lớp</Label>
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
        <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">Thêm</Button>
      </DialogFooter>
    </form>
  )
}

export function CreateUserClassDialog({
  open,
  onOpenChange,
  onSuccess,
  fixedUser,
  fixedClass,
  userOptions,
  classOptions,
  role,
  fixedRole
}: {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  onSuccess: () => void,
  fixedUser?: WithData<UserResponse>,
  fixedClass?: WithData<ClassResponse>,
  userOptions?: WithData<UserResponse>[],
  classOptions?: WithData<ClassResponse>[],
  role?: UserClassRole,
  fixedRole?: UserClassRole
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Thêm người dùng mới vào lớp học</DialogTitle>
          <DialogDescription>
            Điền thông tin để thêm người dùng mới vào lớp học.
          </DialogDescription>
        </DialogHeader>

        <CreateUserClassForm
          fixedUser={fixedUser}
          fixedClass={fixedClass}
          userOptions={userOptions}
          classOptions={classOptions}
          role={role}
          fixedRole={fixedRole}
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
