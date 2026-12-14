import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../ui/alert-dialog";
import { Button } from "../../ui/button";
import { UserStatus } from "@shared/src/enums/user.enum";
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { WithData } from "../../lib/entityTypes";
import { useUser } from "./UserContext";
import { toast } from "sonner";

export function BlockUserDialog({
  user,
  open,
  onOpenChange,
  onSuccess,
}: {
  user: WithData<UserResponse>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { updateStatus } = useUser();
  const suspended = user.data.status === UserStatus.SUSPENDED;

  const handleSubmit = async () => {
    try {
      await updateStatus(
        user.data.userId,
        suspended ? UserStatus.ACTIVE : UserStatus.SUSPENDED,
      );
      toast.success(suspended ? "Đã bỏ chặn người dùng" : "Đã chặn người dùng");
      onSuccess();
    } catch {
      // API errors are surfaced by the shared handler.
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {suspended ? "Xác nhận bỏ chặn người dùng" : "Xác nhận chặn người dùng"}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                {suspended
                  ? "Người dùng sẽ có thể đăng nhập và truy cập hệ thống trở lại."
                  : "Người dùng sẽ không thể đăng nhập hoặc truy cập hệ thống."}
              </p>
              <div className="rounded-lg border bg-gray-50 p-4">
                <div className="font-medium">{user.data.name}</div>
                <div className="text-sm text-muted-foreground">
                  {user.data.email}{user.data.phone ? ` • ${user.data.phone}` : ""}
                </div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              onClick={handleSubmit}
              className={suspended ? "bg-green-600 text-white hover:bg-green-700" : "bg-red-600 text-white hover:bg-red-700"}
            >
              {suspended ? "Bỏ chặn người dùng" : "Chặn người dùng"}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
