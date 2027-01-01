# UITivity

Club, event, QR check-in, and training point web app for students and organizers at UIT.

[![Live App](https://img.shields.io/badge/Live_App-uitivity.id.vn-155EEF?style=flat-square)](https://uitivity.id.vn)
[![Swagger API](https://img.shields.io/badge/API_Docs-Swagger_UI-067647?style=flat-square)](https://uitivity.onrender.com/api/docs/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-0EA5E9?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Express 5](https://img.shields.io/badge/Express-5-101828?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)

> **Status:** Live at [uitivity.id.vn](https://uitivity.id.vn). Hosted on Render Free tier; the first request after idle takes ~45s to wake.

[Demo & Screenshots](#demo--screenshots) · [Features](#features) · [Tech Stack](#tech-stack) · [Getting Started](#getting-started) · [Project Structure](#project-structure) · [Course & Team](#course--team)

## Demo & Screenshots

- **Web App:** [uitivity.id.vn](https://uitivity.id.vn)
- **API Docs:** [Swagger UI](https://uitivity.onrender.com/api/docs/)
- **Slides:** [UIT_Presentation_Slides.pdf](./UIT_Presentation_Slides.pdf)

| Role | Email | Password | Actions |
| --- | --- | --- | --- |
| Student | `25520001@gm.uit.edu.vn` | `UitDemo@2026` | Browse events, register or join waitlist, view QR tickets and training points |

Organizer and admin credentials are omitted.

| Events & Calendar | Organizer QR Check-in |
| --- | --- |
| ![Events and Calendar](screenshots/events.jpg) | ![Organizer QR Check-in](screenshots/qr-checkin.jpg) |

## Features

- **Registration & waitlist:** Locks event rows in a Prisma transaction with unique `(user_id, event_id)` to prevent overbooking; cancellations promote the next waitlisted student and issue a QR token.
- **QR check-in & training points:** Issues random QR tokens (`crypto.randomBytes`) for registered tickets; semester points are summed directly from `training_point_logs` to avoid balance drift.
- **Roles & organizers:** Events can belong to individuals, clubs, or departments with role checks (`STUDENT`, `CLUB OFFICER`, `STAFF`, `ADMIN`).
- **Notifications & UI:** Server-Sent Events (SSE) notifications, camera QR scanner, light/dark themes, and mobile layout from `375px`.
- **Validation & tests:** Zod request validation, OpenAPI/Swagger docs, and Jest + Supertest integration tests against a dedicated `uitivity_test` MySQL database.

## Tech Stack

| Layer | Technologies | Hosting |
| --- | --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui, React Router, ReactBits | Vercel (`uitivity.id.vn`) |
| Backend | Node.js (>= 22.18), Express 5, TypeScript, Zod, JWT, bcrypt, SSE | Render (Singapore) |
| Database | MySQL 8.4, Prisma 7 | Azure Database for MySQL (TLS) |
| Testing | Jest, Supertest, Swagger UI, Docker Compose | GitHub Actions |

## Getting Started

Requires Node.js >= 22.18 (see [`.nvmrc`](./.nvmrc)) and Docker Compose.

```bash
cp .env.example .env
cp backend/.env.example backend/.env   # set JWT_SECRET (>= 32 chars)
npm install
npm run prisma:generate
npm run db:up                          # start MySQL 8 via Docker Compose
npm run db:migrate                     # apply Prisma migrations
npm run dev                            # API :3000 + Vite :5173
```

### Environment Variables

| File | Variable | Required | Description |
| --- | --- | --- | --- |
| `.env` | `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_PORT` | Yes | Local Docker Compose MySQL credentials |
| `backend/.env` | `DATABASE_URL` | Yes | MySQL connection string |
| `backend/.env` | `JWT_SECRET` | Yes | Signing secret (at least 32 characters) |
| `backend/.env` | `CORS_ORIGIN` | Prod | Allowed frontend origin (no trailing slash) |
| `backend/.env` | `DATABASE_SSL_CA` | Prod | CA cert path or PEM for verified MySQL TLS |
| `backend/.env` | `BLOB_READ_WRITE_TOKEN` | Optional | Vercel Blob token for image uploads |

### Verification

```bash
npm run typecheck   # frontend and backend TypeScript checks
npm run build       # tsc + Vite production build
npm test            # backend Jest/Supertest suite (uitivity_test DB) + frontend tests
```

## Project Structure

- `backend/` — Express 5 API, Prisma schema and migrations, Jest tests
- `frontend/` — React 19 + Vite client
- `docs/` — Architecture notes, ADRs, and API contract
- `docker-compose.yml` — Local MySQL 8 service

## Course & Team

- **Course:** CSBU109 — Database and Web Application Development (BCU × UIT · Term 3)
- **Lecturer:** Dr. Nguyen Thanh Binh
- **Teaching Assistant:** BSc. Nguyen Phan Thao Nguyen
- **Team:**
  - Le Minh Tan — [@onecot](https://github.com/onecot)
  - Vu Hoang Long — [@CoastVu](https://github.com/CoastVu)
