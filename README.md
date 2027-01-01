# UITivity

**A full-stack club, event, QR check-in, and training point platform built for students and organizers at the University of Information Technology (BCU × UIT).**

[![Live App](https://img.shields.io/badge/Live_App-uitivity.id.vn-155EEF?style=flat-square)](https://uitivity.id.vn)
[![Swagger API](https://img.shields.io/badge/API_Docs-Swagger_UI-067647?style=flat-square)](https://uitivity.onrender.com/api/docs/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-0EA5E9?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Express 5](https://img.shields.io/badge/Express-5-101828?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)

---

## Try It Live

- **Web App:** [https://uitivity.id.vn](https://uitivity.id.vn)
- **Swagger API Docs:** [https://uitivity.onrender.com/api/docs/](https://uitivity.onrender.com/api/docs/)
- **Presentation Slides:** [UIT_Presentation_Slides.pdf](./UIT_Presentation_Slides.pdf)

| Role | Email | Password | What to try |
|---|---|---|---|
| **Student** | `25520001@gm.uit.edu.vn` | `UitDemo@2026` | Browse events, register/waitlist, view QR tickets & training points |

*(Organizer & Admin credentials are omitted intentionally. Hosted on Render Free tier — if asleep, the first request takes ~45s to wake.)*

---

## Key Engineering Highlights

- **Concurrency-Safe Registration & Auto-Waitlist:** Enforces unique `(user_id, event_id)` and locks event rows inside a single Prisma database transaction to prevent overbooking; cancellations atomically promote the oldest waitlisted student and issue a QR token.
- **Cryptographic QR Check-in & Derived Points:** Generates unique `crypto.randomBytes` tokens exclusively for `REGISTERED` tickets (`NULL` otherwise). Training points are dynamically aggregated via `SUM(training_point_logs.points)` per academic semester to guarantee zero balance drift.
- **Polymorphic Organizers & RBAC:** Supports events owned by individuals, clubs, or university departments with service-layer XOR invariants and role-based access (`STUDENT`, `CLUB OFFICER`, `STAFF`, `ADMIN`).
- **Real-Time & Responsive UX:** Server-Sent Events (SSE) for live notifications, camera-based QR scanner, Light/Dark theme tokens, and mobile-first layout from `375px` up.
- **Automated Testing & API Contract:** Zod runtime validation on all inputs, OpenAPI/Swagger documentation, and Jest + Supertest integration tests running against an isolated `uitivity_test` MySQL database.

---

## Tech Stack & Cloud Architecture

| Layer | Technologies | Hosting |
|---|---|---|
| **Frontend** | React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui, React Router, ReactBits | Vercel (`uitivity.id.vn`) |
| **Backend API** | Node.js (>= 22.18), Express 5, TypeScript (MVC), Zod, JWT + bcrypt, SSE | Render (Singapore) |
| **Database** | MySQL 8.4, Prisma 7 ORM | Azure Database for MySQL (TLS) |
| **QA & Tooling** | Jest, Supertest, Swagger UI (`swagger-ui-express`), Docker Compose | GitHub PR workflow |

---

## Quick Start (Local Development)

Requires Node.js >= 22.18 (see [`.nvmrc`](./.nvmrc)) and Docker Compose.

```bash
cp .env.example .env
cp backend/.env.example backend/.env   # set JWT_SECRET (>= 32 chars)
npm install
npm run prisma:generate                # generate Prisma client
npm run db:up                          # start MySQL 8 via Docker Compose
npm run db:migrate                     # apply Prisma migrations
npm run dev                            # API :3000 + Vite :5173
```

### Verification Commands

```bash
npm run typecheck   # TypeScript check across frontend & backend
npm run build       # Production build (tsc + Vite)
npm test            # Backend Jest + Supertest suite (uses uitivity_test DB) + frontend helper tests
```

---

## Project Structure

```text
.
├── backend/       # Express 5 MVC API, Prisma schema & migrations, Jest tests
├── frontend/      # React 19 + Vite SPA, shadcn/ui & ReactBits components
├── docs/          # Architecture specs, ADRs, API contract & design guides
└── docker-compose.yml
```

---

## Course & Team

- **Course:** CSBU109 — Database and Web Application Development (BCU × UIT · Year 2, Semester 3)
- **Lecturer:** Dr. Nguyen Thanh Binh
- **Teaching Assistant:** BSc. Nguyen Phan Thao Nguyen
- **Team:**
  - **Le Minh Tan** — [@onecot](https://github.com/onecot)
  - **Vu Hoang Long** — [@CoastVu](https://github.com/CoastVu)
