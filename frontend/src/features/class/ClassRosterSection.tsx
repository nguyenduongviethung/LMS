import React, { useState } from 'react';
import { api } from '../../lib/axios';
import { apiPaths } from '../../lib/apiPaths';
import { formatDate } from '../../lib/DateTime';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card';
import { Button } from '../../ui/button';

type RosterType = 'teachers' | 'assistants' | 'students';
type RosterMember = {
  userId?: string;
  name?: string;
  email?: string;
  enrolledAt?: string | Date;
  user?: {
    userId?: string;
    name?: string;
    email?: string;
  };
};

const rosterConfig: Record<RosterType, { title: string; path: (id: string) => string }> = {
  teachers: { title: 'Danh sách giáo viên', path: apiPaths.classRoster.teachers },
  assistants: { title: 'Danh sách trợ giảng', path: apiPaths.classRoster.assistants },
  students: { title: 'Danh sách học sinh', path: apiPaths.classRoster.students },
};

export const ClassRosterSection: React.FC<{
  classId: string;
  type: RosterType;
}> = ({ classId, type }) => {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<RosterMember[]>([]);
  const [error, setError] = useState('');
  const config = rosterConfig[type];

  const loadRoster = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<RosterMember[] | { data: RosterMember[] }>(config.path(classId));
      setMembers(Array.isArray(data) ? data : data.data);
      setLoaded(true);
    } catch {
      setError('Không thể tải danh sách. Vui lòng thử mở lại.');
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !loaded && !loading) void loadRoster();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{config.title}{loaded ? ` (${members.length})` : ''}</CardTitle>
          <Button type="button" variant="outline" onClick={toggle} aria-expanded={open}>
            {open ? 'Thu gọn' : 'Mở danh sách'}
          </Button>
        </div>
      </CardHeader>
      {open && (
        <CardContent>
          {loading && <p className="text-sm text-gray-500">Đang tải...</p>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {!loading && !error && loaded && members.length === 0 && (
            <p className="text-sm text-gray-500">Chưa có thành viên.</p>
          )}
          {!loading && !error && members.map((member, index) => {
            const user = member.user ?? member;
            return (
              <div
                key={user.userId ?? member.userId ?? index}
                className="flex justify-between border-b py-2 last:border-b-0"
              >
                <div>
                  <p className="font-medium">{user.name ?? 'Người dùng'}</p>
                  {user.email && <p className="text-sm text-gray-500">{user.email}</p>}
                </div>
                {member.enrolledAt && (
                  <span className="text-sm text-gray-500">
                    {formatDate(member.enrolledAt)}
                  </span>
                )}
              </div>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
};
