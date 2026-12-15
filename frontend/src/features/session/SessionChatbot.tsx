import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Bot,
  BookOpen,
  FileText,
  LoaderCircle,
  Send,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { api } from "../../lib/axios";
import { apiPaths } from "../../lib/apiPaths";
import { Button } from "../../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";
import { Textarea } from "../../ui/textarea";

type ChatSource = {
  title: string;
  contentName: string;
  contentType: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
};

type StreamEvent = {
  type: "token" | "sources" | "error" | "warning" | "done";
  text?: string;
  message?: string;
  sources?: ChatSource[];
};

type SessionChatbotProps = {
  sessionId: string;
  canAskAboutTasks: boolean;
};

const starterQuestions = (canAskAboutTasks: boolean) => [
  { label: "Tóm tắt buổi học", prompt: "Tóm tắt những nội dung chính của buổi học này." },
  { label: "Giải thích bài học", prompt: "Giải thích các ý quan trọng trong tài liệu bài học." },
  ...(canAskAboutTasks
    ? [{ label: "Tổng quan bài tập", prompt: "Tóm tắt các bài tập và yêu cầu của buổi học." }]
    : []),
];

const messageFromError = (detail: unknown, fallback: string) => {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return "Yêu cầu không hợp lệ. Hãy thử nhập câu hỏi ngắn gọn hơn.";
  return fallback;
};

export const SessionChatbot: React.FC<SessionChatbotProps> = ({ sessionId, canAskAboutTasks }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollContainer = useRef<HTMLDivElement>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setMessages([]);
    setDraft("");
    setStreaming(false);
    return () => activeRequest.current?.abort();
  }, [sessionId]);

  useEffect(() => {
    if (scrollContainer.current) {
      scrollContainer.current.scrollTop = scrollContainer.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (value: string) => {
    const message = value.trim();
    if (!message || streaming) return;

    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();
    const controller = new AbortController();
    activeRequest.current = controller;
    setMessages(current => [
      ...current,
      { id: userMessageId, role: "user", content: message },
      { id: assistantMessageId, role: "assistant", content: "" },
    ]);
    setDraft("");
    setStreaming(true);

    const appendAssistant = (update: (current: ChatMessage) => ChatMessage) => {
      setMessages(current => current.map(item =>
        item.id === assistantMessageId ? update(item) : item,
      ));
    };

    try {
      const baseURL = (api.defaults.baseURL ?? "/api").replace(/\/$/, "");
      const url = `${baseURL}/sessions/${encodeURIComponent(sessionId)}/chat`;
      const sendRequest = (token: string) => fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });

      let accessToken = localStorage.getItem("accessToken") ?? "";
      let response = await sendRequest(accessToken);
      if (response.status === 401) {
        const refreshed = await api.post<{ accessToken: string }>(apiPaths.auth.refresh);
        accessToken = refreshed.data.accessToken;
        localStorage.setItem("accessToken", accessToken);
        response = await sendRequest(accessToken);
      }

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({})) as { detail?: unknown; error?: unknown };
        throw new Error(messageFromError(
          errorBody.detail ?? errorBody.error,
          "Không thể gửi câu hỏi. Vui lòng thử lại.",
        ));
      }
      if (!response.body) throw new Error("Kết nối streaming không khả dụng.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      const handleLine = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as StreamEvent;
        if (event.type === "token" && event.text) {
          appendAssistant(current => ({ ...current, content: current.content + event.text }));
        } else if (event.type === "sources" && event.sources) {
          appendAssistant(current => ({ ...current, sources: event.sources }));
        } else if (event.type === "error") {
          appendAssistant(current => ({
            ...current,
            content: `${current.content}${current.content ? "\n\n" : ""}${event.message ?? "Đã xảy ra lỗi."}`,
          }));
        } else if (event.type === "warning" && event.message) {
          appendAssistant(current => ({
            ...current,
            content: `${current.content}${current.content ? "\n\n" : ""}_${event.message}_`,
          }));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        const lines = pending.split("\n");
        pending = lines.pop() ?? "";
        lines.forEach(handleLine);
        if (done) break;
      }
      if (pending.trim()) handleLine(pending);
    } catch (error) {
      if (controller.signal.aborted) return;
      const content = error instanceof Error ? error.message : "Không thể kết nối chatbot.";
      appendAssistant(current => ({ ...current, content }));
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setStreaming(false);
      }
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  return (
    <Card className="overflow-hidden border-blue-100 shadow-sm">
      <CardHeader className="border-b border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 px-5 py-4">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base text-slate-900">Trợ lý buổi học</CardTitle>
            <CardDescription className="mt-1 leading-5">
              Hỏi về nội dung buổi học; câu trả lời được tổng hợp từ tài liệu có quyền truy cập.
            </CardDescription>
          </div>
          <span className="hidden items-center gap-1 rounded-full border border-emerald-200 bg-white/80 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
            <ShieldCheck className="size-3.5" />Riêng tư theo lớp
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <div
          ref={scrollContainer}
          aria-live="polite"
          aria-label="Cuộc trò chuyện với trợ lý buổi học"
          className="max-h-[440px] min-h-52 space-y-4 overflow-y-auto rounded-lg bg-slate-50/80 p-3 sm:p-4"
        >
          {!messages.length && (
            <div className="flex min-h-44 flex-col items-center justify-center px-4 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                <BookOpen className="size-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">Bắt đầu từ nội dung buổi học</p>
              <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">
                Trợ lý chỉ sử dụng tài liệu bạn được phép xem và sẽ nêu rõ khi không tìm thấy nguồn phù hợp.
              </p>
            </div>
          )}

          {messages.map(item => (
            <div
              key={item.id}
              className={`flex gap-2.5 ${item.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {item.role === "assistant" && (
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <Bot className="size-4" />
                </div>
              )}
              <div
                className={`min-w-0 max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm ${
                  item.role === "user"
                    ? "rounded-tr-sm bg-blue-600 text-white shadow-sm"
                    : "rounded-tl-sm border border-slate-200 bg-white text-slate-800 shadow-sm"
                }`}
              >
                {item.role === "assistant" ? (
                  item.content ? (
                    <div className="break-words leading-6 [&_a]:text-blue-700 [&_a]:underline [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-blue-300 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_h1]:my-3 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:my-3 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-slate-900 [&_pre]:p-3 [&_pre]:text-white [&_table]:my-3 [&_table]:w-full [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:bg-slate-50 [&_th]:px-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{item.content}</ReactMarkdown>
                    </div>
                  ) : streaming ? (
                    <span className="inline-flex items-center gap-2 text-slate-500">
                      <LoaderCircle className="size-4 animate-spin" />Đang tìm tài liệu và soạn câu trả lời...
                    </span>
                  ) : null
                ) : (
                  <p className="whitespace-pre-wrap leading-6">{item.content}</p>
                )}
                {!!item.sources?.length && (
                  <div className="mt-3 border-t border-slate-100 pt-2">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                      <FileText className="size-3.5" />Nguồn tham khảo
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.sources.map((source, index) => (
                        <span
                          key={`${source.title}-${index}`}
                          title={`${source.contentName} · ${source.contentType}`}
                          className="max-w-full truncate rounded-md border border-blue-100 bg-blue-50 px-2 py-1 text-[11px] text-blue-800"
                        >
                          {source.title}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {item.role === "user" && (
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600">
                  <UserRound className="size-4" />
                </div>
              )}
            </div>
          ))}
        </div>

        {!messages.length && (
          <div className="flex flex-wrap gap-2">
            {starterQuestions(canAskAboutTasks).map(question => (
              <Button
                key={question.label}
                type="button"
                variant="outline"
                size="sm"
                disabled={streaming}
                className="h-8 border-blue-100 bg-white text-xs text-blue-800 hover:bg-blue-50"
                onClick={() => void sendMessage(question.prompt)}
              >
                {question.label}
              </Button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendMessage(draft);
              }
            }}
            maxLength={2_000}
            rows={2}
            disabled={streaming}
            placeholder={canAskAboutTasks
              ? "Hỏi về bài học, bài tập hoặc nội dung buổi học..."
              : "Hỏi về thông tin chung hoặc nội dung bài học..."}
            aria-label="Nhập câu hỏi về buổi học"
            className="min-h-11 max-h-32 flex-1 resize-y rounded-xl border-slate-200 bg-white text-sm focus-visible:border-blue-300 focus-visible:ring-blue-200"
          />
          <Button
            type="submit"
            disabled={streaming || !draft.trim()}
            aria-label={streaming ? "Đang gửi câu hỏi" : "Gửi câu hỏi"}
            className="size-11 shrink-0 rounded-xl bg-blue-600 p-0 text-white hover:bg-blue-700"
          >
            {streaming ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </form>
        <p className="text-center text-[11px] text-slate-400">
          Enter để gửi · Shift + Enter để xuống dòng · Nội dung do AI tạo cần được đối chiếu với nguồn.
        </p>
      </CardContent>
    </Card>
  );
};
