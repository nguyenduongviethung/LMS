import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { useAuth } from "./AuthContext";

export function ChangePasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp.");
      return;
    }
    setSaving(true);
    try {
      await api.patch("/users/me/password", { currentPassword, newPassword });
      toast.success("Đổi mật khẩu thành công. Vui lòng đăng nhập lại.");
      onOpenChange(false);
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      handleApiError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Đổi mật khẩu</DialogTitle>
          <DialogDescription>Nhập mật khẩu hiện tại và mật khẩu mới (ít nhất 8 ký tự).</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <Input
            type="password"
            autoComplete="current-password"
            placeholder="Mật khẩu hiện tại"
            value={currentPassword}
            onChange={event => setCurrentPassword(event.target.value)}
            required
          />
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="Mật khẩu mới"
            minLength={8}
            value={newPassword}
            onChange={event => setNewPassword(event.target.value)}
            required
          />
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="Xác nhận mật khẩu mới"
            minLength={8}
            value={confirmPassword}
            onChange={event => setConfirmPassword(event.target.value)}
            required
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Đang cập nhật..." : "Đổi mật khẩu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
