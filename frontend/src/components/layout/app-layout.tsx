import { useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  AwardIcon,
  CalendarIcon,
  LogOutIcon,
  ScanIcon,
  ShieldIcon,
  TicketIcon,
  UserIcon,
  UsersIcon,
} from "@/components/icons.tsx";
import { PageLoader } from "@/components/common/loaders.tsx";
import { school } from "@/config/school.ts";
import AccessDeniedPage from "@/pages/access-denied-page.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { useAuth } from "@/lib/auth-context.tsx";
import { cn } from "@/lib/utils.ts";

type NavItem = {
  to: string;
  label: string;
  /** Shorter label for the mobile tab bar, where six items share 375px. */
  shortLabel?: string;
  icon: typeof CalendarIcon;
  end?: boolean;
  requiresAuth?: boolean;
  requiresManager?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { to: "/events", label: "Sự kiện", icon: CalendarIcon },
  { to: "/clubs", label: "CLB", icon: UsersIcon, shortLabel: "CLB" },
  { to: "/tickets", label: "Vé của tôi", shortLabel: "Vé", icon: TicketIcon, requiresAuth: true },
  { to: "/points", label: "Điểm", shortLabel: "Điểm", icon: AwardIcon, requiresAuth: true },
  { to: "/scan", label: "Quét QR", shortLabel: "Quét", icon: ScanIcon, requiresAuth: true, requiresManager: true },
  {
    to: "/manage/events",
    label: "Quản lý",
    shortLabel: "Quản lý",
    icon: ShieldIcon,
    requiresAuth: true,
    requiresManager: true,
  },
];

function visibleItems(authenticated: boolean, canManage: boolean): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (item.requiresManager && !canManage) {
      return false;
    }
    if (item.requiresAuth && !authenticated) {
      return false;
    }
    return true;
  });
}

/** Top bar on desktop, compact header on mobile. */
function Header({ onOpenAccount }: { onOpenAccount: () => void }) {
  const { status, user, canManage } = useAuth();
  const location = useLocation();
  const authenticated = status === "authenticated";
  const items = visibleItems(authenticated, canManage);
  // The auth screens carry their own cross-link, so the header stays quiet.
  const onAuthPage = location.pathname === "/login" || location.pathname === "/register";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 rounded-control">
          <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
          <span className="text-brand font-semibold tracking-tight text-foreground">{school.appName}</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "rounded-control px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {authenticated ? (
            <Button variant="ghost" onClick={onOpenAccount} className="px-3">
              <UserIcon />
              <span className="hidden max-w-40 truncate sm:inline">{user?.name}</span>
              <span className="sr-only sm:hidden">Tài khoản</span>
            </Button>
          ) : onAuthPage ? null : (
            <>
              <Button asChild variant="secondary" className="hidden sm:inline-flex">
                <Link to="/login">Đăng nhập</Link>
              </Button>
              <Button asChild>
                <Link to="/register">Đăng ký</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Bottom tab bar, shown below `md` because students use phones at the door. */
function BottomNav() {
  const { status, canManage } = useAuth();
  const authenticated = status === "authenticated";
  const items = visibleItems(authenticated, canManage);
  const totalItems = items.length + (authenticated ? 0 : 1);
  const gridClass =
    totalItems >= 6
      ? "grid-cols-6"
      : totalItems >= 5
        ? "grid-cols-5"
        : totalItems >= 4
          ? "grid-cols-4"
          : totalItems === 3
            ? "grid-cols-3"
            : "grid-cols-2";

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-safe md:hidden"
      aria-label="Điều hướng di động"
    >
      <ul className={cn("mx-auto grid max-w-md", gridClass)}>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "mx-1 my-1 flex min-h-14 flex-col items-center justify-center gap-1 rounded-control px-1 py-2 text-caption font-medium",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              <item.icon className="size-5" />
              <span className="max-w-full text-center leading-tight">{item.shortLabel ?? item.label}</span>
            </NavLink>
          </li>
        ))}
        {!authenticated ? (
          <li>
            <NavLink
              to="/login"
              className={({ isActive }) =>
                cn(
                  "mx-1 my-1 flex min-h-14 flex-col items-center justify-center gap-1 rounded-control px-1 py-2 text-caption font-medium",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              <UserIcon className="size-5" />
              Đăng nhập
            </NavLink>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

function AccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user, canManage, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    onOpenChange(false);
    toast({ title: "Đã đăng xuất", variant: "success" });
    navigate("/");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tài khoản</DialogTitle>
          <DialogDescription>
            {user?.name} · {user?.email}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-wrap gap-2">
          {user?.studentProfile ? (
            <Badge variant="neutral">{school.labels.studentId} {user.studentProfile.studentId}</Badge>
          ) : null}
          {canManage ? <Badge variant="primary">Có quyền quản lý sự kiện</Badge> : null}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button variant="destructive" onClick={handleLogout}>
            <LogOutIcon />
            Đăng xuất
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AppLayout() {
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header onOpenAccount={() => setAccountOpen(true)} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16">
        <Outlet />
      </main>

      <footer className="mx-auto hidden w-full max-w-6xl px-6 pb-8 text-xs text-muted-foreground md:block">
        {school.footer}
      </footer>

      <BottomNav />
      <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} />
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <PageLoader label="Đang kiểm tra phiên đăng nhập…" />;
  }
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function RequireManager({ children }: { children: ReactNode }) {
  const { status, canManage } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <PageLoader label="Đang kiểm tra quyền truy cập…" />;
  }
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!canManage) {
    return <AccessDeniedPage />;
  }
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/events";

  if (status === "loading") {
    return <PageLoader label="Đang tải…" />;
  }
  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }
  return <>{children}</>;
}
