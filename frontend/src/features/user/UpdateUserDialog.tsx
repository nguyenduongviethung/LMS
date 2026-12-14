import React, { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog";
import { UpdateUserRequest } from "@shared/src/dto/updateUser/updateUserRequest";
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { WithData } from "../../lib/entityTypes";
import { useUser } from "./UserContext";
import { Label } from "../../ui/label";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import { toast } from "sonner";
import { toDatetimeLocal } from "../../lib/DateTime";
import { UserRole } from "@shared/src/enums/user.enum";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { useAuth } from "../auth/AuthContext";

function RequiredLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <Label htmlFor={htmlFor} className="gap-1">
      {children}<span className="text-red-600" aria-hidden="true">*</span>
    </Label>
  );
}

function useUpdateUserForm(user: UserResponse, onSuccess: () => void, allowRoleEdit: boolean) {
  const { updateUser } = useUser();
  const [formData, setFormData] = useState<UpdateUserRequest>({
    name: user.name,
    email: user.email ?? "",
    phone: user.phone ?? "",
    birthDate: user.birthDate,
    studyPlace: user.studyPlace,
    workPlace: user.workPlace,
    role: user.role,
  });

  const handleChange =
    <K extends keyof UpdateUserRequest>(key: K) =>
      (value: UpdateUserRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }));
      };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { role, ...userData } = formData;
      await updateUser(user.userId, allowRoleEdit ? { ...userData, role } : userData);
      toast.success("Cập nhật người dùng thành công");
      onSuccess();
    } catch (err) { }
  };

  return {
    formData,
    handleChange,
    handleSubmit,
  };
}

function UpdateUserForm({
  user,
  allowRoleEdit,
  onSuccess,
  onCancel,
}: {
  user: UserResponse;
  allowRoleEdit: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { formData, handleChange, handleSubmit } =
    useUpdateUserForm(user, onSuccess, allowRoleEdit);

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        <div className="space-y-2">
          <RequiredLabel htmlFor="name">Họ và tên</RequiredLabel>
          <Input
            id="name"
            value={formData.name}
            onChange={e => handleChange("name")(e.target.value)}
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-2">
          <RequiredLabel htmlFor="email">Email</RequiredLabel>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={e => handleChange("email")(e.target.value)}
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-2">
          <RequiredLabel htmlFor="phone">Số điện thoại</RequiredLabel>
          <Input
            id="phone"
            value={formData.phone}
            onChange={e => handleChange("phone")(e.target.value)}
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="birthDate">Ngày sinh</Label>
          <Input
            id="birthDate"
            type="date"
            value={toDatetimeLocal(formData.birthDate)}
            onChange={e => handleChange("birthDate")(e.target.value ? new Date(e.target.value) : null)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="studyPlace">Nơi học tập</Label>
          <Input
            id="studyPlace"
            value={formData.studyPlace}
            onChange={e => handleChange("studyPlace")(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="workPlace">Nơi làm việc</Label>
          <Input
            id="workPlace"
            value={formData.workPlace}
            onChange={e => handleChange("workPlace")(e.target.value)}
          />
        </div>
        {allowRoleEdit && (
          <div className="space-y-2 sm:col-span-2 sm:w-1/2">
            <Label htmlFor="role">Quyền tài khoản</Label>
            <Select value={formData.role ?? UserRole.USER} onValueChange={(value: UserRole) => handleChange("role")(value)}>
              <SelectTrigger id="role"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={UserRole.USER}>Người dùng</SelectItem>
                <SelectItem value={UserRole.ADMIN}>Quản trị viên</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <DialogFooter className="border-t px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy bỏ
        </Button>
        <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">
          Lưu
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UpdateUserDialog({
  open,
  onOpenChange,
  onSuccess,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  user: WithData<UserResponse>;
}) {
  const { currentUser } = useAuth();
  const allowRoleEdit = currentUser?.role === "ADMIN" && user.data.role !== UserRole.ADMIN;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Cập nhật thông tin người dùng</DialogTitle>
          <DialogDescription>
            Cập nhật thông tin người dùng {user.data.name}.
          </DialogDescription>
        </DialogHeader>
        <UpdateUserForm
          user={user.data}
          allowRoleEdit={allowRoleEdit}
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
