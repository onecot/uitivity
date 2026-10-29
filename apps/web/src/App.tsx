import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { PlaceholderPage } from './components/PlaceholderPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { ClubsPage } from './pages/ClubsPage'
import { ClubDetailPage } from './pages/ClubDetailPage'
import { EventsPage } from './pages/EventsPage'
import { EventDetailPage } from './pages/EventDetailPage'
import { MyTicketsPage } from './pages/MyTicketsPage'
import { ForbiddenPage, NotFoundPage } from './pages/ErrorPages'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },

      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <PlaceholderPage title="Đăng ký" /> },

      { path: 'clubs', element: <ClubsPage /> },
      { path: 'clubs/:id', element: <ClubDetailPage /> },

      { path: 'events', element: <EventsPage /> },
      { path: 'events/:id', element: <EventDetailPage /> },

      {
        path: 'my-clubs',
        element: (
          <ProtectedRoute>
            <PlaceholderPage title="CLB của tôi" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'my-tickets',
        element: (
          <ProtectedRoute>
            <MyTicketsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'me/points',
        element: (
          <ProtectedRoute>
            <PlaceholderPage title="Điểm rèn luyện" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'check-in',
        element: (
          <ProtectedRoute>
            <PlaceholderPage title="Quét QR check-in" note="Cần wireframe + QR spike trước khi dựng." />
          </ProtectedRoute>
        ),
      },
      {
        path: 'clubs/:id/manage',
        element: (
          <ProtectedRoute>
            <PlaceholderPage title="Quản lý CLB" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'events/:id/manage',
        element: (
          <ProtectedRoute>
            <PlaceholderPage title="Quản lý sự kiện" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/clubs',
        element: (
          <ProtectedRoute roles={['ADMIN']}>
            <PlaceholderPage title="Duyệt CLB" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin/departments',
        element: (
          <ProtectedRoute roles={['ADMIN']}>
            <PlaceholderPage title="Khoa & nhân sự" />
          </ProtectedRoute>
        ),
      },

      { path: '403', element: <ForbiddenPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
