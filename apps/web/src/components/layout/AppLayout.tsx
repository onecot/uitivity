import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../providers/AuthProvider'
import { Button } from '../ui/Button'

interface NavItem {
  to: string
  label: string
  end?: boolean
}

const publicNav: NavItem[] = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/clubs', label: 'CLB' },
  { to: '/events', label: 'Sự kiện' },
]

const memberNav: NavItem[] = [
  { to: '/my-tickets', label: 'Vé của tôi' },
  { to: '/me/points', label: 'Điểm rèn luyện' },
]

export function AppLayout() {
  const { user, status, logout } = useAuth()
  const navigate = useNavigate()

  const items: NavItem[] = [
    ...publicNav,
    ...(user ? memberNav : []),
    ...(user?.role === 'ADMIN' ? [{ to: '/admin/clubs', label: 'Quản trị' }] : []),
  ]

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            UITivity
          </Link>

          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end ?? false}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 transition ${
                    isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {status === 'loading' ? null : user ? (
              <>
                <span className="hidden text-sm text-slate-600 sm:inline">{user.name}</span>
                <Button variant="secondary" onClick={handleLogout}>
                  Đăng xuất
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost">Đăng nhập</Button>
                </Link>
                <Link to="/register">
                  <Button>Đăng ký</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <p className="mx-auto max-w-6xl px-4 text-sm text-slate-500">
          UITivity — Every UIT activity, one place.
        </p>
      </footer>
    </div>
  )
}
