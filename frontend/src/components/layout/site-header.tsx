import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  AwardIcon,
  CalendarIcon,
  LogOutIcon,
  ShieldIcon,
  TicketIcon,
  UserIcon,
  UsersIcon,
} from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { NotificationBell } from "@/components/layout/notification-bell.tsx";
import { ThemeToggle } from "@/components/layout/theme-toggle.tsx";
import { useAuth } from "@/lib/auth-context.tsx";
import { cn } from "@/lib/utils.ts";

export type NavItem = {
  to: string;
  label: string;
  /** Shorter label for the mobile tab bar, where six items share 375px. */
  shortLabel?: string;
  icon: typeof CalendarIcon;
  end?: boolean;
  requiresAuth?: boolean;
  requiresStudent?: boolean;
  requiresManager?: boolean;
  requiresAdmin?: boolean;
};

/** One navigation list for every screen: landing, app and auth pages. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/events", label: "Sự kiện", icon: CalendarIcon, end: true },
  { to: "/clubs", label: "Câu lạc bộ", shortLabel: "CLB", icon: UsersIcon },
  {
    to: "/tickets",
    label: "Vé của tôi",
    shortLabel: "Vé",
    icon: TicketIcon,
    requiresAuth: true,
    requiresStudent: true,
  },
  {
    to: "/points",
    label: "Điểm",
    shortLabel: "Điểm",
    icon: AwardIcon,
    requiresAuth: true,
    requiresStudent: true,
  },
  {
    to: "/manage/events",
    label: "Quản lý",
    icon: ShieldIcon,
    requiresAuth: true,
    requiresManager: true,
  },
  {
    to: "/admin",
    label: "Quản trị",
    shortLabel: "Quản trị",
    icon: ShieldIcon,
    requiresAuth: true,
    requiresAdmin: true,
  },
];

export function visibleItems(
  authenticated: boolean,
  canManage: boolean,
  isAdmin = false,
  isStudent = false,
): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (item.requiresAdmin && !isAdmin) {
      return false;
    }
    if (item.requiresManager && !canManage) {
      return false;
    }
    if (item.requiresStudent && !isStudent) {
      return false;
    }
    if (item.requiresAuth && !authenticated) {
      return false;
    }
    return true;
  });
}

type SiteHeaderProps = {
  /**
   * The landing page has no bottom tab bar, so it keeps the links on a second
   * row below 768px. Inside the app the bottom bar already covers that.
   */
  showMobileNav?: boolean;
};

/** The only top bar in the product. */
export function SiteHeader({ showMobileNav = false }: SiteHeaderProps) {
  const { status, user, canManage, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const authenticated = status === "authenticated";
  const isAdmin = user?.role === "ADMIN";
  const isStudent = user?.role === "STUDENT";
  const items = visibleItems(authenticated, canManage, isAdmin, isStudent);

  function handleLogout() {
    logout();
    toast({ title: "Đã đăng xuất", variant: "success" });
    navigate("/");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div
        className={cn(
          "mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6",
          showMobileNav ? "py-3 md:min-h-16 md:py-0" : "min-h-16",
        )}
      >
        <Link to="/" className="flex min-h-11 items-center gap-2 rounded-control">
          <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
          <span className="text-brand font-semibold tracking-tight text-foreground">
            {school.appName}
          </span>
        </Link>

        {showMobileNav ? (
          <nav
            aria-label="Điều hướng chính"
            className="order-3 flex w-full flex-nowrap overflow-x-auto border-t border-border pt-2 md:hidden"
          >
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-11 shrink-0 items-center whitespace-nowrap px-3 text-sm transition-colors",
                    isActive
                      ? "font-semibold text-primary"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        ) : null}

        {/* No dividers or pill: only the current page carries the accent colour. */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex min-h-11 items-center px-3 text-sm transition-colors",
                  isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {authenticated ? <NotificationBell /> : null}
          {authenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-11 px-3 md:h-9">
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt=""
                      className="size-6 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon />
                  )}
                  <span className="hidden max-w-40 truncate lg:inline">{user?.name}</span>
                  <span className="sr-only lg:hidden">Tài khoản</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 p-1.5">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-medium text-foreground">{user?.name}</p>
                  <p className="truncate text-meta text-muted-foreground">{user?.email}</p>
                  {(user?.studentProfile || canManage) ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {user?.studentProfile ? (
                        <Badge variant="neutral">
                          {school.labels.studentId} {user.studentProfile.studentId}
                        </Badge>
                      ) : null}
                      {canManage ? <Badge variant="primary">Ban tổ chức</Badge> : null}
                    </div>
                  ) : null}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">Hồ sơ của tôi</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/topics">Chủ đề quan tâm</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/settings/notifications">Cài đặt nhắc lịch</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={handleLogout}>
                  <LogOutIcon className="size-4" />
                  Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button asChild variant="secondary" className="hidden h-11 sm:inline-flex md:h-9">
                <Link to="/login">Đăng nhập</Link>
              </Button>
              <Button asChild className="h-11 md:h-9">
                <Link to="/register">Đăng ký</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
