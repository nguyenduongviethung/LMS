import React, { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog";
import { CreateUserRequest } from "@shared/src/dto/createUser/createUserRequest";
import { useUser } from "./UserContext";
import { UserStatus } from "@shared/src/enums/user.enum";
import { Label } from "../../ui/label";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select";
import { UserStatusBadge } from "./UserBadge";
import { toast } from "sonner";
import { toDatetimeLocal } from "../../lib/DateTime";

function RequiredLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <Label htmlFor={htmlFor} className="gap-1">
      {children}<span className="text-red-600" aria-hidden="true">*</span>
    </Label>
  );
}

function useCreateUserForm(onSuccess: () => void) {
  const { addUser } = useUser();
  const [formData, setFormData] = useState<CreateUserRequest>({
    name: "",
    email: "",
    password: "",
    status: UserStatus.ACTIVE,
    phone: "",
    birthDate: null,
    studyPlace: "",
    workPlace: "",
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMismatch, setPasswordMismatch] = useState(false);

  const handleChange =
    <K extends keyof CreateUserRequest>(key: K) =>
      (value: CreateUserRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }));
        if (key === "password") setPasswordMismatch(false);
      };

  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);
    if (formData.password === value) setPasswordMismatch(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== confirmPassword) {
      setPasswordMismatch(true);
      return;
    }
    try {
      await addUser(formData);
      toast.success("Thêm người dùng thành công");
      onSuccess();
    } catch (err) { }
  };

  return {
    formData,
    confirmPassword,
    handleConfirmPasswordChange,
    passwordMismatch,
    handleChange,
    handleSubmit,
  };
}

function CreateUserForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const {
    formData,
    confirmPassword,
    handleConfirmPasswordChange,
    passwordMismatch,
    handleChange,
    handleSubmit,
  } = useCreateUserForm(onSuccess);

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
        <div className="space-y-2">
          <RequiredLabel htmlFor="name">Họ và tên</RequiredLabel>
          <Input
            id="name"
            placeholder="Nhập họ và tên..."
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
            placeholder="example@lms.local"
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
            placeholder="Nhập số điện thoại (09xx xxx xxx)..."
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
          <RequiredLabel htmlFor="password">Mật khẩu</RequiredLabel>
          <Input
            id="password"
            type="password"
            placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)..."
            value={formData.password}
            onChange={e => handleChange("password")(e.target.value)}
            autoComplete="new-password"
            minLength={6}
            required
          />
          <p className="text-xs text-muted-foreground">Tối thiểu 6 ký tự</p>
        </div>
        <div className="space-y-2">
          <RequiredLabel htmlFor="confirmPassword">Nhập lại mật khẩu</RequiredLabel>
          <Input
            id="confirmPassword"
            type="password"
            placeholder="Nhập lại mật khẩu..."
            value={confirmPassword}
            onChange={e => handleConfirmPasswordChange(e.target.value)}
            autoComplete="new-password"
            minLength={6}
            aria-invalid={passwordMismatch}
            required
          />
          {passwordMismatch && (
            <p className="text-xs text-red-600" role="alert">Mật khẩu nhập lại không khớp.</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="studyPlace">Nơi học tập</Label>
          <Input
            id="studyPlace"
            placeholder="Trường, lớp, khoa..."
            value={formData.studyPlace}
            onChange={e => handleChange("studyPlace")(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="workPlace">Nơi làm việc</Label>
          <Input
            id="workPlace"
            placeholder="Cơ quan, bộ môn, công ty..."
            value={formData.workPlace}
            onChange={e => handleChange("workPlace")(e.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2 sm:w-1/2">
          <RequiredLabel htmlFor="status">Trạng thái</RequiredLabel>
          <Select
            name="status"
            value={formData.status}
            onValueChange={(value: UserStatus) => handleChange("status")(value)}
          >
            <SelectTrigger className="w-full bg-white" id="status">
              <SelectValue placeholder="Chọn trạng thái">
                <UserStatusBadge status={formData.status} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.values(UserStatus).map(status => (
                <SelectItem key={status} value={status}>
                  <UserStatusBadge status={status} />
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
        <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-700">
          Thêm người dùng
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreateUserDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Thêm người dùng mới</DialogTitle>
          <DialogDescription>
            Điền thông tin để thêm người dùng mới vào hệ thống.
          </DialogDescription>
        </DialogHeader>
        <CreateUserForm
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
