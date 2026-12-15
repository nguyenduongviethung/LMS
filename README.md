# LMS – Learning Management System

A full‑stack Learning Management System built with modern web technologies, supporting class management, sessions, attendance, permissions, and file uploads.

---

## ✨ Features

* User management (admin, teacher, student roles)
* Class & enrollment management
* Session scheduling
* Automatic attendance initialization
* Permission‑based access control
* File upload & management
* Session chatbot with Google AI Studio RAG, access-controlled retrieval, and streaming Markdown responses
* JWT authentication with refresh tokens
* Dockerized development environment

---

## 🖼️ Explore the LMS

Take a look at the admin dashboard, user and class management screens, and the AI assistant in a class session.

<div align="center">
  <a href="docs/screenshots/dashboard.jpg"><img src="docs/screenshots/dashboard.jpg" alt="Admin dashboard overview" width="49%" /></a>
  <a href="docs/screenshots/users.jpg"><img src="docs/screenshots/users.jpg" alt="User management list" width="49%" /></a>
</div>
<p align="center"><strong>Dashboard</strong> · <strong>User management</strong></p>

### Classes

<div align="center">
  <a href="docs/screenshots/classes.jpg"><img src="docs/screenshots/classes.jpg" alt="Class management list" width="49%" /></a>
  <a href="docs/screenshots/class-detail.jpg"><img src="docs/screenshots/class-detail.jpg" alt="Class 1 details and sessions" width="49%" /></a>
</div>
<p align="center"><strong>Class list</strong> · <strong>Class 1 and scheduled sessions</strong></p>

### A class session and its chatbot summary

Class 1 – 2026-12 – Session 1 includes an assignment and a quiz. The chatbot screenshot shows the response to “Tóm tắt những nội dung chính của buổi học này.”

<p align="center">
  <a href="docs/screenshots/class-session.jpg"><img src="docs/screenshots/class-session.jpg" alt="Class 1 session details with assignment and quiz" width="90%" /></a>
  <a href="docs/screenshots/chatbot-summary.jpg"><img src="docs/screenshots/chatbot-summary.jpg" alt="Chatbot session summary and referenced topics" width="90%" /></a>
</p>

---

## 🧱 Tech Stack

### Backend

* Node.js + Express
* TypeScript
* Prisma ORM
* PostgreSQL
* RustFS (S3-compatible object storage)
* JWT Authentication

### Chatbot

* Python + FastAPI (private Docker bridge with backend/data services; no host port is published)
* Google AI Studio (Gemini generation and embeddings)
* PostgreSQL-backed session access checks and retrieval from authorized LMS resources

### Frontend

* React (Vite)
* TypeScript
* Tailwind CSS
* Axios

### DevOps

* Docker
* Docker Compose

---

## 📦 Requirements

* Docker
* Docker Compose
* Git

---

## 🚀 Setup

Clone repository:

```bash
git clone https://github.com/nguyenduongviethung/LMS.git
cd LMS
```

Environment configuration:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp chatbot/.env.example chatbot/.env
```

Set `GOOGLE_API_KEY` in `chatbot/.env` using a key from Google AI Studio. Set the same
random `CHATBOT_INTERNAL_SECRET` (at least 32 characters) in both `backend/.env` and
`chatbot/.env`. The chatbot container has no published host port; requests are proxied
through the authenticated LMS API and streamed to the session page.

Start containers:

```bash
docker compose up -d --build
```

---

## 🗄️ Database Setup

### Run migrations

```bash
docker compose exec backend npx prisma migrate deploy
```

### Seed data

The default seed mode is `production`. It creates or updates only the administrator account and requires credentials from environment variables:

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='use-a-strong-password' \
  docker compose exec -e SEED_MODE=production -e ADMIN_EMAIL -e ADMIN_PASSWORD backend npx prisma db seed
```

For a complete local demo dataset, select demo mode:

```bash
docker compose exec -e SEED_MODE=demo backend npx prisma db seed
```

Demo mode creates 5 classes with 10 students each, 12 sessions per class across 3 months, and 3 in-class assignments, 3 homework items, and 3 tests per session. About 70% of each student's assigned tasks are seeded as completed, alongside attendance, reviews, and teaching-assistant support records. It uses the demo accounts below, all with password `123456`. Do not use demo credentials in production.

---

## 🌐 Access Services

| Service       | URL                                            |
| ------------- | ---------------------------------------------- |
| Frontend      | [http://localhost:5173](http://localhost:5173) |
| Backend API   | [http://localhost:3000](http://localhost:3000) |
| RustFS Console | [http://localhost:9001](http://localhost:9001) |
| Prisma Studio | [http://localhost:5555](http://localhost:5555) |

---

## 🔑 Demo Accounts

After running the demo seed, you can login using following accounts:

### Admin
Email: admin@lms.local  
Password: 123456  

### Teachers
Email: teacher1@lms.local → teacher5@lms.local  
Password: 123456  

### Teaching Assistants
Email: ta1@lms.local → ta5@lms.local  
Password: 123456  

### Students
Email: student1@lms.local → student20@lms.local  
Password: 123456  

---

## 📁 Project Structure

```
LMS/
├─ backend/
│  ├─ src/
│  ├─ prisma/
│  ├─ Dockerfile
│  └─ .env
├─ chatbot/
│  ├─ app/
│  ├─ Dockerfile
│  ├─ requirements.txt
│  └─ .env
├─ frontend/
│  ├─ src/
│  ├─ Dockerfile
│  └─ .env
├─ docker-compose.yml
└─ README.md
```

---

## 🔐 Environment Variables

### Backend (.env)

```env
DATABASE_URL=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS=900
JWT_REFRESH_TOKEN_EXPIRES_IN_SECONDS=2592000
CHATBOT_INTERNAL_SECRET=
PORT=3000
STORAGE_ENDPOINT=localhost
STORAGE_PORT=9000
STORAGE_USE_SSL=false
STORAGE_ACCESS_KEY=lmsrustfs
STORAGE_SECRET_KEY=lms-rustfs-secret
STORAGE_BUCKET=lms-files
```

Docker Compose starts RustFS with the local-development credentials above and persists uploaded files in the `rustfs-data` volume. Change these credentials before deploying outside a local development environment. The RustFS Console uses the same credentials.

### Chatbot (.env)

```env
GOOGLE_API_KEY=
DATABASE_URL=postgresql://user:password@db:5432/appdb
CHATBOT_INTERNAL_SECRET=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
```

Use the same random `CHATBOT_INTERNAL_SECRET` (at least 32 characters) in both service
environment files. Keep `GOOGLE_API_KEY` only in `chatbot/.env`. The chatbot retrieves
resources only after checking the signed-in user's current LMS role and active class
membership; it sends the question and only the selected authorized resource excerpts
to Google AI Studio. Keep `DATABASE_URL` aligned with the backend database connection.
PDF, DOCX, TXT, Markdown, CSV, and JSON files are text-extracted; external links are not
fetched.

### Frontend (.env)

```env
VITE_API_URL=http://localhost:3000/api
```

---

## 🧪 Useful Commands

Backend shell:

```bash
docker compose exec backend sh
```

Run Prisma Studio:

```bash
docker compose exec backend npx prisma studio
```

Rebuild containers:

```bash
docker compose up -d --build
```

Stop services:

```bash
docker compose down
```

---

## 📌 Development Notes

* Backend runs in watch mode inside container
* Frontend hot reload supported
* API base path: `/api`
* Auth uses httpOnly refresh token cookies

---

## 🧩 Roadmap

* [ ] Grade management
* [ ] Assignment submission
* [ ] Notifications
* [ ] Real‑time session tracking
* [ ] Mobile responsive improvements

---

## 📄 License

MIT License

---

## 📬 Contact

Author: Nguyễn Dương Việt Hùng  
GitHub: [https://github.com/nguyenduongviethung](https://github.com/nguyenduongviethung)

---

If you find this project useful, consider giving it a ⭐ on GitHub!
