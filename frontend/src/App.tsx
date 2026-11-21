import { Route, Routes } from "react-router-dom";
import {
  AppLayout,
  GuestOnly,
  RequireAuth,
  RequireManager,
} from "@/components/layout/app-layout.tsx";
import { ToastProvider } from "@/components/ui/toast.tsx";
import ComingSoonPage from "@/pages/coming-soon-page.tsx";
import EventsPage from "@/pages/events-page.tsx";
import LoginPage from "@/pages/login-page.tsx";
import NotFoundPage from "@/pages/not-found-page.tsx";
import RegisterPage from "@/pages/register-page.tsx";

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<EventsPage />} />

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
                <ComingSoonPage
                  title="Vé của tôi"
                  description="Vé QR, vị trí danh sách chờ và huỷ đăng ký."
                />
              </RequireAuth>
            }
          />
          <Route
            path="points"
            element={
              <RequireAuth>
                <ComingSoonPage
                  title="Điểm rèn luyện"
                  description="Tổng điểm theo học kỳ và lịch sử sự kiện đã tham gia."
                />
              </RequireAuth>
            }
          />
          <Route
            path="manage"
            element={
              <RequireManager>
                <ComingSoonPage
                  title="Quản lý sự kiện"
                  description="Tạo sự kiện, điểm danh bằng QR và theo dõi người tham gia."
                />
              </RequireManager>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
