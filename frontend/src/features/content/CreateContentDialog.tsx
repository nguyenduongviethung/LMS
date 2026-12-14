import React, { useState } from "react"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "../../ui/dialog"
import { CreateContentRequest } from "@shared/src/dto/createContent/createContentRequest";
import { useContent } from "./ContentContext"
import { Label } from "../../ui/label"
import { Input } from "../../ui/input"
import { Button } from "../../ui/button"
import { toast } from "sonner"
import { ContentType } from "@shared/src/enums/content.enum"
import { FileUploadManager } from "../file/FileUploadManager"
import { ContentFileRole } from "@shared/src/enums/contentFile.enum"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select"
import { ContentTypeBadge } from "./ContentBadge"
import { toDatetimeLocal } from "../../lib/DateTime"
import { SessionResponse } from "@shared/src/dto/getSession/getSessionResponse";
import { WithData } from "../../lib/entityTypes"
import { useFile } from "../file/FileContext"

/* =======================
   1. Hook: form logic
   ======================= */
function useCreateContentForm(session: SessionResponse, onSuccess: () => void) {
  const { addContent, attachContent } = useContent();
  const { addFile, addLink, openFile } = useFile();
  const [formData, setFormData] = useState<CreateContentRequest>({
    name: '',
    description: '',
    deadline: null,
    requiredScore: null,
    type: ContentType.LECTURE_MATERIAL,
    contentFiles: []
  })

  const handleChange =
    <K extends keyof CreateContentRequest>(key: K) =>
      (value: CreateContentRequest[K]) => {
        setFormData(prev => ({ ...prev, [key]: value }))
      }

  const handleUploadFile = async (file: File, role: ContentFileRole) => {
    const uploaded = await addFile(file);

    setFormData(prev => ({
      ...prev,
      contentFiles: [
        ...(prev.contentFiles ?? []),
        {
          file: uploaded,
          role: role
        }
      ]
    }));
  };

  const handleAddLink = async ({ name, url }: { name: string, url: string }, role: ContentFileRole) => {
    const newLink = await addLink({ name, url });
    setFormData(prev => ({
      ...prev,
      contentFiles: [
        ...(prev.contentFiles ?? []),
        {
          file: newLink,
          role: role
        }
      ]
    }));
  };

  const handleRemoveFile = async (fileId: string) => {
    setFormData(prev => ({
      ...prev,
      contentFiles: prev.contentFiles.filter(contentFile => contentFile.file.fileId !== fileId)
    }));
  };

  const handleOpenFile = openFile;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const contentId = await addContent(formData).then(content => content.contentId);
      await attachContent(session.sessionId, contentId);
      toast.success("Thêm nội dung thành công");
      onSuccess();
    } catch (err) { }
  };

  return {
    formData,
    handleChange,
    handleUploadFile,
    handleAddLink,
    handleRemoveFile,
    handleOpenFile,
    handleSubmit,
  }
}

/* =======================
   2. Form: chỉ render
   ======================= */
function CreateContentForm({
  onSuccess,
  onCancel,
  session
}: {
  onSuccess: () => void,
  onCancel: () => void,
  session: SessionResponse
}) {
  const { formData, handleChange, handleUploadFile, handleAddLink, handleRemoveFile, handleOpenFile, handleSubmit } =
    useCreateContentForm(session, onSuccess)

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-6 sm:grid-cols-2">
          <div className="col-span-2 space-y-2">
            <Label htmlFor="name">Tiêu đề</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={e => handleChange("name")(e.target.value)}
              className="col-span-2"
              autoComplete="off"
            />
          </div>
          <div className="col-span-2 space-y-2">
            <Label htmlFor="content-description">Mô tả nội dung</Label>
            <Input
              id="content-description"
              value={formData.description}
              onChange={e => handleChange("description")(e.target.value)}
              className="col-span-2"
              autoComplete="off"
            />
          </div>
          <div className="col-span-2 space-y-2">
            <Label htmlFor="type">Loại nội dung</Label>
            <Select
              name="type"
              value={formData.type}
              onValueChange={(value: ContentType) => handleChange("type")(value)}
            >
              <SelectTrigger className="w-full" id="type">
                <SelectValue placeholder="Chọn loại nội dung">
                  <ContentTypeBadge type={formData.type} />
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.values(ContentType).map(type => (
                  <SelectItem key={type} value={type}>
                    <ContentTypeBadge type={type} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {formData.type != ContentType.LECTURE_MATERIAL && <div className="col-span-2 space-y-2">
            <Label htmlFor="deadline">Hạn nộp</Label>
            <Input
              id="deadline"
              type="datetime-local"
              value={toDatetimeLocal(formData.deadline)}
              onChange={e => handleChange("deadline")(e.target.value ? new Date(e.target.value) : null)}
              className="col-span-2"
            />
          </div>}
          {formData.type != ContentType.LECTURE_MATERIAL && <div className="col-span-2 space-y-2">
            <Label htmlFor="requiredScore">Điểm yêu cầu</Label>
            <Input
              id="requiredScore"
              value={formData.requiredScore?.toString() ?? ""}
              onChange={e => handleChange("requiredScore")(e.target.value ? Number(e.target.value) ?? null : null)}
              className="col-span-2"
            />
          </div>}
          <div className="col-span-2 space-y-2">
            <FileUploadManager
              label="📚 Bài học"
              files={formData.contentFiles.filter(contentFile => contentFile.role === ContentFileRole.LESSON).map(contentFile => contentFile.file)}
              placeholder="Tên tài liệu bài học"
              onUploadFile={async (file: File) => handleUploadFile(file, ContentFileRole.LESSON)}
              onAddLink={async ({ name, url }) => handleAddLink({ name, url }, ContentFileRole.LESSON)}
              onOpenFile={handleOpenFile}
              onRemoveFile={async (fileId: string) => handleRemoveFile(fileId)}
            />
          </div>
          <div className="col-span-2 space-y-2">
            <FileUploadManager
              label="✅ Bài chữa"
              files={formData.contentFiles.filter(contentFile => contentFile.role === ContentFileRole.CORRECTION).map(contentFile => contentFile.file)}
              placeholder="Tên tài liệu bài chữa"
              onUploadFile={async (file: File) => handleUploadFile(file, ContentFileRole.CORRECTION)}
              onAddLink={async ({ name, url }) => handleAddLink({ name, url }, ContentFileRole.CORRECTION)}
              onOpenFile={handleOpenFile}
              onRemoveFile={async (fileId: string) => handleRemoveFile(fileId)}
            />
          </div>
          <div className="col-span-2 space-y-2">
            <FileUploadManager
              label="🔗 Nộp bài"
              files={formData.contentFiles.filter(contentFile => contentFile.role === ContentFileRole.SUBMISSION).map(contentFile => contentFile.file)}
              placeholder="Tên tài nguyên nộp bài"
              onUploadFile={async (file: File) => handleUploadFile(file, ContentFileRole.SUBMISSION)}
              onAddLink={async ({ name, url }) => handleAddLink({ name, url }, ContentFileRole.SUBMISSION)}
              onOpenFile={handleOpenFile}
              onRemoveFile={async (fileId: string) => handleRemoveFile(fileId)}
            />
          </div>
        </div>
      </div>
      <DialogFooter className="border-t px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy bỏ
        </Button>
        <Button type="submit">Thêm</Button>
      </DialogFooter>
    </form>

  )
}

/* =======================
   3. Dialog: export
   ======================= */
export function CreateContentDialog({
  open,
  onOpenChange,
  onSuccess,
  session,
}: {
  open: boolean,
  onOpenChange: (open: boolean) => void,
  onSuccess: () => void,
  session: WithData<SessionResponse>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 p-0 flex flex-col overflow-hidden sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <DialogTitle>Thêm nội dung mới</DialogTitle>
          <DialogDescription>
            Điền thông tin để thêm nội dung mới vào hệ thống.
          </DialogDescription>
        </DialogHeader>

        <CreateContentForm
          onSuccess={onSuccess}
          onCancel={() => onOpenChange(false)}
          session={session.data}
        />
      </DialogContent>
    </Dialog>
  )
}
