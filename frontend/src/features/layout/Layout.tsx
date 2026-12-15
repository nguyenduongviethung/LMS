import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../../ui/button';
import { ScrollArea } from '../../ui/scroll-area';
import {
  GraduationCap,
  Users,
  Bell,
  Camera,
  ChevronDown,
  Eye,
  KeyRound,
  PanelLeft,
  LogOut,
  BookOpen,
  House,
} from 'lucide-react';
import { isAdmin } from '../../lib/role';
import { UserRole } from '@shared/src/enums/user.enum';
import { UserClassRole } from '@shared/src/enums/userClass.enum';
import { api } from '../../lib/axios';
import { toast } from 'sonner';
import { handleApiError } from '../../lib/handleApiError';
import { Avatar, AvatarFallback, AvatarImage } from '../../ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';
import { ChangePasswordDialog } from '../auth/ChangePasswordDialog';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../../ui/breadcrumb';
import axios from 'axios';

type BreadcrumbResource = 'user' | 'class' | 'session' | 'userClass';

type BreadcrumbEntry = {
  label: string;
  path: string;
};

const routeLabels: Record<string, string> = {
  users: 'Người dùng',
  classes: 'Lớp học',
  'teacher-classes': 'Lớp học',
  'teacher-assistant-classes': 'Lớp học',
  'student-classes': 'Lớp học',
  sessions: 'Buổi học',
  analytics: 'Phân tích',
};

const breadcrumbResource = (segments: string[]): BreadcrumbResource | null => {
  const [route, id] = segments;
  if (!id) return null;
  if (route === 'users') return 'user';
  if (route === 'user-classes') return 'userClass';
  if (['classes', 'teacher-classes', 'teacher-assistant-classes', 'student-classes'].includes(route)) return 'class';
  if (route === 'sessions') return 'session';
  if (route === 'classes' && segments[2] === 'analytics') return 'class';
  return null;
};

const resourceFallback = (resource: BreadcrumbResource, failed = false) => {
  if (failed) {
    return {
      user: 'Không tải được tên người dùng',
      class: 'Không tải được tên lớp học',
      session: 'Không tải được tên buổi học',
      userClass: 'Không tải được hồ sơ lớp học',
    }[resource];
  }
  return {
    user: 'Chi tiết người dùng',
    class: 'Chi tiết lớp học',
    session: 'Chi tiết buổi học',
    userClass: 'Chi tiết hồ sơ lớp học',
  }[resource];
};

const menuItems = [
  { icon: House, label: 'Trang chủ', path: '/' },
  { icon: Users, label: 'Người dùng', path: '/users' },
  { icon: BookOpen, label: 'Lớp học', path: '/classes' },
  // { icon: ClipboardCheck, label: 'Điểm danh', path: '/attendance' },
  // { icon: BookCheck, label: 'Bài tập', path: '/assignments' },
  // { icon: FileText, label: 'Bài về nhà', path: '/homework' },
  // { icon: FileText, label: 'Bài kiểm tra', path: '/quizzes' },
  // { icon: MessageSquare, label: 'Nhận xét', path: '/reviews' },
  // { icon: DollarSign, label: 'Học phí', path: '/tuitions' },
  // { icon: FolderTree, label: 'Chương trình', path: '/programs' },
];

export const Layout: React.FC = () => {
  const { currentUser, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [canListUsers, setCanListUsers] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const avatarInput = useRef<HTMLInputElement>(null);
  const segments = location.pathname.split('/').filter(Boolean);
  const resource = breadcrumbResource(segments);
  const resourceId = resource ? segments[1] : undefined;
  const [resourceName, setResourceName] = useState<string | null>(null);
  const [userClassBreadcrumb, setUserClassBreadcrumb] = useState<{
    classId: string;
    className: string;
    userName: string;
  } | null>(null);
  const [sessionBreadcrumb, setSessionBreadcrumb] = useState<{
    classId: string;
    className: string;
  } | null>(null);
  const roleLabels: Record<UserRole, string> = {
    ADMIN: 'Quản trị viên',
    USER: 'Người dùng',
  };

  useEffect(() => {
    let active = true;
    if (isAdmin(currentUser?.role)) {
      setCanListUsers(true);
      return () => { active = false; };
    }
    if (!currentUser?.classRoles?.some(
      role => role === UserClassRole.TEACHER || role === UserClassRole.TEACHER_ASSISTANT,
    )) {
      setCanListUsers(false);
      return () => { active = false; };
    }
    setCanListUsers(false);
    void api.get<{ total: number }>('/users', { params: { page: 1, pageSize: 1 } })
      .then(({ data }) => {
        if (active) setCanListUsers(data.total > 0);
      })
      .catch(error => {
        if (!active) return;
        setCanListUsers(false);
        if (!axios.isAxiosError(error) || error.response?.status !== 404) {
          handleApiError(error);
        }
      });
    return () => { active = false; };
  }, [currentUser?.role, currentUser?.userId, currentUser?.classRoles]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setAvatarUrl(null);
    if (!currentUser?.userId) return () => { active = false; };
    void api.get<Blob>(`/users/${currentUser.userId}/avatar`, { responseType: 'blob' })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data);
        if (active) setAvatarUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => {
        if (active) setAvatarUrl(null);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [currentUser?.userId, avatarVersion]);

  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    const body = new FormData();
    body.append('avatar', file);
    try {
      await api.post('/users/me/avatar', body);
      setAvatarVersion(version => version + 1);
      toast.success('Đã cập nhật ảnh đại diện');
    } catch (error) {
      handleApiError(error);
    }
  };

  React.useEffect(() => {
    let active = true;
    setResourceName(null);
    setUserClassBreadcrumb(null);
    setSessionBreadcrumb(null);
    if (!resource || !resourceId) return () => { active = false; };

    const endpoint = {
      user: `/users/${resourceId}`,
      class: `/classes/${resourceId}`,
      session: `/sessions/${resourceId}`,
      userClass: `/user-classes/${resourceId}`,
    }[resource];

    const loadName = async () => {
      try {
        const { data } = await api.get<{
          name?: string;
          data?: { name?: string };
          class?: { classId: string; name: string };
          user?: { name: string };
        }>(endpoint);
        const name = data.data?.name ?? data.name;
        if (resource === 'userClass' && data.class && data.user && active) {
          setUserClassBreadcrumb({
            classId: data.class.classId,
            className: data.class.name,
            userName: data.user.name,
          });
        }
        if (resource === 'session' && data.class && active) {
          setSessionBreadcrumb({
            classId: data.class.classId,
            className: data.class.name,
          });
        }
        if (active) setResourceName(name || resourceFallback(resource));
      } catch {
        if (active) setResourceName(resourceFallback(resource, true));
      }
    };

    void loadName();
    return () => { active = false; };
  }, [location.pathname, resource, resourceId]);

  const breadcrumbs: BreadcrumbEntry[] = resource === 'userClass'
    ? [
      { label: 'Lớp học', path: '/classes' },
      {
        label: userClassBreadcrumb?.className ?? 'Đang tải lớp học...',
        path: userClassBreadcrumb ? `/classes/${userClassBreadcrumb.classId}` : '',
      },
      { label: userClassBreadcrumb?.userName ?? resourceName ?? resourceFallback('userClass'), path: '' },
    ]
    : resource === 'session'
      ? [
        { label: 'Lớp học', path: '/classes' },
        {
          label: sessionBreadcrumb?.className ?? 'Đang tải lớp học...',
          path: sessionBreadcrumb ? `/classes/${sessionBreadcrumb.classId}` : '',
        },
        { label: resourceName ?? resourceFallback('session'), path: '' },
      ]
    : segments.map((segment, index) => {
    const path = `/${segments.slice(0, index + 1).join('/')}`;
    const isResourceId = index === 1 && resource !== null;
    const label = isResourceId
      ? resourceName ?? resourceFallback(resource)
      : routeLabels[segment] ?? segment;
    const isCollection = index === 0;
    const collectionPath = segment === 'users'
      ? (canListUsers ? '/users' : '')
      : segment === 'sessions'
        ? ''
        : segment === 'classes' || segment in routeLabels
          ? '/classes'
          : path;
    return {
      label,
      path: isCollection
        ? collectionPath
        : segment === 'analytics'
          ? ''
          : path,
    };
    });

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`${sidebarOpen ? 'w-64' : 'w-0'
          } bg-white border-r border-gray-200 transition-all duration-300 overflow-hidden`}
      >
        <div className="h-full flex flex-col">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <div className="bg-blue-600 p-2 rounded-lg">
                <GraduationCap className="size-6 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="font-semibold">Quản Lý Học Tập</h2>
                <p className="text-xs text-gray-500">{currentUser?.name}</p>
              </div>
            </div>
          </div>

          <ScrollArea className="flex-1 p-4">
            <nav className="space-y-1">
              {menuItems.filter(item => item.path !== '/users' || canListUsers).map((item) => {
                const Icon = item.icon;
                const isActive = item.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.path);

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${isActive
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-700 hover:bg-gray-100'
                      }`}
                  >
                    <Icon className="size-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </ScrollArea>

        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label={sidebarOpen ? 'Thu gọn thanh điều hướng' : 'Mở thanh điều hướng'}
              >
                <PanelLeft className="size-5" />
              </Button>

              {/* Breadcrumb */}
              <Breadcrumb>
                <BreadcrumbList>
                  {resource !== 'userClass' && (
                    <BreadcrumbItem>
                      <BreadcrumbLink asChild>
                        <Link to="/">Trang chủ</Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                  )}
                  {breadcrumbs.map((crumb, index) => (
                    <React.Fragment key={`${crumb.label}-${index}`}>
                      {(resource !== 'userClass' || index > 0) && (
                        <BreadcrumbSeparator>
                          <span className="text-sm leading-none">/</span>
                        </BreadcrumbSeparator>
                      )}
                      {index === breadcrumbs.length - 1 || !crumb.path ? (
                        <BreadcrumbItem>
                          {index === breadcrumbs.length - 1
                            ? <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                            : <span>{crumb.label}</span>}
                        </BreadcrumbItem>
                      ) : (
                        <BreadcrumbItem>
                          <BreadcrumbLink asChild>
                            <Link to={crumb.path}>{crumb.label}</Link>
                          </BreadcrumbLink>
                        </BreadcrumbItem>
                      )}
                    </React.Fragment>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            </div>

            <div className="flex items-center gap-5">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Thông báo">
                    <Bell className="size-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuLabel>Thông báo</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <p className="px-2 py-4 text-center text-sm text-muted-foreground">Hiện tại không có thông báo</p>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-auto gap-2 px-2 py-1 text-left">
                    <Avatar className="size-9 border">
                      {avatarUrl && <AvatarImage src={avatarUrl} alt={`Ảnh đại diện ${currentUser?.name ?? ''}`} />}
                      <AvatarFallback>{currentUser?.name?.slice(0, 1).toUpperCase() ?? '?'}</AvatarFallback>
                    </Avatar>
                    <span className="hidden min-w-0 text-left sm:block">
                      <span className="block max-w-48 truncate text-sm font-medium leading-5 text-gray-900">{currentUser?.email}</span>
                      <span className="block text-xs leading-4 text-gray-500">
                        {currentUser?.role ? roleLabels[currentUser.role] : ''}
                      </span>
                    </span>
                    <ChevronDown className="size-4 text-gray-500" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="truncate">{currentUser?.name}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => avatarInput.current?.click()}>
                    <Camera /> Đổi ảnh đại diện
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to={`/users/${currentUser?.userId}`}>
                      <Eye /> Thông tin tài khoản
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setChangePasswordOpen(true)}>
                    <KeyRound /> Đổi mật khẩu
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void logout()} className="text-red-600">
                    <LogOut /> Đăng xuất
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <input
                ref={avatarInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={event => {
                  void uploadAvatar(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              <ChangePasswordDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};