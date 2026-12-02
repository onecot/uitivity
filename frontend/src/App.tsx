import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { PageLoader } from "@/components/common/loaders.tsx";
import {
  AppLayout,
  GuestOnly,
  RequireAdmin,
  RequireAuth,
  RequireManager,
} from "@/components/layout/app-layout.tsx";
import { ToastProvider } from "@/components/ui/toast.tsx";

// Every screen is its own chunk: the first paint only ships the shell, and the
// QR scanner bundle is still downloaded by organizers alone.
const LandingPage = lazy(() => import("@/pages/landing-page.tsx"));
const EventsPage = lazy(() => import("@/pages/events-page.tsx"));
const ClubsPage = lazy(() => import("@/pages/clubs-page.tsx"));
const ClubDetailPage = lazy(() => import("@/pages/club-detail-page.tsx"));
const EventDetailPage = lazy(() => import("@/pages/event-detail-page.tsx"));
const EventFormPage = lazy(() => import("@/pages/event-form-page.tsx"));
const LoginPage = lazy(() => import("@/pages/login-page.tsx"));
const AdminPage = lazy(() => import("@/pages/admin-page.tsx"));
const AdminClubDetailPage = lazy(() => import("@/pages/admin-club-detail-page.tsx"));
const ManageEventsPage = lazy(() => import("@/pages/manage-events-page.tsx"));
const ManageEventDetailPage = lazy(() => import("@/pages/manage-event-detail-page.tsx"));
const NotFoundPage = lazy(() => import("@/pages/not-found-page.tsx"));
const PointsPage = lazy(() => import("@/pages/points-page.tsx"));
const RegisterPage = lazy(() => import("@/pages/register-page.tsx"));
const TicketsPage = lazy(() => import("@/pages/tickets-page.tsx"));
const UiLabPage = import.meta.env.DEV
  ? lazy(() => import("@/pages/labs/ui-lab-page.tsx"))
  : null;
const TopicsPage = lazy(() => import("@/pages/topics-page.tsx"));
const NotificationSettingsPage = lazy(
  () => import("@/pages/notification-settings-page.tsx"),
);
const ProfilePage = lazy(() => import("@/pages/profile-page.tsx"));

export default function App() {
  return (
    <ToastProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          {UiLabPage ? <Route path="lab/ui" element={<UiLabPage />} /> : null}


          <Route element={<AppLayout />}>
            <Route path="events" element={<EventsPage />} />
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
              path="topics"
              element={
                <RequireAuth>
                  <TopicsPage />
                </RequireAuth>
              }
            />
            <Route
              path="settings/notifications"
              element={
                <RequireAuth>
                  <NotificationSettingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="profile"
              element={
                <RequireAuth>
                  <ProfilePage />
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
            <Route path="scan" element={<Navigate to="/manage/events" replace />} />
            <Route
              path="manage/events"
              element={
                <RequireManager>
                  <ManageEventsPage />
                </RequireManager>
              }
            />
            <Route
              path="manage/events/:id"
              element={
                <RequireManager>
                  <ManageEventDetailPage />
                </RequireManager>
              }
            />
            <Route
              path="admin/clubs/:id"
              element={
                <RequireAdmin>
                  <AdminClubDetailPage />
                </RequireAdmin>
              }
            />
            <Route
              path="admin/*"
              element={
                <RequireAdmin>
                  <AdminPage />
                </RequireAdmin>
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
      </Suspense>
    </ToastProvider>
  );
}
