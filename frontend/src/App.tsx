import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { Layout } from './features/layout/Layout';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { LoginPage } from './features/auth/LoginPage';
import { UserProvider } from './features/user/UserContext';
import { UsersPage } from './features/user/UsersPage';
import { Toaster } from './ui/sonner';
import { ClassProvider } from './features/class/ClassContext';
import { UserDetailPage } from './features/user/UserDetailPage';
import { ClassesPage } from './features/class/ClassesPage';
import { SessionProvider } from './features/session/SessionContext';
import { AttendanceProvider } from './features/attendance/AttendanceContext';
import { ContentProvider } from './features/content/ContentContext';
import { FileProvider } from './features/file/FileContext';
import { SessionDetailPage } from './features/session/SessionDetailPage';
import { classDetailPath, AccessRole, isAdmin } from './lib/role';
import { RoleClassDetailPage } from './features/class/RoleClassDetailPage';
import { ClassAnalyticsPage } from './features/class/ClassAnalyticsPage';
import { ClassSessionsPage } from './features/class/ClassSessionsPage';
import { ClassRosterPage } from './features/class/ClassRosterPage';
import { UserClassDetailPage } from './features/userClass/UserClassDetailPage';
import { UserClassProvider } from './features/userClass/UserClassContext';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const preferredClassRole = (currentUser: NonNullable<ReturnType<typeof useAuth>['currentUser']>) => {
  const roles = currentUser.classRoles ?? [];
  if (roles.includes(AccessRole.TEACHER)) return AccessRole.TEACHER;
  if (roles.includes(AccessRole.TEACHER_ASSISTANT)) return AccessRole.TEACHER_ASSISTANT;
  return AccessRole.STUDENT;
};

const ClassDetailRoute: React.FC = () => {
  const { currentUser } = useAuth();
  const { classId } = useParams<{ classId: string }>();
  if (!currentUser || !classId) return <Navigate to="/" replace />;
  if (currentUser.role !== AccessRole.ADMIN) {
    return <Navigate to={classDetailPath(preferredClassRole(currentUser), classId)} replace />;
  }
  return (
    <ClassProvider>
      <SessionProvider>
        <UserClassProvider>
          <RoleClassDetailPage role={AccessRole.ADMIN} />
        </UserClassProvider>
      </SessionProvider>
    </ClassProvider>
  );
};

const ClassAnalyticsRoute: React.FC = () => {
  const { currentUser } = useAuth();
  const { classId } = useParams<{ classId: string }>();
  if (!currentUser || !classId) return <Navigate to="/" replace />;
  const canAccess = isAdmin(currentUser.role)
    || currentUser.classRoles?.some(role =>
      role === AccessRole.TEACHER || role === AccessRole.TEACHER_ASSISTANT,
    );
  if (!canAccess) return <Navigate to="/" replace />;
  return (
    <ClassProvider>
      <ClassAnalyticsPage />
    </ClassProvider>
  );
};

const RoleClassRoute: React.FC<{ role: Exclude<AccessRole, 'ADMIN'> }> = ({ role }) => {
  const { currentUser } = useAuth();
  const { classId } = useParams<{ classId: string }>();
  if (!currentUser || !classId) return <Navigate to="/" replace />;
  if (currentUser.role !== AccessRole.ADMIN && !currentUser.classRoles?.includes(role)) {
    return <Navigate to={classDetailPath(preferredClassRole(currentUser), classId)} replace />;
  }
  return (
    <ClassProvider>
      <SessionProvider>
        <AttendanceProvider>
          <UserClassProvider>
            <RoleClassDetailPage role={role} />
          </UserClassProvider>
        </AttendanceProvider>
      </SessionProvider>
    </ClassProvider>
  );
};

const ClassSessionsRoute: React.FC<{ role: AccessRole }> = ({ role }) => {
  const { currentUser } = useAuth();
  const { classId } = useParams<{ classId: string }>();
  if (!currentUser || !classId) return <Navigate to="/" replace />;
  if (currentUser.role !== AccessRole.ADMIN && !(role !== AccessRole.ADMIN && currentUser.classRoles?.includes(role))) {
    return <Navigate to={classDetailPath(preferredClassRole(currentUser), classId)} replace />;
  }
  return (
    <ClassProvider>
      <SessionProvider>
        <ClassSessionsPage role={role} />
      </SessionProvider>
    </ClassProvider>
  );
};

const ClassRosterRoute: React.FC<{ role: AccessRole }> = ({ role }) => {
  const { currentUser } = useAuth();
  const { classId } = useParams<{ classId: string }>();
  if (!currentUser || !classId) return <Navigate to="/" replace />;
  if (currentUser.role !== AccessRole.ADMIN && !(role !== AccessRole.ADMIN && currentUser.classRoles?.includes(role))) {
    return <Navigate to={classDetailPath(preferredClassRole(currentUser), classId)} replace />;
  }
  return (
    <ClassProvider>
      <ClassRosterPage role={role} />
    </ClassProvider>
  );
};

const UserDetailRoute: React.FC = () => {
  const { currentUser } = useAuth();
  const { userId } = useParams<{ userId: string }>();
  const canView = currentUser && userId && (
    isAdmin(currentUser.role)
    || currentUser.classRoles?.some(role =>
      role === AccessRole.TEACHER || role === AccessRole.TEACHER_ASSISTANT
    )
    || currentUser.userId === userId
  );

  if (!canView) return <Navigate to="/" replace />;

  return (
    <UserProvider>
      <ClassProvider>
          <UserDetailPage />
      </ClassProvider>
    </UserProvider>
  );
};

const AppRoutes: React.FC = () => {
  const { isAuthenticated, currentUser } = useAuth();
  const isAdministrator = isAdmin(currentUser?.role);
  const canListUsers = isAdministrator
    || currentUser?.classRoles?.some(role =>
      role === AccessRole.TEACHER || role === AccessRole.TEACHER_ASSISTANT
    );

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route
          path="users"
          element={canListUsers ? (
            <UserProvider>
              <UsersPage />
            </UserProvider>
          ) : <Navigate to="/" replace />}
        />
        <Route
          path="users/:userId"
          element={<UserDetailRoute />}
        />
        <Route path="user-classes/:userClassId" element={<UserClassDetailPage />} />
        <Route
          path="classes"
          element={
            <ClassProvider>
              <ClassesPage />
            </ClassProvider>
          }
        />
        <Route
          path="classes/:classId"
          element={<ClassDetailRoute />}
        />
        <Route path="classes/:classId/analytics" element={<ClassAnalyticsRoute />} />
        <Route path="classes/:classId/sessions" element={<ClassSessionsRoute role={AccessRole.ADMIN} />} />
        <Route path="classes/:classId/:rosterType" element={<ClassRosterRoute role={AccessRole.ADMIN} />} />
        {([AccessRole.TEACHER, AccessRole.TEACHER_ASSISTANT, AccessRole.STUDENT] as const).map(role => {
          const path = {
            TEACHER: 'teacher-classes/:classId',
            TEACHER_ASSISTANT: 'teacher-assistant-classes/:classId',
            STUDENT: 'student-classes/:classId',
          }[role];
          return (
            <Route
              key={role}
              path={path}
              element={<RoleClassRoute role={role} />}
            />
          );
        })}
        {([AccessRole.TEACHER, AccessRole.TEACHER_ASSISTANT, AccessRole.STUDENT] as const).flatMap(role => {
          const prefix = {
            TEACHER: "teacher-classes",
            TEACHER_ASSISTANT: "teacher-assistant-classes",
            STUDENT: "student-classes",
          }[role];
          return [
            <Route
              key={`${role}-sessions`}
              path={`${prefix}/:classId/sessions`}
              element={<ClassSessionsRoute role={role} />}
            />,
            <Route
              key={`${role}-roster`}
              path={`${prefix}/:classId/:rosterType`}
              element={<ClassRosterRoute role={role} />}
            />,
          ];
        })}
        {/* <Route path="programs" element={<ProgramsPage />} />
        <Route path="programs/:programId" element={<ProgramDetailPage />} /> */}
        <Route
          path="sessions/:sessionId"
          element={
            <ClassProvider>
              <SessionProvider>
                <ContentProvider>
                  <FileProvider>
                    <SessionDetailPage />
                  </FileProvider>
                </ContentProvider>
              </SessionProvider>
            </ClassProvider>
          }
        />
        {/* <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="homework" element={<HomeworkPage />} />
        <Route path="quizzes" element={<QuizzesPage />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="tuitions" element={<TuitionsPage />} /> */}
      </Route>
    </Routes>
  );
};

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster position="top-right" />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;