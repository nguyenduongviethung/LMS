import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../../lib/axios";
import { apiPaths } from "../../lib/apiPaths";
import { formatDate } from "../../lib/DateTime";
import { classDetailPath, AccessRole } from "../../lib/role";
import { handleApiError } from "../../lib/handleApiError";
import { Button } from "../../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Avatar, AvatarFallback } from "../../ui/avatar";
import { useClass } from "./ClassContext";

type RosterType = "teachers" | "assistants" | "students";
type RosterMember = {
  userId?: string;
  name?: string;
  email?: string;
  enrolledAt?: string | Date;
  user?: { userId?: string; name?: string; email?: string };
};

const rosterConfig: Record<RosterType, { title: string; path: (classId: string) => string }> = {
  teachers: { title: "Giáo viên", path: apiPaths.classRoster.teachers },
  assistants: { title: "Trợ giảng", path: apiPaths.classRoster.assistants },
  students: { title: "Học sinh", path: apiPaths.classRoster.students },
};

const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map(part => part[0]).join("").toUpperCase();

export function ClassRosterPage({ role }: { role: AccessRole }) {
  const { classId = "", rosterType } = useParams<{ classId: string; rosterType: string }>();
  const { currentClass, fetchClass } = useClass();
  const [members, setMembers] = useState<RosterMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const type = rosterType as RosterType;

  useEffect(() => {
    if (!classId || !rosterConfig[type]) return;
    let active = true;
    setLoading(true);
    void Promise.all([
      fetchClass(classId),
      api.get<RosterMember[] | { data: RosterMember[] }>(rosterConfig[type].path(classId)),
    ]).then(([, response]) => {
      if (!active) return;
      setMembers(Array.isArray(response.data) ? response.data : response.data.data);
    }).catch(requestError => {
      if (!active) return;
      handleApiError(requestError);
      setError("Không thể tải danh sách thành viên.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [classId, type]);

  if (!rosterConfig[type]) return <p role="alert" className="text-gray-500">Không tìm thấy danh sách thành viên.</p>;
  if (!currentClass && !loading) return <p role="alert" className="text-gray-500">{error || "Không tìm thấy lớp học."}</p>;

  const title = rosterConfig[type]?.title ?? "Thành viên";

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        <Button variant="outline" asChild>
          <Link to={classDetailPath(role, classId)}><ArrowLeft className="mr-2 size-4" />Quay lại lớp học</Link>
        </Button>
        <div>
          <h1 className="text-3xl font-semibold">Danh sách {title.toLowerCase()}</h1>
          <p className="mt-1 text-gray-500">{currentClass?.data.name}</p>
        </div>
      </header>
      <Card>
        <CardHeader><CardTitle>{title} ({members.length})</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {loading && <p className="text-sm text-muted-foreground">Đang tải danh sách...</p>}
          {!loading && error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {!loading && !error && members.length === 0 && <p className="text-sm text-muted-foreground">Chưa có thành viên.</p>}
          {!loading && !error && members.map((member, index) => {
            const user = member.user ?? member;
            const name = user.name ?? "Người dùng";
            return (
              <div key={user.userId ?? member.userId ?? index} className="flex items-center gap-3 border-b pb-3 last:border-0">
                <Avatar className="size-10 bg-slate-100 text-slate-700"><AvatarFallback>{initials(name)}</AvatarFallback></Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{name}</p>
                  {user.email && <p className="truncate text-sm text-muted-foreground">{user.email}</p>}
                </div>
                {member.enrolledAt && <span className="text-sm text-muted-foreground">{formatDate(member.enrolledAt)}</span>}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
