import type { ReactNode } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { UserIcon } from "@/components/icons.tsx";
import { PageLoader } from "@/components/common/loaders.tsx";
import { SiteHeader, visibleItems } from "@/components/layout/site-header.tsx";
import { school } from "@/config/school.ts";
import AccessDeniedPage from "@/pages/access-denied-page.tsx";
import { useAuth } from "@/lib/auth-context.tsx";
import { cn } from "@/lib/utils.ts";

/** Bottom tab bar, shown below `md` because students use phones at the door. */
function BottomNav() {
  const { status, canManage, user } = useAuth();
  const authenticated = status === "authenticated";
  const items = visibleItems(
    authenticated,
    canManage,
    user?.role === "ADMIN",
    user?.role === "STUDENT",
  );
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
              <span className="max-w-full whitespace-nowrap text-center leading-tight">
                {item.shortLabel ?? item.label}
              </span>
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

export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16">
        <Outlet />
      </main>

      <footer className="mx-auto hidden w-full max-w-6xl px-6 pb-8 text-xs text-muted-foreground md:block">
        {school.footer}
      </footer>

      <BottomNav />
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
  const { status, canManage, user } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <PageLoader label="Đang kiểm tra quyền truy cập…" />;
  }
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  // The admin console manages every event, so it passes this guard too.
  if (!canManage && user?.role !== "ADMIN") {
    return <AccessDeniedPage />;
  }
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <PageLoader label="Đang kiểm tra quyền truy cập…" />;
  }
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user?.role !== "ADMIN") {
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
