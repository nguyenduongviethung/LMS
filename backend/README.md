# Tài liệu Backend LMS

## 1. Tổng quan hệ thống

- **Tên hệ thống:** LMS (Learning Management System).
- **Mục tiêu bài toán:** Quản lý người dùng, lớp học, vai trò thành viên lớp, buổi học, nội dung học tập, tài liệu, điểm danh và kết quả bài tập; áp dụng phân quyền theo vai trò hệ thống và vai trò trong lớp.
- **Công nghệ Backend:** Node.js 20, Express 5, TypeScript, Prisma ORM, Zod, JSON Web Token (JWT), bcrypt.
- **Dịch vụ phụ trợ:** RustFS cung cấp lưu trữ object tương thích S3; backend dùng AWS SDK for JavaScript S3 client. Docker Compose cấu hình các dịch vụ backend, PostgreSQL và RustFS.
- **Cơ sở dữ liệu:** PostgreSQL, truy cập qua Prisma và `@prisma/adapter-pg`.
- **Base URL:** `http://localhost:3000/api` khi chạy theo cấu hình phát triển mặc định.
- **Xác thực:** Các API được bảo vệ yêu cầu header `Authorization: Bearer <accessToken>`, trừ các API đăng nhập và làm mới token. Mặc định access token có thời hạn 15 phút và refresh token 30 ngày; có thể cấu hình qua `JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS` và `JWT_REFRESH_TOKEN_EXPIRES_IN_SECONDS`. Refresh token được xoay sau mỗi lần làm mới và gửi trong cookie `refreshToken`.
- **Định dạng dữ liệu:** Request thông thường dùng JSON. Giá trị ngày giờ trong JSON dùng chuỗi ISO 8601; response JSON chuyển giá trị `Date` thành chuỗi ISO 8601.

## 2. Đặc tả API

### Kiểu dữ liệu và DTO dùng chung

Các response dưới đây liệt kê field theo DTO đang dùng. Những endpoint trả `WithPermission<T>` có dạng `{ data: T, permission: {...} }`. Field `Date` trong DTO được truyền trên JSON dưới dạng chuỗi ISO 8601.

**UserRole**

- `ADMIN`: quản trị viên hệ thống.
- `USER`: người dùng thông thường.

**UserClassRole**

- `TEACHER`: giáo viên.
- `TEACHER_ASSISTANT`: trợ giảng.
- `STUDENT`: học viên.

**UserStatus**

- `ACTIVE`, `SUSPENDED`.

**UserPublicDTO**

- `userId`: `number`.
- `name`: `string`.
- `email`: `string` (có thể không có nếu người gọi không được xem thông tin chi tiết).
- `phone`: `string` (có thể không có nếu người gọi không được xem thông tin chi tiết).
- `birthDate`: `string | null` (ISO 8601).
- `studyPlace`: `string`.
- `workPlace`: `string`.
- `role`: `UserRole`.
- `status`: `UserStatus`.
- `createdAt`: `string` (ISO 8601).
- `updatedAt`: `string` (ISO 8601).
- `deletedAt`: `string | null` (ISO 8601).

**Permission**

- `canUpdate`: `boolean`.
- `canDelete`: `boolean`.
- Các field quyền bổ sung tùy loại tài nguyên: `boolean`.

**ClassPublicDTO**

- `classId`: `number`.
- `name`: `string`.
- `status`: `ClassStatus` (`OPEN | CLOSED`).
- `description`: `string`.
- `schedules`: `Array<Schedule>`.
- `schedules[]`:
  - `scheduleId`: `number`.
  - `weekday`: `number`.
  - `startTime`: `string`.
  - `duration`: `number`.
- `defaultTuition`: `number | null`.
- `createdAt`: `string` (ISO 8601).
- `updatedAt`: `string` (ISO 8601).

`GET /classes/directory` returns a paginated class directory with teacher and assistant names, current student count, and total non-deleted student memberships (including withdrawn memberships). It accepts `page`, `pageSize`, `search`, `status`, `teacherId`, and `assistantId`; `/classes/teacher-options` and `/classes/assistant-options` provide filter choices. `GET /classes/export` exports all matching rows to an in-memory Excel workbook. Closed classes are visible to administrators and teachers, but not to students or teaching assistants; the restriction also applies to class sessions, attendance, task results, and class-attached file downloads.

**Schedule**

- `scheduleId`: `number`.
- `weekday`: `number`.
- `startTime`: `string`.
- `duration`: `number`.

**UserClassPublicDTO**

- `userClassId`: `number`.
- `user` (`UserPublicDTO`):
  - `userId`: `number`.
  - `name`: `string`.
  - `email`: `string | undefined`.
  - `phone`: `string | undefined`.
  - `birthDate`: `string | null` (ISO 8601).
  - `studyPlace`: `string`.
  - `workPlace`: `string`.
  - `role`: `UserRole`.
  - `status`: `UserStatus`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
- `class` (`ClassPublicDTO`):
  - `classId`: `number`.
  - `name`: `string`.
  - `status`: `ClassStatus`.
  - `description`: `string`.
  - `schedules`: `Schedule[]`.
  - `schedules[]`:
    - `scheduleId`: `number`.
    - `weekday`: `number`.
    - `startTime`: `string`.
    - `duration`: `number`.
  - `defaultTuition`: `number | null`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
- `role`: `UserClassRole`.
- `enrolledAt`: `string` (ISO 8601).
- `deletedAt`: `string | null` (ISO 8601).

**SessionPublicDTO**

- `sessionId`: `number`.
- `name`: `string`.
- `description`: `string`.
- `startTime`: `string | null` (ISO 8601).
- `duration`: `number | null`.
- `createdAt`: `string` (ISO 8601).
- `updatedAt`: `string` (ISO 8601).
- `class`:
  - `classId`: `number`.
  - `name`: `string`.
- `templateSession` (`object | null`):
  - `templateSessionId`: `number`.
  - `name`: `string`.
  - `description`: `string | null`.

**FilePublicDTO**

- `fileId`: `number`.
- `filename`: `string`.
- `filetype`: `FILE | LINK`.
- `filesize`: `number | null`.
- `url`: `string`.
- `uploadedAt`: `string` (ISO 8601).

**ContentPublicDTO**

- `contentId`: `number`.
- `name`: `string`.
- `description`: `string`.
- `deadline`: `string | null` (ISO 8601).
- `requiredScore`: `number | null`.
- `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
- `createdAt`: `string` (ISO 8601).
- `updatedAt`: `string` (ISO 8601).
- `deletedAt`: `string | null` (ISO 8601).
- `contentFiles`: `Array<ContentFilePublicDTO>`.
- `contentFiles[]`:
  - `file` (`FilePublicDTO`):
    - `fileId`: `number`.
    - `filename`: `string`.
    - `filetype`: `FILE | LINK`.
    - `filesize`: `number | null`.
    - `url`: `string`.
    - `uploadedAt`: `string` (ISO 8601).
  - `role`: `LESSON | CORRECTION | SUBMISSION`.

**AttendancePublicDTO**

- `user` (`UserPublicDTO`):
  - `userId`: `number`.
  - `name`: `string`.
  - `email`: `string | undefined`.
  - `phone`: `string | undefined`.
  - `birthDate`: `string | null` (ISO 8601).
  - `studyPlace`: `string`.
  - `workPlace`: `string`.
  - `role`: `UserRole`.
  - `status`: `UserStatus`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
- `session` (`SessionPublicDTO`):
  - `sessionId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `startTime`: `string | null` (ISO 8601).
  - `duration`: `number | null`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `class`:
    - `classId`: `number`.
    - `name`: `string`.
  - `templateSession` (`object | null`):
    - `templateSessionId`: `number`.
    - `name`: `string`.
    - `description`: `string | null`.
- `status`: `PRESENT | ABSENT | NOT_TAKEN`.
- `note`: `string`.

**TaskResultPublicDTO**

- `user` (`UserPublicDTO`):
  - `userId`: `number`.
  - `name`: `string`.
  - `email`: `string | undefined`.
  - `phone`: `string | undefined`.
  - `birthDate`: `string | null` (ISO 8601).
  - `studyPlace`: `string`.
  - `workPlace`: `string`.
  - `role`: `UserRole`.
  - `status`: `UserStatus`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
- `content` (`ContentPublicDTO`):
  - `contentId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `deadline`: `string | null` (ISO 8601).
  - `requiredScore`: `number | null`.
  - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
  - `contentFiles`: `ContentFilePublicDTO[]`.
  - `contentFiles[]`:
    - `file` (`FilePublicDTO`):
      - `fileId`: `number`.
      - `filename`: `string`.
      - `filetype`: `FILE | LINK`.
      - `filesize`: `number | null`.
      - `url`: `string`.
      - `uploadedAt`: `string` (ISO 8601).
    - `role`: `LESSON | CORRECTION | SUBMISSION`.
- `score`: `number | null`.
- `status`: `COMPLETED | PENDING | OVERDUE | NOT_TAKEN`.
- `reviews`: `string`.

**SessionContentPublicDTO**

- `session` (`SessionPublicDTO`):
  - `sessionId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `startTime`: `string | null` (ISO 8601).
  - `duration`: `number | null`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `class`:
    - `classId`: `number`.
    - `name`: `string`.
  - `templateSession` (`object | null`):
    - `templateSessionId`: `number`.
    - `name`: `string`.
    - `description`: `string | null`.
- `content` (`ContentPublicDTO`):
  - `contentId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `deadline`: `string | null` (ISO 8601).
  - `requiredScore`: `number | null`.
  - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
  - `contentFiles`: `ContentFilePublicDTO[]`.
  - `contentFiles[]`:
    - `file` (`FilePublicDTO`):
      - `fileId`: `number`.
      - `filename`: `string`.
      - `filetype`: `FILE | LINK`.
      - `filesize`: `number | null`.
      - `url`: `string`.
      - `uploadedAt`: `string` (ISO 8601).
    - `role`: `LESSON | CORRECTION | SUBMISSION`.

**Request body dùng chung**

- `CreateUserDTO`:
  - `name`: `string`.
  - `email`: `string`.
  - `password`: `string` (tối thiểu 6 ký tự).
  - `role`: `UserRole`.
  - `status`: `UserStatus`.
  - `phone`: `string`.
  - `birthDate`: `string | null` (ISO 8601).
  - `studyPlace`: `string`.
  - `workPlace`: `string`.
- `UpdateUserDTO`:
  - `name`: `string`.
  - `email`: `string`.
  - `role`: `UserRole`.
  - `status`: `UserStatus`.
  - `phone`: `string`.
  - `birthDate`: `string | null` (ISO 8601).
  - `studyPlace`: `string`.
  - `workPlace`: `string`.
- `CreateClassDTO` / `UpdateClassDTO`:
  - `status`: `ClassStatus`.
  - `name`: `string`.
  - `description`: `string`.
  - `defaultTuition`: `number | null`.
- `CreateUserClassDTO`:
  - `userId`: `number`.
  - `classId`: `number`.
  - `role`: `UserClassRole`.
  - `enrolledAt`: `string` (ISO 8601).
- `UpdateUserClassDTO`:
  - `role`: `UserClassRole`.
  - `enrolledAt`: `string` (ISO 8601).
- `CreateSessionDTO` / `UpdateSessionDTO`:
  - `templateSessionId`: `number | null`.
  - `classId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `startTime`: `string | null` (ISO 8601).
  - `duration`: `number | null`.
- `CreateContentDTO` / `UpdateContentDTO`:
  - `name`: `string`.
  - `description`: `string`.
  - `deadline`: `string | null` (ISO 8601).
  - `requiredScore`: `number | null`.
  - `type`: `ContentType`.
  - `contentFiles`: `ContentFileDTO[]`.
  - `contentFiles[]`:
    - `file` (`FilePublicDTO`):
      - `fileId`: `number`.
      - `filename`: `string`.
      - `filetype`: `FILE | LINK`.
      - `filesize`: `number | null`.
      - `url`: `string`.
      - `uploadedAt`: `string` (ISO 8601).
    - `role`: `ContentFileRole`.
- `UpdateAttendanceDTO`:
  - `status`: `PRESENT | ABSENT | NOT_TAKEN`.
  - `note`: `string`.
- `UpdateTaskResultDTO`:
  - `score`: `number | null`.
  - `status`: `COMPLETED | PENDING | OVERDUE | NOT_TAKEN`.
  - `reviews`: `string`.

> Các DTO trên mô tả kiểu dữ liệu của request hiện tại. Việc kiểm tra schema Zod không được áp dụng đồng nhất tại mọi controller.

### 2.1 Xác thực và tài khoản

#### AUTH_LOGIN — Đăng nhập

- **Endpoint:** `POST /auth/login` (không yêu cầu Bearer token).
- **Mô tả:** Xác thực email/mật khẩu, trả access token và đặt refresh token vào cookie.
- **Request:**
  - `body`:
    - `email`: `string`.
    - `password`: `string`.
- **Response:**
  - `accessToken`: `string`.
  - `user` (`UserIdentity`):
    - `userId`: `number`.
    - `role`: `UserRole`.
    - `name`: `string`.
    - `email`: `string`.
  - Cookie `refreshToken`:
    - `value`: `string`.
    - `HttpOnly`: `true`.
    - `Secure`: chỉ bật khi `NODE_ENV=production`.
    - `SameSite`: `Strict`.
    - `Path`: `/`.
- **Phân quyền:** Công khai; yêu cầu thông tin đăng nhập hợp lệ.

#### AUTH_REFRESH_TOKEN — Làm mới access token

- **Endpoint:** `POST /auth/refresh-token` (không yêu cầu Bearer token).
- **Mô tả:** Xác thực refresh token hiện tại, thu hồi token đó và xoay sang refresh token mới; trả access token mới trong response và refresh token mới trong cookie.
- **Request:**
  - Cookie `refreshToken`:
    - `value`: `string`.
- **Response:**
  - `accessToken`: `string`.
  - Cookie `refreshToken`: refresh token mới được xoay, cùng thời hạn cookie như lúc đăng nhập.
- **Phân quyền:** Công khai ở middleware; yêu cầu refresh token hợp lệ, chưa hết hạn.

#### AUTH_GET_ME — Lấy thông tin người đang đăng nhập

- **Endpoint:** `GET /auth/me`.
- **Mô tả:** Trả identity được giải mã từ access token.
- **Request:**
  - Không có body.
- **Response:**
  - `userId`: `number`.
  - `role`: `UserRole`.
  - `name`: `string`.
  - `email`: `string`.
- **Phân quyền:** Người dùng đã xác thực.

#### AUTH_GET_PERMISSIONS — Lấy các quyền tổng quát của người dùng

- **Endpoint:** `GET /auth/me/permissions`.
- **Mô tả:** Trả các quyền tạo/xóa tổng quát mà giao diện có thể dùng để hiển thị thao tác.
- **Request:**
  - Không có body.
- **Response:**
  - `user`:
    - `create`: `boolean`.
  - `class`:
    - `create`: `boolean`.
    - `delete`: `boolean`.
  - `session`:
    - `create`: `boolean`.
  - `content`:
    - `create`: `boolean`.
  - `file`:
    - `create`: `boolean`.
- **Phân quyền:** Người dùng đã xác thực; các giá trị quyền được tính theo role hiện tại.

#### AUTH_REGISTER — Tạo tài khoản

- **Endpoint:** `POST /auth/register`.
- **Mô tả:** Tạo người dùng mới.
- **Request:**
  - `body` (`CreateUserDTO`):
    - `name`: `string`.
    - `email`: `string`.
    - `password`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
- **Response:**
  - `userId`: `number`.
  - `name`: `string`.
  - `email`: `string`.
  - `phone`: `string`.
  - `birthDate`: `string | null` (ISO 8601).
  - `studyPlace`: `string`.
  - `workPlace`: `string`.
  - `role`: `UserRole`.
  - `status`: `UserStatus`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
- **Phân quyền:** Cần đăng nhập; theo policy hiện tại chỉ ADMIN có quyền tạo user.

#### AUTH_LOGOUT — Đăng xuất

- **Endpoint:** `POST /auth/logout`.
- **Mô tả:** Xóa refresh token đã lưu cho tài khoản hiện tại.
- **Request:**
  - Không có body.
- **Response:**
  - `message`: `string`.
- **Phân quyền:** Người dùng đã xác thực.

### 2.2 Người dùng và lớp

#### USER_LIST — Liệt kê người dùng

- **Endpoint:** `GET /users`.
- **Mô tả:** Trả một trang người dùng, lọc theo trạng thái tài khoản, từ khóa, hồ sơ vai trò và đơn vị/tổ chức.
- **Request:**
  - Query `page`: số trang, mặc định `1`.
  - Query `pageSize`: số bản ghi/trang, mặc định `10`, tối đa `100`.
  - Query `search`: tìm theo tên, email hoặc số điện thoại.
  - Query `status`: `ACTIVE` hoặc `SUSPENDED`, mặc định `ACTIVE`.
  - Query `role`: `ADMIN`, `TEACHER`, `TEACHER_ASSISTANT` hoặc `STUDENT`.
  - Query `organization`: tìm một phần trong nơi học tập hoặc nơi làm việc.
- **Response:**
  - `items`: danh sách bản ghi phẳng, có `userId` dạng UUID, email, phone và các trường hồ sơ.
  - `items[].profiles`: các hồ sơ chưa xóa mềm, mỗi hồ sơ gồm `userProfileId`, `profile`, `status`.
  - `page`, `pageSize`, `total`.
  - `statusCounts`: số tài khoản `active` và `suspended` khớp các bộ lọc còn lại.
- **Phân quyền:** ADMIN, TEACHER và TEACHER_ASSISTANT xem toàn bộ danh sách.

#### USER_EXPORT — Xuất danh sách người dùng

- **Endpoint:** `GET /users/export`.
- **Mô tả:** Tạo workbook `.xlsx` trong bộ nhớ và trả file theo cùng bộ lọc của `GET /users` (không áp dụng phân trang).
- Query `profileStatus`: khi truyền cùng `role`, lọc theo trạng thái hồ sơ vai trò và không lọc theo trạng thái tài khoản.
- **Phân quyền:** ADMIN, TEACHER và TEACHER_ASSISTANT.

#### USER_ORGANIZATIONS — Danh sách đơn vị/tổ chức

- **Endpoint:** `GET /users/organizations`.
- **Mô tả:** Trả các giá trị phân biệt của nơi học tập và nơi làm việc để lọc danh sách.
- **Phân quyền:** ADMIN, TEACHER và TEACHER_ASSISTANT.

#### USER_PROFILE_LIST — Danh sách hồ sơ theo vai trò

- **Endpoint:** `GET /users/profiles/{profile}` với `profile` là `TEACHER`, `TEACHER_ASSISTANT` hoặc `STUDENT`.
- **Mô tả:** Trả danh sách hồ sơ được phân trang; hỗ trợ lọc theo `search`, `status` hồ sơ và `organization`.
- **Phân quyền:** ADMIN.

#### USER_BULK_STATUS / USER_BULK_DELETE — Thao tác hàng loạt

- **Endpoint:** `PATCH /users/bulk/status` với `{ "userIds": ["<uuid>"], "status": "ACTIVE|SUSPENDED" }` hoặc `PATCH /users/bulk/delete` với `{ "userIds": ["<uuid>"] }`.
- **Mô tả:** Chặn/bỏ chặn hoặc xóa mềm tối đa 100 tài khoản mỗi yêu cầu. ADMIN không thể chặn hoặc xóa tài khoản đang đăng nhập.
- **Phân quyền:** ADMIN.

#### USER_PROFILE_BULK_STATUS / USER_PROFILE_BULK_DELETE — Thao tác hồ sơ hàng loạt

- **Endpoint:** `PATCH /users/profiles/{profile}/bulk/status` với `{ "userProfileIds": ["<uuid>"], "status": "ACTIVE|SUSPENDED" }` hoặc `PATCH /users/profiles/{profile}/bulk/delete` với `{ "userProfileIds": ["<uuid>"] }`.
- **Mô tả:** Chặn/bỏ chặn hoặc xóa mềm tối đa 100 hồ sơ trong cùng vai trò mỗi yêu cầu.
- **Phân quyền:** ADMIN.

#### USER_AVATAR — Ảnh đại diện

- **Endpoint:** `POST /users/me/avatar` (multipart field `avatar`) và `GET /users/{userId}/avatar`.
- **Mô tả:** Nhận JPEG/PNG/WebP tối đa 5 MB; ảnh được lưu trong MinIO dưới `avatars/{userId}/...`. API tải ảnh không tiết lộ object key.
- **Phân quyền:** Người dùng đã xác thực; GET chỉ dành cho chính người dùng hoặc ADMIN.

#### USER_CHANGE_PASSWORD — Đổi mật khẩu

- **Endpoint:** `PATCH /users/me/password` với `currentPassword` và `newPassword` (tối thiểu 8 ký tự).
- **Mô tả:** Kiểm tra mật khẩu hiện tại, cập nhật mật khẩu và thu hồi refresh token hiện hành.
- **Phân quyền:** Người dùng đã xác thực.

#### USER_GET_ME — Lấy hồ sơ của mình

- **Endpoint:** `GET /users/me`.
- **Mô tả:** Trả hồ sơ của tài khoản hiện tại.
- **Request:**
  - Không có body.
- **Response:**
  - `data` (`UserPublicDTO`):
    - `userId`: `number`.
    - `name`: `string`.
    - `email`: `string`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
- **Phân quyền:** Người dùng đã xác thực; chỉ lấy hồ sơ gắn với identity trong token.

#### USER_GET_BY_ID — Lấy chi tiết người dùng

- **Endpoint:** `GET /users/{userId}`.
- **Mô tả:** Trả hồ sơ của user theo ID.
- **Request:**
  - `path`:
    - `userId`: `number`.
- **Response:**
  - `data` (`UserPublicDTO`):
    - `userId`: `number`.
    - `name`: `string`.
    - `email`: `string`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
- **Phân quyền:** ADMIN hoặc chính user đó.

#### USER_LIST_CLASSES — Liệt kê lớp của một người dùng

- **Endpoint:** `GET /users/{userId}/classes`.
- **Mô tả:** Trả các membership lớp đang hoạt động của user.
- **Request:**
  - `path`:
    - `userId`: `number`.
  - `query` (tùy chọn):
    - `roles`: `UserClassRole | UserClassRole[]` (danh sách có thể phân cách bằng dấu phẩy).
- **Response:**
  - `items`: `UserClassWithPermissionDTO[]`.
  - `items[]`:
    - `data` (`UserClassPublicDTO`):
      - `userClassId`: `number`.
      - `user` (`UserPublicDTO`):
        - `userId`: `number`.
        - `name`: `string`.
        - `email`: `string`.
        - `phone`: `string`.
        - `birthDate`: `string | null` (ISO 8601).
        - `studyPlace`: `string`.
        - `workPlace`: `string`.
        - `role`: `UserRole`.
        - `status`: `UserStatus`.
        - `createdAt`: `string` (ISO 8601).
        - `updatedAt`: `string` (ISO 8601).
        - `deletedAt`: `string | null` (ISO 8601).
      - `class` (`ClassPublicDTO`):
        - `classId`: `number`.
        - `name`: `string`.
        - `status`: `ClassStatus`.
        - `description`: `string`.
        - `schedules`: `Schedule[]`.
        - `schedules[]`:
          - `scheduleId`: `number`.
          - `weekday`: `number`.
          - `startTime`: `string`.
          - `duration`: `number`.
        - `defaultTuition`: `number | null`.
        - `createdAt`: `string` (ISO 8601).
        - `updatedAt`: `string` (ISO 8601).
      - `role`: `UserClassRole`.
      - `enrolledAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `permission` (`Permission`):
      - `canUpdate`: `boolean`.
      - `canDelete`: `boolean`.
- **Phân quyền:** Theo `UserPolicy.getDetail`: ADMIN hoặc chính user đó.

#### USER_CREATE — Tạo người dùng

- **Endpoint:** `POST /users`.
- **Mô tả:** Tạo user; mật khẩu được hash trước khi lưu.
- **Request:**
  - `body` (`CreateUserDTO`):
    - `name`: `string`.
    - `email`: `string`.
    - `password`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
- **Response:**
  - `data` (`UserPublicDTO`):
    - `userId`: `number`.
    - `name`: `string`.
    - `email`: `string`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
- **Phân quyền:** ADMIN.

#### USER_UPDATE — Cập nhật người dùng

- **Endpoint:** `PUT /users/{userId}`.
- **Mô tả:** Cập nhật các trường hồ sơ user; body yêu cầu đủ trường của `UpdateUserDTO`.
- **Request:**
  - `path`:
    - `userId`: `number`.
  - `body` (`UpdateUserDTO`):
    - `name`: `string`.
    - `email`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
- **Response:**
  - `data` (`UserPublicDTO`):
    - `userId`: `number`.
    - `name`: `string`.
    - `email`: `string`.
    - `phone`: `string`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
- **Phân quyền:** ADMIN hoặc chính user đó.

#### USER_DELETE — Xóa người dùng

- **Endpoint:** `DELETE /users/{userId}`.
- **Mô tả:** Xóa user theo ID.
- **Request:**
  - `path`:
    - `userId`: `number`.
- **Response:**
  - Không có body (`204 No Content`).
- **Phân quyền:** ADMIN; không cho phép xóa chính tài khoản đang đăng nhập.

#### CLASS_LIST — Liệt kê lớp

- **Endpoint:** `GET /classes`.
- **Mô tả:** Liệt kê các lớp caller được phép truy cập.
- **Request:**
  - Không có body.
- **Response:**
  - `items`: `ClassWithPermissionDTO[]`.
  - `items[]`:
    - `data` (`ClassPublicDTO`):
      - `classId`: `number`.
      - `name`: `string`.
      - `status`: `ClassStatus`.
      - `description`: `string`.
      - `schedules`: `Schedule[]`.
      - `schedules[]`:
        - `scheduleId`: `number`.
        - `weekday`: `number`.
        - `startTime`: `string`.
        - `duration`: `number`.
      - `defaultTuition`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
    - `permission` (`Permission`):
      - `canUpdate`: `boolean`.
      - `canDelete`: `boolean`.
      - `canGet`: `boolean`.
      - `canCreateUserClass`: `boolean`.
      - `canCreateSession`: `boolean`.
- **Phân quyền:** ADMIN xem mọi lớp; các role khác xem lớp được phép theo membership và quan hệ teacher/assistant hiện tại.

#### CLASS_GET_BY_ID — Lấy chi tiết lớp

- **Endpoint:** `GET /classes/{classId}`.
- **Mô tả:** Lấy lớp theo ID.
- **Request:**
  - `path`:
    - `classId`: `number`.
- **Response:**
  - `data` (`ClassPublicDTO`):
    - `classId`: `number`.
    - `name`: `string`.
    - `status`: `ClassStatus`.
    - `description`: `string`.
    - `schedules`: `Schedule[]`.
    - `schedules[]`:
      - `scheduleId`: `number`.
      - `weekday`: `number`.
      - `startTime`: `string`.
      - `duration`: `number`.
    - `defaultTuition`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canCreateUserClass`: `boolean`.
    - `canCreateSession`: `boolean`.
- **Phân quyền:** ADMIN hoặc user có quyền truy cập lớp theo danh sách lớp được phép.

#### CLASS_LIST_USERS — Liệt kê thành viên của lớp

- **Endpoint:** `GET /classes/{classId}/users`.
- **Mô tả:** Lấy membership đang hoạt động trong lớp; có thể lọc theo role.
- **Request:**
  - `path`:
    - `classId`: `number`.
  - `query` (tùy chọn):
    - `roles`: `UserClassRole | UserClassRole[]`.
- **Response:**
  - `items`: `UserClassWithPermissionDTO[]`.
  - `items[]`:
    - `data` (`UserClassPublicDTO`):
      - `userClassId`: `number`.
      - `user` (`UserPublicDTO`):
        - `userId`: `number`.
        - `name`: `string`.
        - `email`: `string | undefined`.
        - `phone`: `string | undefined`.
        - `birthDate`: `string | null` (ISO 8601).
        - `studyPlace`: `string`.
        - `workPlace`: `string`.
        - `role`: `UserRole`.
        - `status`: `UserStatus`.
        - `createdAt`: `string` (ISO 8601).
        - `updatedAt`: `string` (ISO 8601).
        - `deletedAt`: `string | null` (ISO 8601).
      - `class` (`ClassPublicDTO`):
        - `classId`: `number`.
        - `name`: `string`.
        - `status`: `ClassStatus`.
        - `description`: `string`.
        - `schedules`: `Schedule[]`.
        - `schedules[]`:
          - `scheduleId`: `number`.
          - `weekday`: `number`.
          - `startTime`: `string`.
          - `duration`: `number`.
        - `defaultTuition`: `number | null`.
        - `createdAt`: `string` (ISO 8601).
        - `updatedAt`: `string` (ISO 8601).
      - `role`: `UserClassRole`.
      - `enrolledAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `permission` (`Permission`):
      - `canUpdate`: `boolean`.
      - `canDelete`: `boolean`.
      - `canGet`: `boolean`.
      - `canGetUser`: `boolean`.
      - `canGetClass`: `boolean`.
- **Phân quyền:** Caller phải có quyền truy cập lớp.

#### CLASS_LIST_SESSIONS — Liệt kê buổi học của lớp

- **Endpoint:** `GET /classes/{classId}/sessions`.
- **Mô tả:** Lấy các buổi học của lớp.
- **Request:**
  - `path`:
    - `classId`: `number`.
- **Response:**
  - `items`: `SessionWithPermissionDTO[]`.
  - `items[]`:
    - `data` (`SessionPublicDTO`):
      - `sessionId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `startTime`: `string | null` (ISO 8601).
      - `duration`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `class`:
        - `classId`: `number`.
        - `name`: `string`.
      - `templateSession` (`object | null`):
        - `templateSessionId`: `number`.
        - `name`: `string`.
        - `description`: `string | null`.
    - `permission` (`Permission`):
      - `canUpdate`: `boolean`.
      - `canDelete`: `boolean`.
      - `canGet`: `boolean`.
      - `canManageAttendance`: `boolean`.
- **Phân quyền:** Cần đăng nhập; response gắn các cờ quyền quản lý session tương ứng.

#### CLASS_EXPORT_SESSIONS — Xuất buổi học của lớp

- **Endpoint:** `GET /classes/{classId}/sessions/export`.
- **Query:** `search` lọc theo tên; có thể truyền cặp `startTimeFrom` / `startTimeTo` (ISO 8601, khoảng thời gian đầu bao gồm và cuối không bao gồm), hoặc `unassigned=true` để chỉ xuất buổi chưa xếp lịch.
- **Response:** Tệp Excel `.xlsx` chứa các buổi học sau khi lọc.
- **Phân quyền:** Người dùng phải có quyền xem danh sách buổi học của lớp.

#### CLASS_BULK_DELETE_SESSIONS — Xóa nhiều buổi học

- **Endpoint:** `PATCH /classes/{classId}/sessions/bulk/delete`.
- **Request body:** `{ "sessionIds": ["<uuid>"] }`, từ 1 đến 500 ID.
- **Response:** `{ "deleted": number }`; chỉ xóa mềm các buổi thuộc lớp đang xét.
- **Phân quyền:** ADMIN hoặc người có UserClass `TEACHER` gắn trực tiếp với lớp.

#### CLASS_CREATE — Tạo lớp

- **Endpoint:** `POST /classes`.
- **Mô tả:** Tạo lớp mới.
- **Request:**
  - `body` (`CreateClassDTO`):
    - `status`: `ClassStatus`.
    - `name`: `string`.
    - `description`: `string`.
    - `defaultTuition`: `number | null`.
- **Response:**
  - `data` (`ClassPublicDTO`):
    - `classId`: `number`.
    - `name`: `string`.
    - `status`: `ClassStatus`.
    - `description`: `string`.
    - `schedules`: `Schedule[]`.
    - `schedules[]`:
      - `scheduleId`: `number`.
      - `weekday`: `number`.
      - `startTime`: `string`.
      - `duration`: `number`.
    - `defaultTuition`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canCreateUserClass`: `boolean`.
    - `canCreateSession`: `boolean`.
- **Phân quyền:** ADMIN.

#### CLASS_UPDATE — Cập nhật lớp

- **Endpoint:** `PUT /classes/{classId}`.
- **Mô tả:** Cập nhật thông tin lớp.
- **Request:**
  - `path`:
    - `classId`: `number`.
  - `body` (`UpdateClassDTO`):
    - `status`: `ClassStatus`.
    - `name`: `string`.
    - `description`: `string`.
    - `defaultTuition`: `number | null`.
- **Response:**
  - `data` (`ClassPublicDTO`):
    - `classId`: `number`.
    - `name`: `string`.
    - `status`: `ClassStatus`.
    - `description`: `string`.
    - `schedules`: `Schedule[]`.
    - `schedules[]`:
      - `scheduleId`: `number`.
      - `weekday`: `number`.
      - `startTime`: `string`.
      - `duration`: `number`.
    - `defaultTuition`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canCreateUserClass`: `boolean`.
    - `canCreateSession`: `boolean`.
- **Phân quyền:** ADMIN hoặc TEACHER thuộc lớp.

#### CLASS_DELETE — Xóa lớp

- **Endpoint:** `DELETE /classes/{classId}`.
- **Mô tả:** Đánh dấu lớp đã xóa.
- **Request:**
  - `path`:
    - `classId`: `number`.
- **Response:**
  - Không có body (`204 No Content`).
- **Phân quyền:** ADMIN.

#### USER_CLASS_GET_BY_ID — Lấy membership

- **Endpoint:** `GET /user-classes/{userClassId}`.
- **Mô tả:** Lấy chi tiết membership.
- **Request:**
  - `path`:
    - `userClassId`: `number`.
- **Response:**
  - `data` (`UserClassPublicDTO`):
    - `userClassId`: `number`.
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `class` (`ClassPublicDTO`):
      - `classId`: `number`.
      - `name`: `string`.
      - `status`: `ClassStatus`.
      - `description`: `string`.
      - `schedules`: `Schedule[]`.
      - `schedules[]`:
        - `scheduleId`: `number`.
        - `weekday`: `number`.
        - `startTime`: `string`.
        - `duration`: `number`.
      - `defaultTuition`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
    - `role`: `UserClassRole`.
    - `enrolledAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canGetUser`: `boolean`.
    - `canGetClass`: `boolean`.
- **Phân quyền:** ADMIN, TEACHER/TEACHER_ASSISTANT của lớp, hoặc user được gắn với membership (sau khi thỏa policy truy cập lớp).

#### USER_CLASS_LIST_ATTENDANCE — Lấy điểm danh của membership

- **Endpoint:** `GET /user-classes/{userClassId}/attendance`.
- **Mô tả:** Lấy lịch sử điểm danh của user trong các session thuộc lớp đó.
- **Request:**
  - `path`:
    - `userClassId`: `number`.
- **Response:**
  - `items`: `AttendancePublicDTO[]`.
  - `items[]` (`AttendancePublicDTO`):
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `session` (`SessionPublicDTO`):
      - `sessionId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `startTime`: `string | null` (ISO 8601).
      - `duration`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `class`:
        - `classId`: `number`.
        - `name`: `string`.
      - `templateSession` (`object | null`):
        - `templateSessionId`: `number`.
        - `name`: `string`.
        - `description`: `string | null`.
    - `status`: `PRESENT | ABSENT | NOT_TAKEN`.
    - `note`: `string`.
- **Phân quyền:** Theo policy xem membership; ADMIN, teacher/assistant trong lớp, hoặc chính user đó.

#### USER_CLASS_CREATE — Tạo membership lớp

- **Endpoint:** `POST /user-classes`.
- **Mô tả:** Thêm user vào lớp với role và ngày bắt đầu enrollment.
- **Request:**
  - `body` (`CreateUserClassDTO`):
    - `userId`: `number`.
    - `classId`: `number`.
    - `role`: `UserClassRole`.
    - `enrolledAt`: `string` (ISO 8601).
- **Response:**
  - `data` (`UserClassPublicDTO`):
    - `userClassId`: `number`.
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `class` (`ClassPublicDTO`):
      - `classId`: `number`.
      - `name`: `string`.
      - `status`: `ClassStatus`.
      - `description`: `string`.
      - `schedules`: `Schedule[]`.
      - `schedules[]`:
        - `scheduleId`: `number`.
        - `weekday`: `number`.
        - `startTime`: `string`.
        - `duration`: `number`.
      - `defaultTuition`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
    - `role`: `UserClassRole`.
    - `enrolledAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
- **Phân quyền:** ADMIN hoặc TEACHER của lớp đích.

#### USER_CLASS_UPDATE — Cập nhật membership

- **Endpoint:** `PUT /user-classes/{userClassId}`.
- **Mô tả:** Cập nhật role hoặc ngày enrollment.
- **Request:**
  - `path`:
    - `userClassId`: `number`.
  - `body` (`UpdateUserClassDTO`):
    - `role`: `UserClassRole`.
    - `enrolledAt`: `string` (ISO 8601).
- **Response:**
  - `data` (`UserClassPublicDTO`):
    - `userClassId`: `number`.
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `class` (`ClassPublicDTO`):
      - `classId`: `number`.
      - `name`: `string`.
      - `status`: `ClassStatus`.
      - `description`: `string`.
      - `schedules`: `Schedule[]`.
      - `schedules[]`:
        - `scheduleId`: `number`.
        - `weekday`: `number`.
        - `startTime`: `string`.
        - `duration`: `number`.
      - `defaultTuition`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
    - `role`: `UserClassRole`.
    - `enrolledAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
- **Phân quyền:** ADMIN hoặc TEACHER được policy cho phép quản lý membership.

#### USER_CLASS_DELETE — Xóa membership

- **Endpoint:** `DELETE /user-classes/{userClassId}`.
- **Mô tả:** Đánh dấu membership đã xóa.
- **Request:**
  - `path`:
    - `userClassId`: `number`.
- **Response:**
  - Không có body (`204 No Content`).
- **Phân quyền:** ADMIN hoặc TEACHER được policy cho phép quản lý membership.

### 2.3 Buổi học, nội dung và hoạt động học tập

#### SESSION_GET_BY_ID — Lấy chi tiết buổi học

- **Endpoint:** `GET /sessions/{sessionId}`.
- **Mô tả:** Lấy session theo ID.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
- **Response:**
  - `data` (`SessionPublicDTO`):
    - `sessionId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `startTime`: `string | null` (ISO 8601).
    - `duration`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `class`:
      - `classId`: `number`.
      - `name`: `string`.
    - `templateSession` (`object | null`):
      - `templateSessionId`: `number`.
      - `name`: `string`.
      - `description`: `string | null`.
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canManageAttendance`: `boolean`.
- **Phân quyền:** ADMIN hoặc user có quyền truy cập lớp chứa session.

> Route `GET /sessions/` cũng đang đăng ký cùng controller, nhưng controller đọc `sessionId`; do đó endpoint danh sách không có ID không có response danh sách hợp lệ trong implementation hiện tại.

#### SESSION_CREATE — Tạo buổi học

- **Endpoint:** `POST /sessions`.
- **Mô tả:** Tạo session trong lớp.
- **Request:**
  - `body` (`CreateSessionDTO`):
    - `templateSessionId`: `number | null`.
    - `classId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `startTime`: `string | null` (ISO 8601).
    - `duration`: `number | null`.
- **Response:**
  - `data` (`SessionPublicDTO`):
    - `sessionId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `startTime`: `string | null` (ISO 8601).
    - `duration`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `class`:
      - `classId`: `number`.
      - `name`: `string`.
    - `templateSession` (`object | null`):
      - `templateSessionId`: `number`.
      - `name`: `string`.
      - `description`: `string | null`.
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canManageAttendance`: `boolean`.
- **Phân quyền:** ADMIN hoặc TEACHER của lớp trong request.

#### SESSION_UPDATE — Cập nhật buổi học

- **Endpoint:** `PUT /sessions/{sessionId}`.
- **Mô tả:** Cập nhật thông tin session.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
  - `body` (`UpdateSessionDTO`):
    - `templateSessionId`: `number | null`.
    - `classId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `startTime`: `string | null` (ISO 8601).
    - `duration`: `number | null`.
- **Response:**
  - `data` (`SessionPublicDTO`):
    - `sessionId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `startTime`: `string | null` (ISO 8601).
    - `duration`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `class`:
      - `classId`: `number`.
      - `name`: `string`.
    - `templateSession` (`object | null`):
      - `templateSessionId`: `number`.
      - `name`: `string`.
      - `description`: `string | null`.
  - `permission` (`Permission`):
    - `canUpdate`: `boolean`.
    - `canDelete`: `boolean`.
    - `canGet`: `boolean`.
    - `canManageAttendance`: `boolean`.
- **Phân quyền:** ADMIN hoặc TEACHER quản lý session.

#### SESSION_DELETE — Xóa buổi học

- **Endpoint:** `DELETE /sessions/{sessionId}`.
- **Mô tả:** Đánh dấu session đã xóa.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
- **Response:**
  - `sessionId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `startTime`: `string | null` (ISO 8601).
  - `duration`: `number | null`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `class`:
    - `classId`: `number`.
    - `name`: `string`.
  - `templateSession` (`object | null`):
    - `templateSessionId`: `number`.
    - `name`: `string`.
    - `description`: `string | null`.
- **Phân quyền:** ADMIN hoặc TEACHER quản lý session.

#### SESSION_LIST_CONTENTS — Liệt kê nội dung trong buổi học

- **Endpoint:** `GET /sessions/{sessionId}/contents`.
- **Mô tả:** Lấy nội dung gắn trực tiếp với session và nội dung từ template session (nếu có).
- **Request:**
  - `path`:
    - `sessionId`: `number`.
- **Response:**
  - `items`: `ContentWithPermissionDTO[]`.
  - `items[]`:
    - `data` (`ContentPublicDTO`):
      - `contentId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `deadline`: `string | null` (ISO 8601).
      - `requiredScore`: `number | null`.
      - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
      - `contentFiles`: `ContentFilePublicDTO[]`.
      - `contentFiles[]`:
        - `file` (`FilePublicDTO`):
          - `fileId`: `number`.
          - `filename`: `string`.
          - `filetype`: `FILE | LINK`.
          - `filesize`: `number | null`.
          - `url`: `string`.
          - `uploadedAt`: `string` (ISO 8601).
        - `role`: `LESSON | CORRECTION | SUBMISSION`.
    - `permission` (`Permission`):
      - `canUpdate`: `boolean`.
      - `canDelete`: `boolean`.
      - `canManageTaskResult`: `boolean`.
- **Phân quyền:** ADMIN hoặc user có quyền xem session.

#### SESSION_LIST_ATTENDANCE — Lấy điểm danh của buổi học

- **Endpoint:** `GET /sessions/{sessionId}/attendance`.
- **Mô tả:** Lấy danh sách bản ghi điểm danh hiện có của session.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
- **Response:**
  - `items`: `AttendancePublicDTO[]`.
  - `items[]` (`AttendancePublicDTO`):
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `session` (`SessionPublicDTO`):
      - `sessionId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `startTime`: `string | null` (ISO 8601).
      - `duration`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `class`:
        - `classId`: `number`.
        - `name`: `string`.
      - `templateSession` (`object | null`):
        - `templateSessionId`: `number`.
        - `name`: `string`.
        - `description`: `string | null`.
    - `status`: `PRESENT | ABSENT | NOT_TAKEN`.
    - `note`: `string`.
- **Phân quyền:** ADMIN hoặc user có quyền xem session/lớp.

#### SESSION_ENSURE_ATTENDANCE — Khởi tạo điểm danh

- **Endpoint:** `POST /sessions/{sessionId}/attendance/ensure`.
- **Mô tả:** Đồng bộ bản ghi điểm danh với các học viên được enrollment tại thời điểm bắt đầu session; trạng thái mới là `NOT_TAKEN`.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
- **Response:**
  - `items`: `AttendancePublicDTO[]`.
  - `items[]` (`AttendancePublicDTO`):
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `session` (`SessionPublicDTO`):
      - `sessionId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `startTime`: `string | null` (ISO 8601).
      - `duration`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `class`:
        - `classId`: `number`.
        - `name`: `string`.
      - `templateSession` (`object | null`):
        - `templateSessionId`: `number`.
        - `name`: `string`.
        - `description`: `string | null`.
    - `status`: `PRESENT | ABSENT | NOT_TAKEN`.
    - `note`: `string`.
- **Phân quyền:** ADMIN, TEACHER hoặc TEACHER_ASSISTANT có quyền quản lý điểm danh session.

#### SESSION_UPDATE_ATTENDANCE — Cập nhật điểm danh

- **Endpoint:** `PUT /sessions/{sessionId}/users/{userId}/attendance`.
- **Mô tả:** Cập nhật trạng thái và ghi chú điểm danh.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
    - `userId`: `number`.
  - `body` (`UpdateAttendanceDTO`):
    - `status`: `PRESENT | ABSENT | NOT_TAKEN`.
    - `note`: `string`.
- **Response** (`AttendancePublicDTO`):
  - `user` (`UserPublicDTO`):
    - `userId`: `number`.
    - `name`: `string`.
    - `email`: `string | undefined`.
    - `phone`: `string | undefined`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
  - `session` (`SessionPublicDTO`):
    - `sessionId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `startTime`: `string | null` (ISO 8601).
    - `duration`: `number | null`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `class`:
      - `classId`: `number`.
      - `name`: `string`.
    - `templateSession` (`object | null`):
      - `templateSessionId`: `number`.
      - `name`: `string`.
      - `description`: `string | null`.
  - `status`: `PRESENT | ABSENT | NOT_TAKEN`.
  - `note`: `string`.
- **Phân quyền:** ADMIN, TEACHER hoặc TEACHER_ASSISTANT có quyền quản lý điểm danh session.

#### SESSION_LIST_TASK_RESULTS — Lấy kết quả bài tập trong session

- **Endpoint:** `GET /sessions/{sessionId}/contents/{contentId}/task-result`.
- **Mô tả:** Lấy kết quả của học viên đủ điều kiện enrollment cho content trong session.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
    - `contentId`: `number`.
- **Response:**
  - `items`: `TaskResultPublicDTO[]`.
  - `items[]` (`TaskResultPublicDTO`):
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `content` (`ContentPublicDTO`):
      - `contentId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `deadline`: `string | null` (ISO 8601).
      - `requiredScore`: `number | null`.
      - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
      - `contentFiles`: `ContentFilePublicDTO[]`.
      - `contentFiles[]`:
        - `file` (`FilePublicDTO`):
          - `fileId`: `number`.
          - `filename`: `string`.
          - `filetype`: `FILE | LINK`.
          - `filesize`: `number | null`.
          - `url`: `string`.
          - `uploadedAt`: `string` (ISO 8601).
        - `role`: `LESSON | CORRECTION | SUBMISSION`.
    - `score`: `number | null`.
    - `status`: `COMPLETED | PENDING | OVERDUE | NOT_TAKEN`.
    - `reviews`: `string`.
- **Phân quyền:** ADMIN hoặc user có quyền xem session; kiểm tra session-content tồn tại.

#### SESSION_ENSURE_TASK_RESULTS — Khởi tạo kết quả bài tập

- **Endpoint:** `POST /sessions/{sessionId}/contents/{contentId}/task-result/ensure`.
- **Mô tả:** Đồng bộ bản ghi task result của các học viên đủ điều kiện enrollment; trạng thái mới là `NOT_TAKEN`.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
    - `contentId`: `number`.
- **Response:**
  - `items`: `TaskResultPublicDTO[]`.
  - `items[]` (`TaskResultPublicDTO`):
    - `user` (`UserPublicDTO`):
      - `userId`: `number`.
      - `name`: `string`.
      - `email`: `string | undefined`.
      - `phone`: `string | undefined`.
      - `birthDate`: `string | null` (ISO 8601).
      - `studyPlace`: `string`.
      - `workPlace`: `string`.
      - `role`: `UserRole`.
      - `status`: `UserStatus`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
    - `content` (`ContentPublicDTO`):
      - `contentId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `deadline`: `string | null` (ISO 8601).
      - `requiredScore`: `number | null`.
      - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
      - `contentFiles`: `ContentFilePublicDTO[]`.
      - `contentFiles[]`:
        - `file` (`FilePublicDTO`):
          - `fileId`: `number`.
          - `filename`: `string`.
          - `filetype`: `FILE | LINK`.
          - `filesize`: `number | null`.
          - `url`: `string`.
          - `uploadedAt`: `string` (ISO 8601).
        - `role`: `LESSON | CORRECTION | SUBMISSION`.
    - `score`: `number | null`.
    - `status`: `COMPLETED | PENDING | OVERDUE | NOT_TAKEN`.
    - `reviews`: `string`.
- **Phân quyền:** ADMIN, TEACHER hoặc TEACHER_ASSISTANT có quyền quản lý task result của content.

#### CONTENT_CREATE — Tạo nội dung

- **Endpoint:** `POST /contents`.
- **Mô tả:** Tạo content và liên kết các file được gửi trong body.
- **Request** (`CreateContentDTO`):
  - `name`: `string`.
  - `description`: `string`.
  - `deadline`: `string | null` (ISO 8601).
  - `requiredScore`: `number | null`.
  - `type`: `ContentType`.
  - `contentFiles`: `ContentFileDTO[]`.
  - `contentFiles[]`:
    - `file` (`FilePublicDTO`):
      - `fileId`: `number`.
      - `filename`: `string`.
      - `filetype`: `FILE | LINK`.
      - `filesize`: `number | null`.
      - `url`: `string`.
      - `uploadedAt`: `string` (ISO 8601).
    - `role`: `ContentFileRole`.
- **Response** (`ContentPublicDTO`):
  - `contentId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `deadline`: `string | null` (ISO 8601).
  - `requiredScore`: `number | null`.
  - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
  - `contentFiles`: `ContentFilePublicDTO[]`.
  - `contentFiles[]`:
    - `file` (`FilePublicDTO`):
      - `fileId`: `number`.
      - `filename`: `string`.
      - `filetype`: `FILE | LINK`.
      - `filesize`: `number | null`.
      - `url`: `string`.
      - `uploadedAt`: `string` (ISO 8601).
    - `role`: `LESSON | CORRECTION | SUBMISSION`.
- **Phân quyền:** ADMIN hoặc TEACHER.

#### CONTENT_UPDATE — Cập nhật nội dung

- **Endpoint:** `PUT /contents/{contentId}`.
- **Mô tả:** Cập nhật content và thay thế danh sách liên kết file.
- **Request:**
  - `path`:
    - `contentId`: `number`.
  - `body` (`UpdateContentDTO`):
    - `name`: `string`.
    - `description`: `string`.
    - `deadline`: `string | null` (ISO 8601).
    - `requiredScore`: `number | null`.
    - `type`: `ContentType`.
    - `contentFiles`: `ContentFileDTO[]`.
    - `contentFiles[]`:
      - `file` (`FilePublicDTO`):
        - `fileId`: `number`.
        - `filename`: `string`.
        - `filetype`: `FILE | LINK`.
        - `filesize`: `number | null`.
        - `url`: `string`.
        - `uploadedAt`: `string` (ISO 8601).
      - `role`: `ContentFileRole`.
- **Response** (`ContentPublicDTO`):
  - `contentId`: `number`.
  - `name`: `string`.
  - `description`: `string`.
  - `deadline`: `string | null` (ISO 8601).
  - `requiredScore`: `number | null`.
  - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
  - `createdAt`: `string` (ISO 8601).
  - `updatedAt`: `string` (ISO 8601).
  - `deletedAt`: `string | null` (ISO 8601).
  - `contentFiles`: `ContentFilePublicDTO[]`.
  - `contentFiles[]`:
    - `file` (`FilePublicDTO`):
      - `fileId`: `number`.
      - `filename`: `string`.
      - `filetype`: `FILE | LINK`.
      - `filesize`: `number | null`.
      - `url`: `string`.
      - `uploadedAt`: `string` (ISO 8601).
    - `role`: `LESSON | CORRECTION | SUBMISSION`.
- **Phân quyền:** ADMIN hoặc TEACHER quản lý content trong lớp liên quan.

#### CONTENT_FILE_CREATE — Thêm tài nguyên vào nội dung

- **Endpoint:** `POST /contents/{contentId}/files`.
- **Request body:** `fileId` và `role` (`LESSON | CORRECTION | SUBMISSION`).
- **Response:** Bản ghi liên kết gồm `contentId`, `file`, `role`.
- **Phân quyền:** ADMIN hoặc người dùng ACTIVE có UserClass ACTIVE với role TEACHER trong lớp chứa nội dung.

#### CONTENT_FILE_DELETE — Gỡ tài nguyên khỏi nội dung

- **Endpoint:** `DELETE /contents/{contentId}/files/{fileId}`.
- **Response:** `204 No Content`. Chỉ gỡ liên kết khỏi nội dung; không xóa tệp gốc.
- **Phân quyền:** ADMIN hoặc người dùng ACTIVE có UserClass ACTIVE với role TEACHER trong lớp chứa nội dung.

#### CONTENT_UPDATE_TASK_RESULT — Cập nhật kết quả bài tập

- **Endpoint:** `PUT /contents/{contentId}/users/{userId}/task-result`.
- **Mô tả:** Cập nhật kết quả của một user cho content.
- **Request:**
  - `path`:
    - `contentId`: `number`.
    - `userId`: `number`.
  - `body` (`UpdateTaskResultDTO`):
    - `score`: `number | null`.
    - `status`: `COMPLETED | PENDING | OVERDUE | NOT_TAKEN`.
    - `reviews`: `string`.
- **Response** (`TaskResultPublicDTO`):
  - `user` (`UserPublicDTO`):
    - `userId`: `number`.
    - `name`: `string`.
    - `email`: `string | undefined`.
    - `phone`: `string | undefined`.
    - `birthDate`: `string | null` (ISO 8601).
    - `studyPlace`: `string`.
    - `workPlace`: `string`.
    - `role`: `UserRole`.
    - `status`: `UserStatus`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
  - `content` (`ContentPublicDTO`):
    - `contentId`: `number`.
    - `name`: `string`.
    - `description`: `string`.
    - `deadline`: `string | null` (ISO 8601).
    - `requiredScore`: `number | null`.
    - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
    - `createdAt`: `string` (ISO 8601).
    - `updatedAt`: `string` (ISO 8601).
    - `deletedAt`: `string | null` (ISO 8601).
    - `contentFiles`: `ContentFilePublicDTO[]`.
    - `contentFiles[]`:
      - `file` (`FilePublicDTO`):
        - `fileId`: `number`.
        - `filename`: `string`.
        - `filetype`: `FILE | LINK`.
        - `filesize`: `number | null`.
        - `url`: `string`.
        - `uploadedAt`: `string` (ISO 8601).
      - `role`: `LESSON | CORRECTION | SUBMISSION`.
  - `score`: `number | null`.
  - `status`: `COMPLETED | PENDING | OVERDUE | NOT_TAKEN`.
  - `reviews`: `string`.
- **Phân quyền:** ADMIN, TEACHER hoặc TEACHER_ASSISTANT có quyền quản lý task result của content.

#### SESSION_CONTENT_CREATE — Gắn nội dung vào buổi học

- **Endpoint:** `POST /session-contents`.
- **Mô tả:** Tạo liên kết session-content.
- **Request:**
  - `body`:
    - `sessionId`: `number`.
    - `contentId`: `number`.
- **Response:**
  - `data` (`SessionContentPublicDTO`):
    - `session` (`SessionPublicDTO`):
      - `sessionId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `startTime`: `string | null` (ISO 8601).
      - `duration`: `number | null`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `class`:
        - `classId`: `number`.
        - `name`: `string`.
      - `templateSession` (`object | null`):
        - `templateSessionId`: `number`.
        - `name`: `string`.
        - `description`: `string | null`.
    - `content` (`ContentPublicDTO`):
      - `contentId`: `number`.
      - `name`: `string`.
      - `description`: `string`.
      - `deadline`: `string | null` (ISO 8601).
      - `requiredScore`: `number | null`.
      - `type`: `LECTURE_MATERIAL | ASSIGNMENT | HOMEWORK | QUIZ`.
      - `createdAt`: `string` (ISO 8601).
      - `updatedAt`: `string` (ISO 8601).
      - `deletedAt`: `string | null` (ISO 8601).
      - `contentFiles`: `ContentFilePublicDTO[]`.
      - `contentFiles[]`:
        - `file` (`FilePublicDTO`):
          - `fileId`: `number`.
          - `filename`: `string`.
          - `filetype`: `FILE | LINK`.
          - `filesize`: `number | null`.
          - `url`: `string`.
          - `uploadedAt`: `string` (ISO 8601).
        - `role`: `LESSON | CORRECTION | SUBMISSION`.
- **Phân quyền:** ADMIN hoặc TEACHER quản lý session.

#### SESSION_CONTENT_DELETE — Gỡ nội dung khỏi buổi học

- **Endpoint:** `DELETE /session-contents/{sessionId}/{contentId}`.
- **Mô tả:** Xóa liên kết session-content.
- **Request:**
  - `path`:
    - `sessionId`: `number`.
    - `contentId`: `number`.
- **Response:**
  - Không có body (`204 No Content`).
- **Phân quyền:** ADMIN hoặc TEACHER quản lý session.

### 2.4 Tài liệu và liên kết file

#### FILE_UPLOAD — Upload file

- **Endpoint:** `POST /files/upload`.
- **Mô tả:** Upload một file (tối đa 10 MiB) lên RustFS; metadata được lưu trong database.
- **Request:**
  - Content type: `multipart/form-data`.
  - `file`: `File`.
- **Response** (`FilePublicDTO`):
  - `fileId`: `number`.
  - `filename`: `string`.
  - `filetype`: `FILE | LINK`.
  - `filesize`: `number | null`.
  - `url`: `string`.
  - `uploadedAt`: `string` (ISO 8601).
- **Phân quyền:** ADMIN hoặc TEACHER.

#### FILE_DOWNLOAD — Download file

- **Endpoint:** `GET /files/{fileId}/download`.
- **Mô tả:** Tải file từ RustFS qua backend, trả nội dung dạng binary và tên file trong header `Content-Disposition`.
- **Request:**
  - `path`:
    - `fileId`: `number`.
- **Response:**
  - `body`: `binary`.
  - `Content-Disposition`: `attachment; filename=<filename>`.
- **Phân quyền:** Cần Bearer token. Hiện tại service lấy file theo ID nhưng không kiểm tra policy đọc file riêng.

#### FILE_CREATE_LINK — Tạo liên kết file

- **Endpoint:** `POST /files/link`.
- **Mô tả:** Tạo metadata cho một URL ngoài hệ thống.
- **Request:**
  - `body`:
    - `filename`: `string`.
    - `url`: `string`.
- **Response** (`FilePublicDTO`):
  - `fileId`: `number`.
  - `filename`: `string`.
  - `filetype`: `FILE | LINK`.
  - `filesize`: `number | null`.
  - `url`: `string`.
  - `uploadedAt`: `string` (ISO 8601).
- **Phân quyền:** ADMIN hoặc TEACHER.

### Phân quyền hiện tại của hệ thống

- `authenticate` kiểm tra access token trên các route được bảo vệ; token thiếu, sai hoặc hết hạn trả lỗi xác thực.
- ADMIN có quyền quản trị toàn hệ thống theo policy tương ứng.
- USER được cấp thêm quyền theo membership lớp: TEACHER quản lý các lớp/buổi học/nội dung được policy cho phép; TEACHER_ASSISTANT có một số quyền đọc và quản lý điểm danh/task result; STUDENT chủ yếu truy cập dữ liệu lớp, session và dữ liệu cá nhân được policy cho phép.
- Quyền đọc chi tiết user cho phép ADMIN hoặc chính user; quyền tạo user chỉ ADMIN.
- Quyền tạo/xóa lớp chỉ ADMIN; cập nhật lớp dành cho ADMIN hoặc TEACHER thuộc lớp.
- Quyền thêm membership dành cho ADMIN hoặc TEACHER của lớp. Lưu ý: policy cập nhật/xóa hiện kiểm tra role của membership đích có phải `TEACHER` hay không (hoặc caller là ADMIN); không xác minh caller có role TEACHER trong lớp đó.
- Quyền tạo session dành cho ADMIN hoặc TEACHER của lớp; quản lý session dành cho ADMIN hoặc TEACHER; quản lý điểm danh dành cho ADMIN, TEACHER hoặc TEACHER_ASSISTANT.
- Quyền tạo nội dung/file dành cho ADMIN hoặc TEACHER. Quản lý content dành cho ADMIN hoặc TEACHER; task result có thể được quản lý bởi ADMIN, TEACHER hoặc TEACHER_ASSISTANT theo policy content.
- Các cờ `permission` trong response là metadata cho client, không thay thế kiểm tra quyền tại API.
- Một số API phụ thuộc quyền được kiểm tra bên trong service khác được gọi lồng nhau; các policy hiện tại là nguồn chuẩn để xác định quyền thực tế.

## 3. Mã lỗi tổng hợp

Lỗi JSON do middleware xử lý có dạng `{ "error": "<mã hoặc thông báo>" }`. Các mã dưới đây là chuỗi được ném từ source; status thường tương ứng với loại error. Riêng các lỗi `SESSION_CONTENT.FORBIDDEN_*` hiện được ném bằng `Error` thường nên middleware trả HTTP 500 thay vì 403.

| Mã lỗi | Ý nghĩa |
|---|---|
| `CLASS.FORBIDDEN_CREATE` | Không có quyền tạo lớp. |
| `CLASS.FORBIDDEN_DELETE` | Không có quyền xóa lớp. |
| `CLASS.FORBIDDEN_GET` | Không có quyền xem lớp. |
| `CLASS.FORBIDDEN_UPDATE` | Không có quyền cập nhật lớp. |
| `CLASS.NOT_FOUND` | Không tìm thấy lớp. |
| `CONTENT.FORBIDDEN_CREATE` | Không có quyền tạo nội dung. |
| `CONTENT.FORBIDDEN_UPDATE` | Không có quyền cập nhật nội dung. |
| `FILE.FILENAME_AND_URL_REQUIRED` | Thiếu tên file hoặc URL khi tạo link. |
| `FILE.FILE_REQUIRED` | Request upload không có field file hợp lệ. |
| `FILE.FORBIDDEN_CREATE` | Không có quyền upload file hoặc tạo link. |
| `FILE.NOT_FOUND` | Không tìm thấy file. |
| `SESSION.FORBIDDEN_ATTENDANCE_MANAGE` | Không có quyền quản lý điểm danh. |
| `SESSION.FORBIDDEN_CREATE` | Không có quyền tạo session. |
| `SESSION.FORBIDDEN_DELETE` | Không có quyền xóa session. |
| `SESSION.FORBIDDEN_GET` | Không có quyền xem session. |
| `SESSION.FORBIDDEN_UPDATE` | Không có quyền cập nhật session. |
| `SESSION.NOT_FOUND` | Không tìm thấy session. |
| `SESSION.START_TIME_NOT_SET` | Chưa đặt thời gian bắt đầu session nên không thể đồng bộ điểm danh/kết quả. |
| `SESSION_CONTENT.FORBIDDEN_CREATE` | Không có quyền gắn content vào session. |
| `SESSION_CONTENT.FORBIDDEN_DELETE` | Không có quyền gỡ content khỏi session. |
| `SESSION_CONTENT.FORBIDDEN_GET` | Không có quyền xem liên kết session-content. |
| `SESSION_CONTENT.NOT_FOUND` | Không tìm thấy liên kết session-content. |
| `TASK_RESULT.FORBIDDEN_MANAGE` | Không có quyền quản lý kết quả bài tập. |
| `USER.FORBIDDEN_CREATE` | Không có quyền tạo user. |
| `USER.FORBIDDEN_DELETE` | Không có quyền xóa user. |
| `USER.FORBIDDEN_GET_DETAIL` | Không có quyền xem chi tiết user. |
| `USER.FORBIDDEN_UPDATE` | Không có quyền cập nhật user. |
| `USER.NOT_FOUND` | Không tìm thấy user. |
| `USER_CLASS.FORBIDDEN_CREATE` | Không có quyền tạo membership. |
| `USER_CLASS.FORBIDDEN_DELETE` | Không có quyền xóa membership. |
| `USER_CLASS.FORBIDDEN_GET` | Không có quyền xem membership. |
| `USER_CLASS.FORBIDDEN_UPDATE` | Không có quyền cập nhật membership. |
| `USER_CLASS.NOT_FOUND` | Không tìm thấy membership. |
| `Unauthorized` | Thiếu Bearer token hoặc token không hợp lệ/hết hạn; HTTP 401. |
| `Invalid or expired token` | Access token không hợp lệ hoặc hết hạn; HTTP 401. |
| `Refresh token is missing` | Không có refresh token; HTTP 401. |
| `Refresh token is invalid or expired` | Refresh token không hợp lệ hoặc hết hạn; HTTP 401. |
| `Refresh token has already been used` | Refresh token đã được xoay hoặc thu hồi; HTTP 401. |
| `Invalid credentials` | Email/mật khẩu không hợp lệ; service hiện ném `Error` thường nên error handler trả `Internal Server Error` (HTTP 500). |
| `Bad Request` | Request không hợp lệ; HTTP 400. |
| `Conflict` | Xung đột dữ liệu hoặc trạng thái; HTTP 409. |
| `Internal Server Error` | Lỗi không thuộc `HttpError`; HTTP 500. |
| `Unknown error` | Giá trị lỗi không xác định; HTTP 500. |
