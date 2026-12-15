import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckCheck,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Download,
  FileCheck,
  FileText,
  GripVertical,
  Link as LinkIcon,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ContentType } from "@shared/src/enums/content.enum";
import { ContentFileRole } from "@shared/src/enums/contentFile.enum";
import { FileType } from "@shared/src/enums/file.enum";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { ContentResponse } from "@shared/src/dto/getContent/getContentResponse";
import { FileResponse } from "@shared/src/dto/getFile/getFileResponse";
import { SessionResponse } from "@shared/src/dto/getSession/getSessionResponse";
import { SessionTaskResultResponse } from "@shared/src/dto/getSessionTaskResults/getSessionTaskResultsResponse";
import { AttendanceResponse } from "@shared/src/dto/getAttendance/getAttendanceResponse";
import { WithData } from "../../lib/entityTypes";
import { formatDate, formatDateTime } from "../../lib/DateTime";
import { classDetailPath, AccessRole, isAdmin } from "../../lib/role";
import { apiPaths } from "../../lib/apiPaths";
import { api } from "../../lib/axios";
import { handleApiError } from "../../lib/handleApiError";
import { useAuth } from "../auth/AuthContext";
import { useClass } from "../class/ClassContext";
import { useSession } from "./SessionContext";
import { useContent } from "../content/ContentContext";
import { normalizeExternalFileUrl, useFile } from "../file/FileContext";
import { AttendanceProvider, useAttendance } from "../attendance/AttendanceContext";
import { TaskResultProvider, useTaskResult } from "../taskResult/TaskResultContext";
import { AttendanceStatusBadge } from "../attendance/AttendanceBadge";
import { ContentTypeBadge } from "../content/ContentBadge";
import { TaskResultStatusBadge } from "../taskResult/TaskResultBadge";
import { UpdateSessionDialog } from "./UpdateSessionDialog";
import { DeleteSessionDialog } from "./DeleteSessionDialog";
import { CreateContentDialog } from "../content/CreateContentDialog";
import { UpdateContentDialog } from "../content/UpdateContentDialog";
import { DeleteContentDialog } from "../content/DeleteSessionDialog";
import { UpdateAttendanceDialog } from "../attendance/UpdateAttendanceDialog";
import { UpdateTaskResultDialog } from "../taskResult/UpdateAttendanceDialog";
import { SessionChatbot } from "./SessionChatbot";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Input } from "../../ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Tabs, TabsList, TabsTrigger } from "../../ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../ui/alert-dialog";

type AttendanceBulkAction = "PRESENT" | "DELETE";

const CONTENT_TABS: { value: string; label: string; type?: ContentType }[] = [
  { value: "all", label: "Tất cả" },
  { value: ContentType.ASSIGNMENT, label: "Bài tập", type: ContentType.ASSIGNMENT },
  { value: ContentType.QUIZ, label: "Bài kiểm tra", type: ContentType.QUIZ },
  { value: ContentType.HOMEWORK, label: "Bài về nhà", type: ContentType.HOMEWORK },
];

const contentFileGroups = [
  { role: ContentFileRole.LESSON, title: "Bài học", icon: BookOpen },
  { role: ContentFileRole.CORRECTION, title: "Bài chữa", icon: FileCheck },
  { role: ContentFileRole.SUBMISSION, title: "Nộp bài", icon: LinkIcon },
];

const sortContents = (contents: WithData<ContentResponse>[]) => [...contents].sort((a, b) => {
  const leftOrder = a.data.sessionOrder;
  const rightOrder = b.data.sessionOrder;
  if (leftOrder == null) return rightOrder == null ? a.data.name.localeCompare(b.data.name) : 1;
  if (rightOrder == null) return -1;
  return leftOrder - rightOrder;
});

const saveContentOrder = async (
  sessionId: string,
  reorderContents: (sessionId: string, contentIds: string[]) => Promise<void>,
  contents: WithData<ContentResponse>[],
) => reorderContents(sessionId, contents.map(({ data }) => data.contentId));

const ContentFileGroup: React.FC<{
  contentId: string;
  role: ContentFileRole;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  files: FileResponse[];
  canManage: boolean;
  onChange: () => void;
}> = ({ contentId, role, title, icon: Icon, files, canManage, onChange }) => {
  const { addFile, addLink, openFile } = useFile();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [working, setWorking] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<FileResponse | null>(null);

  const attachFile = async (file: FileResponse) => {
    try {
      await api.post(`/contents/${contentId}/files`, { fileId: file.fileId, role });
      setDialogOpen(false);
      setLinkName("");
      setLinkUrl("");
      onChange();
      toast.success(`Đã thêm ${title.toLocaleLowerCase()}`);
    } catch (error) {
      handleApiError(error);
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Tệp tải lên không được lớn hơn 10 MB");
      return;
    }

    setWorking(true);
    let uploaded: FileResponse;
    try {
      uploaded = await addFile(file);
    } catch {
      setWorking(false);
      return;
    }
    await attachFile(uploaded);
    setWorking(false);
  };

  const handleAddLink = async () => {
    setWorking(true);
    let link: FileResponse;
    try {
      link = await addLink({ name: linkName.trim(), url: linkUrl.trim() });
    } catch {
      setWorking(false);
      return;
    }
    await attachFile(link);
    setWorking(false);
  };

  const handleDelete = async () => {
    if (!fileToDelete) return;
    setWorking(true);
    try {
      await api.delete(`/contents/${contentId}/files/${fileToDelete.fileId}`);
      setFileToDelete(null);
      onChange();
      toast.success(`Đã xóa khỏi mục ${title.toLocaleLowerCase()}`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  return (
    <section className="min-w-0 rounded-md border bg-white p-3">
      <header className="mb-2 flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Icon className="size-4 text-slate-600" />{title}
        </h4>
        {canManage && (
          <Button
            type="button"
            size="sm"
            className="h-7 bg-blue-600 px-2.5 text-white hover:bg-blue-700"
            onClick={() => setDialogOpen(true)}
            disabled={working}
          >
            <Plus className="mr-1 size-3.5" />Thêm
          </Button>
        )}
      </header>
      {files.length ? (
        <ul className="space-y-2">
          {files.map(file => (
            <li key={file.fileId} className="flex min-w-0 items-center gap-2 border-t pt-2 first:border-0 first:pt-0">
              <FileText className="size-4 shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1 truncate text-sm" title={file.filename}>{file.filename}</span>
              {file.filetype === FileType.FILE ? (
                <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 px-2" onClick={() => void openFile(file)}>
                  <Download className="mr-1 size-3.5" />Tải về
                </Button>
              ) : (
                <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 px-2" asChild>
                  <a href={normalizeExternalFileUrl(file.url)} target="_blank" rel="noopener noreferrer">
                    <LinkIcon className="mr-1 size-3.5" />Mở link
                  </a>
                </Button>
              )}
              {canManage && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-7 shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700"
                  title={`Xóa ${file.filename}`}
                  onClick={() => setFileToDelete(file)}
                  disabled={working}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t pt-2 text-xs text-muted-foreground">Chưa có nội dung.</p>
      )}

      <Dialog open={dialogOpen} onOpenChange={open => { if (!working) setDialogOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thêm {title.toLocaleLowerCase()}</DialogTitle>
            <DialogDescription>Chọn tệp từ thiết bị hoặc thêm liên kết, ví dụ liên kết Google Drive.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block space-y-1.5 text-sm font-medium">
              Tải tệp lên
              <Input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.jpg,.jpeg,.png,.xlsx,.xls"
                onChange={event => void handleUpload(event)}
                disabled={working}
              />
              <span className="block text-xs font-normal text-muted-foreground">Tối đa 10 MB mỗi tệp.</span>
            </label>
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Hoặc thêm liên kết</p>
              <Input
                value={linkName}
                onChange={event => setLinkName(event.target.value)}
                placeholder="Tên liên kết"
                disabled={working}
              />
              <Input
                type="url"
                value={linkUrl}
                onChange={event => setLinkUrl(event.target.value)}
                placeholder="https://..."
                disabled={working}
              />
              <Button
                type="button"
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => void handleAddLink()}
                disabled={working || !linkName.trim() || !linkUrl.trim()}
              >
                {working ? "Đang thêm..." : "Thêm liên kết"}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={working}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={fileToDelete !== null} onOpenChange={open => { if (!open && !working) setFileToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa tài nguyên này?</AlertDialogTitle>
            <AlertDialogDescription>
              “{fileToDelete?.filename}” sẽ bị gỡ khỏi mục {title.toLocaleLowerCase()}; tệp gốc không bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={working}
                onClick={event => { event.preventDefault(); void handleDelete(); }}
              >
                {working ? "Đang xóa..." : "Xóa"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

const ContentFiles: React.FC<{
  content: ContentResponse;
  canManage: boolean;
  onChange: () => void;
}> = ({ content, canManage, onChange }) => (
  <div className="grid gap-3 border-t pt-3 sm:grid-cols-3">
    {contentFileGroups.map(({ role, title, icon }) => (
      <ContentFileGroup
        key={role}
        contentId={content.contentId}
        role={role}
        title={title}
        icon={icon}
        files={content.contentFiles.filter(item => item.role === role).map(item => item.file)}
        canManage={canManage}
        onChange={onChange}
      />
    ))}
  </div>
);

const SessionContentsCard: React.FC<{
  session: WithData<SessionResponse>;
  contents: WithData<ContentResponse>[];
  onChange: () => void;
}> = ({ session, contents, onChange }) => {
  const { currentUser } = useAuth();
  const { reorderContents } = useContent();
  const { currentClass } = useClass();
  const classRoles = currentClass?.data.classId === session.data.class.classId
    ? currentClass.data.currentUserRoles ?? []
    : [];
  const canManage = isAdmin(currentUser?.role) || classRoles.includes(UserClassRole.TEACHER);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  const [selectedContent, setSelectedContent] = useState<WithData<ContentResponse> | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [draggedContentId, setDraggedContentId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [reordering, setReordering] = useState(false);

  const orderedContents = useMemo(() => sortContents(contents), [contents]);
  const reorderableContents = orderedContents.filter(content => content.data.sessionOrder != null);
  const inheritedContents = orderedContents.filter(content => content.data.sessionOrder == null);
  const expandedContent = orderedContents.find(content => content.data.contentId === selectedContentId);

  const handleSuccess = () => {
    onChange();
    setOpenCreate(false);
    setOpenUpdate(false);
    setOpenDelete(false);
    setSelectedContent(null);
  };

  const persistOrder = async (nextContents: WithData<ContentResponse>[]) => {
    setReordering(true);
    try {
      await saveContentOrder(session.data.sessionId, reorderContents, nextContents);
      toast.success("Đã cập nhật thứ tự nội dung");
      setDropIndex(null);
    } catch (error) {
      handleApiError(error);
    } finally {
      setDraggedContentId(null);
      setReordering(false);
    }
  };

  const moveContent = (fromIndex: number, toIndex: number) => {
    if (reordering || toIndex < 0 || toIndex >= reorderableContents.length || fromIndex === toIndex) return;
    const next = [...reorderableContents];
    const [item] = next.splice(fromIndex, 1);
    if (!item) return;
    next.splice(toIndex, 0, item);
    void persistOrder(next);
  };

  const dropContent = () => {
    if (!draggedContentId || dropIndex === null) {
      setDraggedContentId(null);
      setDropIndex(null);
      return;
    }
    const sourceIndex = reorderableContents.findIndex(item => item.data.contentId === draggedContentId);
    const insertionIndex = sourceIndex < dropIndex ? dropIndex - 1 : dropIndex;
    const targetIndex = Math.max(0, Math.min(reorderableContents.length - 1, insertionIndex));
    moveContent(sourceIndex, targetIndex);
  };

  const setSummaryDragPosition = (event: React.DragEvent, index: number) => {
    event.preventDefault();
    const { top, height } = event.currentTarget.getBoundingClientRect();
    const insertAfter = event.clientY >= top + height / 2;
    setDropIndex(index + (insertAfter ? 1 : 0));
  };

  const renderContent = (content: WithData<ContentResponse>, index: number, reorderIndex: number | null) => {
    const item = content.data;
    const isExpanded = selectedContentId === item.contentId;
    const isDragged = draggedContentId === item.contentId;
    const summaryParts = [
      ...(item.deadline && item.type !== ContentType.LECTURE_MATERIAL
        ? [`Hạn nộp: ${formatDateTime(item.deadline)}`]
        : []),
      ...(item.requiredScore != null && item.type !== ContentType.LECTURE_MATERIAL
        ? [`Điểm yêu cầu: ${item.requiredScore}`]
        : []),
      ...(!isExpanded
        ? contentFileGroups
          .filter(group => item.contentFiles.some(file => file.role === group.role))
          .map(({ title }) => title)
        : []),
    ];

    return (
      <React.Fragment key={item.contentId}>
        {reorderIndex !== null && dropIndex === reorderIndex && draggedContentId && (
          <div aria-label="Vị trí nội dung mới" className="my-1 border-t-2 border-dashed border-blue-500" />
        )}
        <article
          className={`overflow-hidden rounded-md border bg-white ${isExpanded ? "border-blue-300 shadow-sm" : "border-slate-200"} ${isDragged ? "opacity-50" : ""}`}
          onDragOver={reorderIndex === null ? undefined : event => setSummaryDragPosition(event, reorderIndex)}
          onDrop={reorderIndex === null ? undefined : event => { event.preventDefault(); dropContent(); }}
        >
          <div className="flex items-start gap-2 px-2.5 py-2">
            {canManage && reorderIndex !== null && (
              <button
                type="button"
                draggable={!reordering}
                aria-label={`Kéo để đổi thứ tự ${item.name}`}
                title="Kéo để sắp xếp"
                className="mt-1 cursor-grab touch-none rounded p-1 text-slate-500 hover:bg-slate-100 active:cursor-grabbing"
                onDragStart={event => {
                  setDraggedContentId(item.contentId);
                  setDropIndex(reorderIndex);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", item.contentId);
                }}
                onDragEnd={() => {
                  setDraggedContentId(null);
                  setDropIndex(null);
                }}
              >
                <GripVertical className="size-4" />
              </button>
            )}
            <span className="mt-1 w-6 shrink-0 text-right text-sm font-medium text-slate-700">{index + 1}.</span>
            <div className="mt-0.5 w-32 shrink-0">
              <ContentTypeBadge type={item.type} className="h-6 w-full" />
            </div>
            <button
              type="button"
              onClick={() => setSelectedContentId(isExpanded ? null : item.contentId)}
              className="min-w-0 flex-1 text-left"
              aria-expanded={isExpanded}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{item.name}</span>
                <ChevronDown className={`size-4 shrink-0 text-slate-500 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
              </span>
              <span className="mt-0.5 flex min-h-4 flex-wrap items-center gap-x-1 text-xs text-slate-500">
                {summaryParts.map((part, partIndex) => (
                  <React.Fragment key={part}>
                    {partIndex > 0 && <span aria-hidden="true">·</span>}
                    <span className="whitespace-nowrap">{part}</span>
                  </React.Fragment>
                ))}
              </span>
            </button>
            {canManage && reorderIndex !== null && (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  title="Di chuyển lên"
                  disabled={reordering || reorderIndex === 0}
                  onClick={() => moveContent(reorderIndex, reorderIndex - 1)}
                >
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  title="Di chuyển xuống"
                  disabled={reordering || reorderIndex === reorderableContents.length - 1}
                  onClick={() => moveContent(reorderIndex, reorderIndex + 1)}
                >
                  <ArrowDown className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  title="Sửa nội dung"
                  onClick={() => { setSelectedContent(content); setOpenUpdate(true); }}
                >
                  <Pencil className="size-3.5 text-blue-600" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7 text-red-600 hover:text-red-700"
                  title="Xóa nội dung"
                  onClick={() => { setSelectedContent(content); setOpenDelete(true); }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            )}
            {canManage && reorderIndex === null && (
              <div className="flex shrink-0 items-center gap-1">
                <Button type="button" variant="outline" size="icon" className="size-7" title="Sửa nội dung" onClick={() => { setSelectedContent(content); setOpenUpdate(true); }}>
                  <Pencil className="size-3.5 text-blue-600" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="size-7 text-red-600 hover:text-red-700" title="Xóa nội dung" onClick={() => { setSelectedContent(content); setOpenDelete(true); }}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
          {isExpanded && (
            <div className="space-y-3 border-t bg-slate-50 px-3 py-3">
              {item.description && <p className="whitespace-pre-wrap text-sm text-slate-700">{item.description}</p>}
              <ContentFiles content={item} canManage={canManage} onChange={onChange} />
            </div>
          )}
        </article>
      </React.Fragment>
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 py-3">
        <CardTitle className="text-base">Nội dung buổi học ({contents.length})</CardTitle>
        {canManage && (
          <Button size="sm" onClick={() => setOpenCreate(true)} className="bg-blue-600 text-white hover:bg-blue-700">
            <Plus className="mr-2 size-4" />Thêm nội dung
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2 px-4 pb-4">
        {contents.length ? (
          <>
            {reorderableContents.map((content, index) => renderContent(content, index, index))}
            {dropIndex === reorderableContents.length && draggedContentId && (
              <div aria-label="Vị trí nội dung mới" className="my-1 border-t-2 border-dashed border-blue-500" />
            )}
            {inheritedContents.map((content, index) => renderContent(content, reorderableContents.length + index, null))}
          </>
        ) : (
          <div className="py-5 text-center text-sm text-muted-foreground">Buổi học chưa có nội dung nào.</div>
        )}
      </CardContent>
      <CreateContentDialog open={openCreate} onOpenChange={setOpenCreate} onSuccess={handleSuccess} session={session} />
      {selectedContent && (
        <UpdateContentDialog open={openUpdate} onOpenChange={setOpenUpdate} onSuccess={handleSuccess} content={selectedContent} />
      )}
      {selectedContent && (
        <DeleteContentDialog open={openDelete} onOpenChange={setOpenDelete} onSuccess={handleSuccess} content={selectedContent} session={session} />
      )}
    </Card>
  );
};

const SessionAttendancesCard: React.FC<{
  session: WithData<SessionResponse>;
  activeStudentCount: number | null;
}> = ({ session, activeStudentCount }) => {
  const { currentUser } = useAuth();
  const { currentClass } = useClass();
  const classRoles = currentClass?.data.classId === session.data.class.classId
    ? currentClass.data.currentUserRoles ?? []
    : [];
  const canManage = isAdmin(currentUser?.role)
    || classRoles.includes(UserClassRole.TEACHER)
    || classRoles.includes(UserClassRole.TEACHER_ASSISTANT);
  const { attendances, fetchSessionAttendance, ensureAttendance } = useAttendance();
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);
  const [selectedAttendance, setSelectedAttendance] = useState<AttendanceResponse | null>(null);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [bulkAction, setBulkAction] = useState<AttendanceBulkAction | null>(null);
  const [attendanceToDelete, setAttendanceToDelete] = useState<AttendanceResponse | null>(null);
  const [working, setWorking] = useState(false);

  const reload = async () => {
    try {
      await fetchSessionAttendance(session.data.sessionId);
      setAttendanceLoaded(true);
    } catch {
      setAttendanceLoaded(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [session.data.sessionId]);

  const handleEnsure = async () => {
    setWorking(true);
    try {
      await ensureAttendance(session.data.sessionId);
      await reload();
      toast.success("Khởi tạo điểm danh thành công");
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  const handleBulkAction = async () => {
    if (!bulkAction) return;
    setWorking(true);
    try {
      await api.patch(`/sessions/${session.data.sessionId}/attendance/bulk`, { action: bulkAction });
      await reload();
      toast.success(bulkAction === "PRESENT" ? "Đã điểm danh tất cả học sinh có mặt" : "Đã xóa toàn bộ điểm danh");
      setBulkAction(null);
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  const handleDeleteAttendance = async () => {
    if (!attendanceToDelete) return;
    setWorking(true);
    try {
      await api.delete(`/sessions/${session.data.sessionId}/attendance/${attendanceToDelete.userClass.userClassId}`);
      await reload();
      toast.success("Đã xóa điểm danh");
      setAttendanceToDelete(null);
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="space-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Điểm danh</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {canManage && activeStudentCount !== null && activeStudentCount > attendances.length && (
              <Button size="sm" variant="outline" onClick={() => void handleEnsure()} disabled={working}>
                <ClipboardCheck className="mr-1.5 size-4" />Khởi tạo điểm danh
              </Button>
            )}
            {canManage && attendances.length > 0 && (
              <>
                <Button size="sm" variant="outline" onClick={() => setBulkAction("PRESENT")} disabled={working}>
                  <CheckCheck className="mr-1.5 size-4 text-green-700" />Tất cả có mặt
                </Button>
                <Button size="sm" variant="outline" className="text-red-700 hover:text-red-800" onClick={() => setBulkAction("DELETE")} disabled={working}>
                  <Trash2 className="mr-1.5 size-4" />Xóa điểm danh
                </Button>
              </>
            )}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {activeStudentCount === null ? "Đang tải sĩ số..." : `${activeStudentCount} học sinh đang hoạt động · ${attendances.length} bản ghi điểm danh`}
        </p>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="pl-4">Học sinh</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Ghi chú</TableHead>
                {canManage && <TableHead className="pr-4 text-right">Hành động</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendances.map(attendance => (
                <TableRow key={`${attendance.userClass.userClassId}-${session.data.sessionId}`}>
                  <TableCell className="pl-4">
                    <Link to={`/users/${attendance.userClass.user.userId}`} className="font-medium text-blue-700 hover:underline">
                      {attendance.userClass.user.name}
                    </Link>
                  </TableCell>
                  <TableCell><AttendanceStatusBadge status={attendance.status} /></TableCell>
                  <TableCell className="max-w-40 truncate">{attendance.note || "—"}</TableCell>
                  {canManage && <TableCell className="pr-4 text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="outline" size="icon" className="size-8" title="Sửa điểm danh" onClick={() => { setSelectedAttendance(attendance); setOpenUpdate(true); }}>
                        <Pencil className="size-4 text-blue-600" />
                      </Button>
                      <Button variant="outline" size="icon" className="size-8 text-red-600 hover:text-red-700" title="Xóa điểm danh" onClick={() => setAttendanceToDelete(attendance)} disabled={working}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>}
                </TableRow>
              ))}
              {attendanceLoaded && attendances.length === 0 && (
                <TableRow><TableCell colSpan={canManage ? 4 : 3} className="py-8 text-center text-sm text-muted-foreground">Chưa có dữ liệu điểm danh.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {selectedAttendance && (
        <UpdateAttendanceDialog
          open={openUpdate}
          onOpenChange={open => { setOpenUpdate(open); if (!open) setSelectedAttendance(null); }}
          attendance={selectedAttendance}
          onSuccess={() => { void reload(); setOpenUpdate(false); setSelectedAttendance(null); }}
        />
      )}
      <AlertDialog open={bulkAction !== null} onOpenChange={open => { if (!open && !working) setBulkAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bulkAction === "PRESENT" ? "Điểm danh tất cả có mặt?" : "Xóa toàn bộ điểm danh?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {bulkAction === "PRESENT"
                ? "Tất cả học sinh đang hoạt động sẽ được đánh dấu có mặt. Các trạng thái điểm danh hiện tại sẽ bị ghi đè."
                : "Toàn bộ bản ghi điểm danh của buổi học này sẽ bị xóa. Bạn có thể khởi tạo lại sau."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                disabled={working}
                onClick={event => { event.preventDefault(); void handleBulkAction(); }}
                className={bulkAction === "DELETE" ? "bg-red-600 text-white hover:bg-red-700" : "bg-green-600 text-white hover:bg-green-700"}
              >
                {working ? "Đang xử lý..." : bulkAction === "PRESENT" ? "Điểm danh tất cả có mặt" : "Xóa toàn bộ"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={attendanceToDelete !== null} onOpenChange={open => { if (!open && !working) setAttendanceToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa bản ghi điểm danh?</AlertDialogTitle>
            <AlertDialogDescription>
              Điểm danh của {attendanceToDelete?.userClass.user.name} tại buổi học này sẽ bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={working}
                onClick={event => { event.preventDefault(); void handleDeleteAttendance(); }}
              >
                {working ? "Đang xóa..." : "Xóa"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

const SessionTaskResultTable: React.FC<{
  session: WithData<SessionResponse>;
  content: WithData<ContentResponse>;
  canManage: boolean;
}> = ({ session, content, canManage }) => {
  const { taskResults, fetchSessionContentTaskResult } = useTaskResult();
  const [loading, setLoading] = useState(true);
  const [selectedTaskResult, setSelectedTaskResult] = useState<SessionTaskResultResponse | null>(null);
  const [openUpdate, setOpenUpdate] = useState(false);
  const [taskResultToDelete, setTaskResultToDelete] = useState<SessionTaskResultResponse | null>(null);
  const [working, setWorking] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      await fetchSessionContentTaskResult(session.data.sessionId, content.data.contentId);
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [session.data.sessionId, content.data.contentId]);

  const handleDeleteTaskResult = async () => {
    if (!taskResultToDelete) return;
    setWorking(true);
    try {
      await api.delete(`/sessions/${session.data.sessionId}/contents/${content.data.contentId}/task-results/${taskResultToDelete.userClass.userClassId}`);
      await reload();
      toast.success("Đã xóa kết quả");
      setTaskResultToDelete(null);
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-md border">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <ContentTypeBadge type={content.data.type} />
          <h3 className="truncate text-sm font-semibold">{content.data.name}</h3>
        </div>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-3">Học sinh</TableHead>
              <TableHead>Điểm</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Nhận xét</TableHead>
              {canManage && <TableHead className="pr-3 text-right">Hành động</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {taskResults.map(taskResult => (
              <TableRow key={taskResult.userClass.userClassId}>
                <TableCell className="pl-3">
                  <Link to={`/users/${taskResult.userClass.user.userId}`} className="font-medium text-blue-700 hover:underline">
                    {taskResult.userClass.user.name}
                  </Link>
                </TableCell>
                <TableCell>{taskResult.score ?? "—"}</TableCell>
                <TableCell><TaskResultStatusBadge status={taskResult.status} /></TableCell>
                <TableCell className="max-w-48 truncate">{taskResult.reviews || "—"}</TableCell>
                {canManage && <TableCell className="pr-3 text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="outline" size="icon" className="size-8" title="Chấm điểm / nhận xét" onClick={() => { setSelectedTaskResult(taskResult); setOpenUpdate(true); }}>
                      <Pencil className="size-4 text-blue-600" />
                    </Button>
                    <Button variant="outline" size="icon" className="size-8 text-red-600 hover:text-red-700" title="Xóa kết quả" onClick={() => setTaskResultToDelete(taskResult)} disabled={working}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </TableCell>}
              </TableRow>
            ))}
            {!loading && taskResults.length === 0 && (
              <TableRow><TableCell colSpan={canManage ? 5 : 4} className="py-6 text-center text-sm text-muted-foreground">Chưa có kết quả bài tập.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {selectedTaskResult && (
        <UpdateTaskResultDialog
          open={openUpdate}
          onOpenChange={open => { setOpenUpdate(open); if (!open) setSelectedTaskResult(null); }}
          onSuccess={() => { void reload(); setOpenUpdate(false); setSelectedTaskResult(null); }}
          taskResult={selectedTaskResult}
          requiredScore={content.data.requiredScore}
          contentType={content.data.type}
          contentName={content.data.name}
        />
      )}
      <AlertDialog open={taskResultToDelete !== null} onOpenChange={open => { if (!open && !working) setTaskResultToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa kết quả bài tập?</AlertDialogTitle>
            <AlertDialogDescription>
              Kết quả của {taskResultToDelete?.userClass.user.name} trong nội dung này sẽ bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={working}
                onClick={event => { event.preventDefault(); void handleDeleteTaskResult(); }}
              >
                {working ? "Đang xóa..." : "Xóa"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

const SessionTaskResultCardInner: React.FC<{
  session: WithData<SessionResponse>;
  contents: WithData<ContentResponse>[];
  canManage: boolean;
  activeStudentCount: number | null;
}> = ({ session, contents, canManage, activeStudentCount }) => {
  const [selectedType, setSelectedType] = useState("all");
  const [selectedContentId, setSelectedContentId] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const { taskResults, fetchSessionContentTaskResult, ensureTaskResult } = useTaskResult();
  const taskContents = contents.filter(({ data }) => data.type !== ContentType.LECTURE_MATERIAL);
  const filteredContents = taskContents.filter(({ data }) => selectedType === "all" || data.type === selectedType);
  const selectedContent = filteredContents.find(({ data }) => data.contentId === selectedContentId)
    ?? filteredContents[0];

  useEffect(() => {
    if (!filteredContents.some(({ data }) => data.contentId === selectedContentId)) {
      setSelectedContentId(filteredContents[0]?.data.contentId ?? "");
    }
  }, [selectedType, selectedContentId, filteredContents]);

  const changeType = (type: string) => {
    setSelectedType(type);
    const nextContents = taskContents.filter(({ data }) => type === "all" || data.type === type);
    setSelectedContentId(nextContents[0]?.data.contentId ?? "");
  };

  const handleEnsure = async () => {
    if (!selectedContent) return;
    setWorking(true);
    try {
      await ensureTaskResult(session.data.sessionId, selectedContent.data.contentId);
      await fetchSessionContentTaskResult(session.data.sessionId, selectedContent.data.contentId);
      toast.success("Khởi tạo kết quả thành công");
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  const handleDeleteResults = async () => {
    if (!selectedContent) return;
    setWorking(true);
    try {
      await api.delete(`/sessions/${session.data.sessionId}/contents/${selectedContent.data.contentId}/task-results`);
      await fetchSessionContentTaskResult(session.data.sessionId, selectedContent.data.contentId);
      toast.success("Đã xóa kết quả");
      setDeleteOpen(false);
    } catch (error) {
      handleApiError(error);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="space-y-3 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Kết quả bài tập &amp; kiểm tra</CardTitle>
          {canManage && selectedContent && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {taskResults.length < (activeStudentCount ?? 0) && (
                <Button size="sm" variant="outline" disabled={working} onClick={() => void handleEnsure()}>
                  <ClipboardCheck className="mr-1.5 size-4" />Khởi tạo kết quả
                </Button>
              )}
              {taskResults.length > 0 && (
                <Button size="sm" variant="outline" className="text-red-700 hover:text-red-800" disabled={working} onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="mr-1.5 size-4" />Xóa kết quả
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs value={selectedType} onValueChange={changeType}>
            <TabsList className="h-8 gap-1 rounded-lg bg-slate-100 p-1">
              {CONTENT_TABS.map(tab => (
                <TabsTrigger key={tab.value} value={tab.value} className="h-6 rounded-md px-2 text-xs data-[state=active]:bg-white data-[state=active]:text-blue-700">
                  {tab.label} ({tab.value === "all"
                    ? taskContents.length
                    : taskContents.filter(item => item.data.type === tab.type).length})
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Nội dung:</span>
            <Select value={selectedContentId} onValueChange={setSelectedContentId}>
              <SelectTrigger className="h-8 max-w-48 border-slate-300 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filteredContents.map(({ data }) => (
                  <SelectItem key={data.contentId} value={data.contentId}>{data.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 px-3 pb-3">
        {selectedContent ? (
          <SessionTaskResultTable
            key={selectedContent.data.contentId}
            session={session}
            content={selectedContent}
            canManage={canManage}
          />
        ) : (
          <div className="py-8 text-center text-sm text-muted-foreground">Không có nội dung thuộc nhóm này.</div>
        )}
      </CardContent>
      <AlertDialog open={deleteOpen} onOpenChange={open => { if (!working) setDeleteOpen(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa toàn bộ kết quả nội dung?</AlertDialogTitle>
            <AlertDialogDescription>
              Tất cả kết quả của “{selectedContent?.data.name}” sẽ bị xóa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Hủy</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button type="button" className="bg-red-600 text-white hover:bg-red-700" disabled={working} onClick={event => { event.preventDefault(); void handleDeleteResults(); }}>
                {working ? "Đang xóa..." : "Xóa kết quả"}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

const SessionTaskResultCard: React.FC<{
  session: WithData<SessionResponse>;
  contents: WithData<ContentResponse>[];
  canManage: boolean;
  activeStudentCount: number | null;
}> = props => (
  <TaskResultProvider>
    <SessionTaskResultCardInner {...props} />
  </TaskResultProvider>
);

export const SessionDetailPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { currentClass, fetchClass } = useClass();
  const { sessionId } = useParams();
  if (!sessionId) throw new Error("Missing sessionId");
  const { currentSession, fetchSession } = useSession();
  const session = currentSession?.data.sessionId === sessionId ? currentSession : null;
  const { contents, fetchContents } = useContent();
  const [activeStudentCount, setActiveStudentCount] = useState<number | null>(null);
  const [openEdit, setOpenEdit] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);

  useEffect(() => {
    void fetchSession(sessionId).catch(handleApiError);
  }, [sessionId]);

  useEffect(() => {
    const classId = session?.data.class.classId;
    if (!classId) return;
    void fetchClass(classId).catch(handleApiError);
    let active = true;
    setActiveStudentCount(null);
    void api.get<unknown[]>(apiPaths.classRoster.students(classId))
      .then(({ data }) => { if (active) setActiveStudentCount(data.length); })
      .catch(error => {
        if (active) handleApiError(error);
      });
    return () => { active = false; };
  }, [session?.data.class.classId]);

  useEffect(() => {
    void fetchContents(sessionId).catch(handleApiError);
  }, [sessionId]);

  if (!session) return <p className="text-sm text-muted-foreground">Đang tải thông tin buổi học...</p>;

  const classRoles = currentClass?.data.classId === session.data.class.classId
    ? currentClass.data.currentUserRoles ?? []
    : [];
  const canManage = isAdmin(currentUser?.role) || classRoles.includes(UserClassRole.TEACHER);
  const canManageLearning = canManage
    || classRoles.includes(UserClassRole.TEACHER_ASSISTANT);
  const resourceRole = isAdmin(currentUser?.role)
    ? AccessRole.ADMIN
    : classRoles.includes(UserClassRole.TEACHER)
      ? AccessRole.TEACHER
      : classRoles.includes(UserClassRole.TEACHER_ASSISTANT)
        ? AccessRole.TEACHER_ASSISTANT
        : AccessRole.STUDENT;

  const handleSuccess = () => {
    void fetchSession(sessionId);
    setOpenEdit(false);
    setOpenDelete(false);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" asChild>
          <Link to={classDetailPath(resourceRole, session.data.class.classId)}>
            <ArrowLeft className="mr-1.5 size-4" />Quay lại lớp
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{session.data.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><FileText className="size-3.5" />{session.data.class.name}</span>
            <span className="flex items-center gap-1"><Calendar className="size-3.5" />{session.data.startTime ? formatDate(session.data.startTime) : "Chưa xếp lịch"}</span>
            <span className="flex items-center gap-1"><Clock className="size-3.5" />{session.data.duration ? `${session.data.duration} phút` : "Chưa xác định"}</span>
          </div>
        </div>
        {canManage && (
          <>
            <Button variant="outline" size="sm" onClick={() => setOpenEdit(true)}>
              <Pencil className="mr-1.5 size-4 text-blue-600" />Sửa
            </Button>
            <Button variant="outline" size="sm" className="text-red-700 hover:text-red-800" onClick={() => setOpenDelete(true)}>
              <Trash2 className="mr-1.5 size-4" />Xóa
            </Button>
          </>
        )}
      </header>

      <Card>
        <CardHeader className="px-4 py-3">
          <CardTitle className="text-base">Thông tin buổi học</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 px-4 pb-3 pt-0">
          <p className="text-sm font-medium text-slate-800">Mô tả:</p>
          <p className="whitespace-pre-wrap text-sm text-slate-600">{session.data.description || "—"}</p>
        </CardContent>
      </Card>

      <SessionContentsCard
        session={session}
        contents={contents}
        onChange={() => { void fetchContents(sessionId); }}
      />

      <SessionChatbot
        sessionId={sessionId}
        canAskAboutTasks={canManageLearning}
      />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <AttendanceProvider>
          <SessionAttendancesCard session={session} activeStudentCount={activeStudentCount} />
        </AttendanceProvider>
        <SessionTaskResultCard
          session={session}
          contents={contents}
          canManage={canManageLearning}
          activeStudentCount={activeStudentCount}
        />
      </div>

      {canManage && (
        <>
          <UpdateSessionDialog open={openEdit} onOpenChange={setOpenEdit} session={session} onSuccess={handleSuccess} />
          <DeleteSessionDialog open={openDelete} onOpenChange={setOpenDelete} session={session} onSuccess={handleSuccess} />
        </>
      )}
    </div>
  );
};
