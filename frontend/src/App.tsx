import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { PageLoader } from "@/components/common/loaders.tsx";
import {
  AppLayout,
  GuestOnly,
  RequireAuth,
  RequireManager,
} from "@/components/layout/app-layout.tsx";
import { ToastProvider } from "@/components/ui/toast.tsx";
import ClubsPage from "@/pages/clubs-page.tsx";
import ClubDetailPage from "@/pages/club-detail-page.tsx";
import EventsPage from "@/pages/events-page.tsx";
import EventDetailPage from "@/pages/event-detail-page.tsx";
import EventFormPage from "@/pages/event-form-page.tsx";
import LoginPage from "@/pages/login-page.tsx";
import ManageEventsPage from "@/pages/manage-events-page.tsx";
import NotFoundPage from "@/pages/not-found-page.tsx";
import PointsPage from "@/pages/points-page.tsx";
import RegisterPage from "@/pages/register-page.tsx";
import TicketsPage from "@/pages/tickets-page.tsx";

// The QR scanner bundle is only downloaded by organizer managers.
const ScanPage = lazy(() => import("@/pages/scan-page.tsx"));

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<EventsPage />} />
          <Route path="clubs" element={<ClubsPage />} />
          <Route path="clubs/:id" element={<ClubDetailPage />} />
          <Route path="events/:id" element={<EventDetailPage />} />

          <Route
            path="login"
            element={
              <GuestOnly>
                <LoginPage />
              </GuestOnly>
            }
          />
          <Route
            path="register"
            element={
              <GuestOnly>
                <RegisterPage />
              </GuestOnly>
            }
          />

          <Route
            path="tickets"
            element={
              <RequireAuth>
                <TicketsPage />
              </RequireAuth>
            }
          />
          <Route
            path="points"
            element={
              <RequireAuth>
                <PointsPage />
              </RequireAuth>
            }
          />
          <Route
            path="scan"
            element={
              <RequireManager>
                <Suspense fallback={<PageLoader label="Đang tải camera…" />}>
                  <ScanPage />
                </Suspense>
              </RequireManager>
            }
          />
          <Route
            path="manage/events"
            element={
              <RequireManager>
                <ManageEventsPage />
              </RequireManager>
            }
          />
          <Route
            path="manage/events/new"
            element={
              <RequireManager>
                <EventFormPage mode="create" />
              </RequireManager>
            }
          />
          <Route
            path="manage/events/:id/edit"
            element={
              <RequireManager>
                <EventFormPage mode="edit" />
              </RequireManager>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
