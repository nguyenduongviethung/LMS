export const apiPaths = {
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    refresh: '/auth/refresh-token',
    me: '/auth/me',
  },
  classRoster: {
    teachers: (classId: string) => `/classes/${classId}/teachers`,
    assistants: (classId: string) => `/classes/${classId}/teacher-assistants`,
    students: (classId: string) => `/classes/${classId}/students`,
  },
  attendance: {
    session: (sessionId: string) => `/sessions/${sessionId}/attendance`,
  },
  user: {
    avatar: (userId: string) => `/users/${userId}/avatar`,
  },
};
