import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { Logo } from "@/components/common/logo.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { Pagination } from "@/components/common/pagination.tsx";
import { CalendarIcon, TagIcon, UsersIcon } from "@/components/icons.tsx";
import { RescheduleDialog } from "@/components/events/reschedule-dialog.tsx";
import LineSidebar from "@/components/reactbits/LineSidebar/LineSidebar.tsx";
import { EventStatusMark } from "@/components/ui/status-mark.tsx";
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
import { Input } from "@/components/ui/input.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api, uploadImage } from "@/lib/api.ts";
import { school } from "@/config/school.ts";
import { useControlTheme } from "@/lib/use-control-theme.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDate, formatDayMonth, formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type {
  AdminClub,
  AdminDepartment,
  AdminEventRow,
  AdminListResponse,
  AdminUser,
  TopicTag,
} from "@/types/api.ts";

const SECTIONS = [
  {
    path: "/admin/clubs",
    label: "CLB & quyền",
    description: "Duyệt câu lạc bộ mới, đổi logo và gán quyền OWNER / OFFICER / MEMBER theo email.",
  },
  {
    path: "/admin/departments",
    label: "Khoa & quyền",
    description: "Gán cán bộ phụ trách để họ tạo và quản lý sự kiện của khoa.",
  },
  {
    path: "/admin/events",
    label: "Sự kiện",
    description: "Toàn bộ sự kiện trên hệ thống, kể cả bản nháp của đơn vị khác.",
  },
  {
    path: "/admin/tags",
    label: "Chủ đề",
    description: "Chủ đề dùng cho bộ lọc và thông báo của sinh viên.",
  },
  {
    path: "/admin/users",
    label: "Tài khoản",
    description: "Tạo tài khoản và đổi vai trò khi cần.",
  },
] as const;

const CLUB_STATUS_LABEL: Record<AdminClub["status"], string> = {
  PENDING: "Duyệt CLB",
  APPROVED: "Đang hoạt động",
  REJECTED: "Đã từ chối",
};

const CLUB_STATUS_VARIANT: Record<
  AdminClub["status"],
  "warning" | "success" | "neutral"
> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "neutral",
};

const ROLE_LABEL: Record<AdminUser["role"], string> = {
  STUDENT: "Sinh viên",
  STAFF: "Cán bộ",
  ADMIN: "Quản trị",
};

type LoadState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

function useApi<T>(path: string, reload: number): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api<{ data: T }>(path, { signal: controller.signal })
      .then((response) => setState({ status: "ready", data: response.data }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [path, reload]);

  return state;
}

function usePagedApi<T>(path: string, reload: number): LoadState<AdminListResponse<T>> {
  const [state, setState] = useState<LoadState<AdminListResponse<T>>>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api<AdminListResponse<T>>(path, { signal: controller.signal })
      .then((response) => setState({ status: "ready", data: response }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [path, reload]);

  return state;
}

/** A letter tile for units and people without a logo or photo. */
function InitialTile({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-control bg-primary-soft font-semibold uppercase text-primary",
        small ? "size-8 text-meta" : "size-10 text-sm",
      )}
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}

function RowsSkeleton() {
  return (
    <div className="divide-y divide-border border-y border-border" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-5">
          <Skeleton className="size-10 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function FilterStrip({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-5 overflow-x-auto border-b border-border"
    >
      {children}
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 px-0.5 text-sm font-medium transition-colors",
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export default function AdminPage() {
  useDocumentTitle("Quản trị");
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useControlTheme();
  const section = SECTIONS.find((item) => location.pathname.startsWith(item.path));

  if (!section) {
    return <Navigate to={SECTIONS[0].path} replace />;
  }

  const active = section.path;
  const activeIndex = SECTIONS.findIndex((item) => item.path === active);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Quản trị"
        description={`Câu lạc bộ, quyền theo khoa, sự kiện và tài khoản của ${school.shortName}.`}
      />

      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="lg:sticky lg:top-24">
          <p className="mb-2 hidden text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground lg:block">
            Mục quản trị
          </p>

          <nav aria-label="Mục quản trị" className="-mx-4 overflow-x-auto px-4 lg:hidden">
            <ul className="flex min-w-max gap-1">
              {SECTIONS.map((item, index) => {
                const current = active === item.path;
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-control border px-3 text-sm font-medium transition-colors",
                        current
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <span className="text-caption tabular-nums text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/*
            LineSidebar items are pointer-only <li>s. The real link list stays in
            the DOM for keyboard and screen readers and shows itself on focus.
          */}
          <nav aria-label="Mục quản trị" className="hidden lg:block">
            <ul className="sr-only focus-within:not-sr-only focus-within:mb-2">
              {SECTIONS.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    aria-current={active === item.path ? "page" : undefined}
                    className="flex min-h-11 items-center rounded-control px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="group relative">
              <div aria-hidden="true" className="overflow-hidden group-focus-within:invisible">
              <LineSidebar
                key={active}
                items={SECTIONS.map((item) => item.label)}
                defaultActive={activeIndex}
                onItemClick={(index) => navigate(SECTIONS[index].path)}
                accentColor={theme.primary}
                textColor={theme.muted}
                markerColor={theme.border}
                markerLength={20}
                itemGap={18}
                maxShift={6}
                proximityRadius={70}
                fontSize={0.9375}
                className="w-full"
              />
              </div>

              {/* LineSidebar is pointer-only; this focusable list gives keyboard
                  and screen-reader users a real link for every section. */}
              <ul className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:inset-x-0 focus-within:top-0 focus-within:z-20 focus-within:space-y-1 focus-within:rounded-card focus-within:border focus-within:border-border focus-within:bg-card focus-within:p-3">
                {SECTIONS.map((item, index) => (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      aria-current={active === item.path ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-control px-3 text-sm font-medium",
                        active === item.path
                          ? "bg-primary-soft text-primary"
                          : "text-foreground hover:bg-muted",
                      )}
                    >
                      <span className="text-caption tabular-nums text-muted-foreground">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        <div className="min-w-0 pt-6 lg:pt-0">
          <div className="border-t border-border">
            <div className="border-b border-border py-4">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                {section.label}
              </h2>
              <p className="mt-1 text-meta text-muted-foreground">{section.description}</p>
            </div>

            <div className="py-5">
              {active === "/admin/clubs" ? <ClubsSection /> : null}
              {active === "/admin/departments" ? <DepartmentsSection /> : null}
              {active === "/admin/events" ? <EventsSection /> : null}
              {active === "/admin/tags" ? <TagsSection /> : null}
              {active === "/admin/users" ? <UsersSection /> : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClubsSection() {
  const { toast } = useToast();
  const [status, setStatus] = useState<AdminClub["status"]>("APPROVED");
  const [reload, setReload] = useState(0);
  const state = useApi<AdminClub[]>(`/admin/clubs?status=${status}`, reload);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    club: AdminClub;
    next: "APPROVED" | "REJECTED";
  } | null>(null);

  async function decide(club: AdminClub, next: "APPROVED" | "REJECTED") {
    setBusyId(club.id);
    try {
      await api(`/admin/clubs/${club.id}`, { method: "PATCH", body: { status: next } });
      toast({
        title: next === "APPROVED" ? "Đã duyệt câu lạc bộ" : "Đã từ chối câu lạc bộ",
        variant: "success",
      });
      setConfirmAction(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      <FilterStrip label="Lọc theo trạng thái câu lạc bộ">
        {(["APPROVED", "PENDING", "REJECTED"] as const).map((value) => (
          <FilterButton key={value} active={status === value} onClick={() => setStatus(value)}>
            {CLUB_STATUS_LABEL[value]}
          </FilterButton>
        ))}
      </FilterStrip>

      {state.status === "loading" ? <RowsSkeleton /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.length === 0 ? (
        <EmptyState
          icon={<UsersIcon className="size-5" />}
          title="Không có câu lạc bộ nào"
          description="Danh sách này trống ở trạng thái đang chọn."
        />
      ) : null}
      {state.status === "ready" && state.data.length > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {state.data.map((club) => (
            <li key={club.id}>
              <div className="grid gap-3 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                {club.logoUrl ? (
                  <Logo tile src={club.logoUrl} className="size-10" />
                ) : (
                  <InitialTile name={club.name} />
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {club.status === "APPROVED" ? (
                      <Link
                        to={`/admin/clubs/${club.id}`}
                        className="truncate font-medium text-foreground hover:text-primary"
                      >
                        {club.name}
                      </Link>
                    ) : (
                      <p className="truncate font-medium text-foreground">{club.name}</p>
                    )}
                    <Badge variant={CLUB_STATUS_VARIANT[club.status]}>
                      {CLUB_STATUS_LABEL[club.status]}
                    </Badge>
                  </div>
                  {club.description ? (
                    <p className="mt-1 line-clamp-2 text-meta text-muted-foreground">
                      {club.description}
                    </p>
                  ) : null}
                  <p className="mt-1 text-meta text-muted-foreground">
                    {club.memberCount} thành viên đang hoạt động · tạo {formatDate(club.createdAt)}
                  </p>
                </div>

                {club.status === "PENDING" ? (
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button
                      size="sm"
                      disabled={busyId === club.id}
                      onClick={() => setConfirmAction({ club, next: "APPROVED" })}
                    >
                      {busyId === club.id ? "Đang xử lý…" : "Duyệt"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId === club.id}
                      onClick={() => setConfirmAction({ club, next: "REJECTED" })}
                    >
                      {busyId === club.id ? "Đang xử lý…" : "Từ chối"}
                    </Button>
                  </div>
                ) : club.status === "APPROVED" ? (
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button asChild variant="secondary" size="sm">
                      <Link to={`/admin/clubs/${club.id}`}>Quản lý →</Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) setConfirmAction(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.next === "APPROVED"
                ? "Duyệt câu lạc bộ?"
                : "Từ chối câu lạc bộ?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.next === "APPROVED"
                ? `“${confirmAction.club.name}” sẽ chuyển sang trạng thái đang hoạt động và hiển thị công khai.`
                : `“${confirmAction?.club.name}” sẽ bị từ chối yêu cầu thành lập.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setConfirmAction(null)}
              disabled={busyId !== null}
            >
              Giữ lại
            </Button>
            <Button
              variant={confirmAction?.next === "REJECTED" ? "destructive" : "default"}
              disabled={busyId !== null}
              onClick={() => {
                if (confirmAction) {
                  void decide(confirmAction.club, confirmAction.next);
                }
              }}
            >
              {busyId !== null
                ? "Đang xử lý…"
                : confirmAction?.next === "APPROVED"
                  ? "Duyệt"
                  : "Từ chối"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function DepartmentsSection() {
  const { toast } = useToast();
  const [reload, setReload] = useState(0);
  const state = useApi<AdminDepartment[]>("/admin/departments", reload);
  const [emails, setEmails] = useState<Record<number, string>>({});
  const [busyAction, setBusyAction] = useState<
    | { type: "add"; departmentId: number }
    | { type: "remove"; departmentId: number; userId: number }
    | null
  >(null);
  const [removeTarget, setRemoveTarget] = useState<{
    departmentId: number;
    departmentName: string;
    user: AdminDepartment["staff"][number]["user"];
  } | null>(null);
  const [logoBusyId, setLogoBusyId] = useState<number | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const logoTarget = useRef<number | null>(null);
  const busy = busyAction !== null;

  async function changeLogo(departmentId: number, file: File | undefined) {
    if (!file || logoBusyId !== null) {
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({ title: "Chỉ nhận ảnh JPG, PNG hoặc WebP.", variant: "destructive" });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast({ title: "Ảnh vượt quá 4 MB. Chọn ảnh nhỏ hơn.", variant: "destructive" });
      return;
    }

    setLogoBusyId(departmentId);
    try {
      const image = await uploadImage(file, "logos");
      await api(`/admin/departments/${departmentId}`, {
        method: "PATCH",
        body: { logoUrl: image.url },
      });
      toast({ title: "Đã cập nhật logo khoa", variant: "success" });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setLogoBusyId(null);
    }
  }

  async function addStaff(departmentId: number) {
    const email = (emails[departmentId] ?? "").trim();
    if (!email) {
      return;
    }
    setBusyAction({ type: "add", departmentId });
    try {
      await api(`/admin/departments/${departmentId}/staff`, { method: "POST", body: { email } });
      toast({ title: "Đã gán quyền quản lý khoa", variant: "success" });
      setEmails((value) => ({ ...value, [departmentId]: "" }));
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyAction(null);
    }
  }

  async function removeStaff(departmentId: number, userId: number) {
    setBusyAction({ type: "remove", departmentId, userId });
    try {
      await api(`/admin/departments/${departmentId}/staff/${userId}`, { method: "DELETE" });
      toast({ title: "Đã gỡ quyền quản lý khoa", variant: "success" });
      setRemoveTarget(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyAction(null);
    }
  }

  if (state.status === "loading") {
    return <RowsSkeleton />;
  }
  if (state.status === "error") {
    return <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />;
  }
  if (state.data.length === 0) {
    return (
      <EmptyState
        icon={<UsersIcon className="size-5" />}
        title="Chưa có khoa nào"
        description="Khoa được tạo từ dữ liệu nhà trường; liên hệ kỹ thuật nếu thiếu."
      />
    );
  }

  return (
    <>
      <input
        ref={logoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          const departmentId = logoTarget.current;
          event.target.value = "";
          if (departmentId !== null) {
            void changeLogo(departmentId, file);
          }
        }}
      />
      <ul className="divide-y divide-border border-y border-border">
        {state.data.map((department) => (
          <li key={department.id} className="py-5">
            <div className="flex flex-wrap items-center gap-3">
              {department.logoUrl ? (
                <Logo tile src={department.logoUrl} className="size-10" />
              ) : (
                <InitialTile name={department.name} />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">{department.name}</p>
                <p className="text-meta text-muted-foreground">
                  {department.staff.length} cán bộ quản lý
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={logoBusyId !== null}
                onClick={() => {
                  logoTarget.current = department.id;
                  logoInputRef.current?.click();
                }}
              >
                {logoBusyId === department.id ? "Đang tải ảnh…" : "Đổi logo"}
              </Button>
            </div>

          {department.staff.length === 0 ? (
            <p className="mt-3 text-meta text-muted-foreground">
              Chưa có cán bộ nào được gán.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border border-t border-border">
              {department.staff.map(({ user }) => (
                <li
                  key={user.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5"
                >
                  <InitialTile name={user.name} small />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
                    <p className="truncate text-meta text-muted-foreground">{user.email}</p>
                  </div>
                  <Badge variant="primary" className="ml-auto">
                    {ROLE_LABEL[user.role]}
                  </Badge>
                  <Button
                    variant="destructive-ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      setRemoveTarget({
                        departmentId: department.id,
                        departmentName: department.name,
                        user,
                      })
                    }
                  >
                    {busyAction?.type === "remove" &&
                    busyAction.departmentId === department.id &&
                    busyAction.userId === user.id
                      ? "Đang gỡ…"
                      : "Gỡ"}
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              aria-label={`Email cán bộ cho ${department.name}`}
              placeholder="Email tài khoản"
              value={emails[department.id] ?? ""}
              onChange={(event) =>
                setEmails((value) => ({ ...value, [department.id]: event.target.value }))
              }
            />
            <Button
              variant="secondary"
              className="shrink-0"
              disabled={busy}
              onClick={() => addStaff(department.id)}
            >
              {busyAction?.type === "add" && busyAction.departmentId === department.id
                ? "Đang xử lý…"
                : "Gán cán bộ"}
            </Button>
          </div>
        </li>
      ))}
      </ul>

      <Dialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setRemoveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gỡ quyền quản lý khoa?</DialogTitle>
            <DialogDescription>
              Gỡ quyền quản lý của {removeTarget?.user.name} ({removeTarget?.user.email}) khỏi{" "}
              {removeTarget?.departmentName}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setRemoveTarget(null)}
              disabled={busy}
            >
              Giữ lại
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => {
                if (removeTarget) {
                  void removeStaff(removeTarget.departmentId, removeTarget.user.id);
                }
              }}
            >
              {busy ? "Đang gỡ…" : "Gỡ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function TagsSection() {
  const [reload, setReload] = useState(0);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [names, setNames] = useState<Record<number, string>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TopicTag | null>(null);
  const [busyAction, setBusyAction] = useState<"create" | "rename" | "remove" | null>(null);
  const busy = busyAction !== null;
  const { toast } = useToast();
  const state = useApi<TopicTag[]>("/tags", reload);

  const slugLooksValid = /^[a-z0-9-]{2,60}$/.test(slug);

  async function create() {
    if (busy) {
      return;
    }
    if (!name.trim() || !slugLooksValid) {
      toast({ title: "Nhập tên và mã chủ đề hợp lệ.", variant: "destructive" });
      return;
    }
    setBusyAction("create");
    try {
      await api("/admin/tags", { method: "POST", body: { name: name.trim(), slug } });
      toast({ title: "Đã tạo chủ đề", variant: "success" });
      setName("");
      setSlug("");
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyAction(null);
    }
  }

  async function rename(tag: TopicTag) {
    const next = (names[tag.id] ?? tag.name).trim();
    if (!next || next === tag.name || busy) {
      return;
    }
    setBusyAction("rename");
    try {
      await api(`/admin/tags/${tag.id}`, { method: "PATCH", body: { name: next } });
      toast({ title: "Đã đổi tên chủ đề", variant: "success" });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyAction(null);
    }
  }

  async function remove() {
    if (!deleteTarget || busy) {
      return;
    }
    setBusyAction("remove");
    try {
      await api(`/admin/tags/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Đã xoá chủ đề", variant: "success" });
      setDeleteTarget(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-semibold text-foreground">Thêm chủ đề</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Input
            aria-label="Tên chủ đề"
            placeholder="Tên hiển thị, vd: Trí tuệ nhân tạo"
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
          />
          <Input
            aria-label="Mã chủ đề"
            placeholder="Mã, vd: ai-data"
            value={slug}
            maxLength={60}
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
          />
          <Button onClick={create} disabled={busy || !name.trim() || !slugLooksValid}>
            {busyAction === "create" ? "Đang tạo…" : "Tạo"}
          </Button>
        </div>
        <p className="mt-2 text-meta text-muted-foreground">
          Mã chủ đề dùng cho bộ lọc trên URL: chữ thường, số và gạch nối.
        </p>
      </div>

      {state.status === "loading" ? <RowsSkeleton /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.length === 0 ? (
        <EmptyState
          icon={<TagIcon className="size-5" />}
          title="Chưa có chủ đề"
          description="Tạo chủ đề đầu tiên ở khung phía trên."
        />
      ) : null}
      {state.status === "ready" && state.data.length > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {state.data.map((tag) => (
            <li
              key={tag.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                {editing === tag.id ? (
                  <Input
                    aria-label={`Tên chủ đề ${tag.name}`}
                    value={names[tag.id] ?? tag.name}
                    maxLength={60}
                    autoFocus
                    onChange={(event) =>
                      setNames((value) => ({ ...value, [tag.id]: event.target.value }))
                    }
                  />
                ) : (
                  <p className="truncate font-medium text-foreground">{tag.name}</p>
                )}
                <p className="mt-1 text-meta text-muted-foreground">
                  /{tag.slug} · {tag.eventCount} sự kiện
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {editing === tag.id ? (
                  <>
                    <Button
                      size="sm"
                      onClick={() => {
                        void rename(tag);
                        setEditing(null);
                      }}
                      disabled={busy || (names[tag.id] ?? tag.name).trim() === tag.name}
                    >
                      {busyAction === "rename" ? "Đang xử lý…" : "Lưu"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>
                      Huỷ
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(tag.id)}>
                      Sửa
                    </Button>
                    <Button
                      variant="destructive-ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(tag)}
                    >
                      Xoá
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => (open ? null : setDeleteTarget(null))}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá chủ đề?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.name} — chỉ xoá được khi chủ đề không còn sự kiện và không còn ai theo
              dõi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>
              Giữ lại
            </Button>
            <Button variant="destructive" onClick={remove} disabled={busy}>
              {busy ? "Đang xoá…" : "Xoá"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function EventsSection() {
  const [reload, setReload] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [cancelTarget, setCancelTarget] = useState<AdminEventRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminEventRow | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<AdminEventRow | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();
  const state = usePagedApi<AdminEventRow>(
    `/admin/events?page=${page}&limit=20${search ? `&search=${encodeURIComponent(search)}` : ""}${
      status === "all" ? "" : `&status=${status}`
    }`,
    reload,
  );

  async function cancelEvent() {
    if (!cancelTarget) {
      return;
    }
    setCancelling(true);
    try {
      await api(`/events/${cancelTarget.id}/cancel`, { method: "POST" });
      toast({ title: "Đã huỷ sự kiện", variant: "success" });
      setCancelTarget(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setCancelling(false);
    }
  }

  async function deleteEvent() {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    try {
      await api(`/events/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Đã xoá sự kiện vĩnh viễn", variant: "success" });
      setDeleteTarget(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="border-t border-border pt-3">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(query.trim());
          }}
        >
          <Input
            type="search"
            aria-label="Tìm sự kiện"
            placeholder="Tìm theo tên sự kiện"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Lọc theo trạng thái" className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="DRAFT">Nháp</SelectItem>
              <SelectItem value="PUBLISHED">Đã công bố</SelectItem>
              <SelectItem value="ONGOING">Đang diễn ra</SelectItem>
              <SelectItem value="ENDED">Đã kết thúc</SelectItem>
              <SelectItem value="CANCELLED">Đã huỷ</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" variant="secondary" className="shrink-0">
            Tìm
          </Button>
          <Button asChild className="shrink-0">
            <Link to="/manage/events/new">Tạo sự kiện</Link>
          </Button>
        </form>
      </div>

      {state.status === "loading" ? <RowsSkeleton /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.data.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="size-5" />}
          title="Không có sự kiện"
          description="Thử từ khoá hoặc trạng thái khác."
          action={
            search || status !== "all" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setSearch("");
                  setStatus("all");
                  setPage(1);
                }}
              >
                Xoá bộ lọc
              </Button>
            ) : undefined
          }
        />
      ) : null}
      {state.status === "ready" && state.data.data.length > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {state.data.data.map((event) => (
            <li key={event.id}>
              <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 py-4 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:gap-x-5">
                <div className="flex flex-col">
                  <span className="text-lg font-semibold leading-tight tabular-nums text-foreground">
                    {formatDayMonth(event.startTime)}
                  </span>
                  <span className="mt-0.5 text-meta tabular-nums text-muted-foreground">
                    {formatTime(event.startTime)}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-medium text-foreground">
                    <Link to={`/events/${event.id}`} className="hover:text-primary">
                      {event.name}
                    </Link>
                  </p>
                  <p className="mt-0.5 truncate text-meta text-muted-foreground">
                    {event.organizer.name} · {event.registeredCount} đăng ký
                  </p>
                  <div className="mt-1.5">
                    <EventStatusMark status={event.status} />
                  </div>
                </div>

                <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-auto sm:justify-end">
                  <Button asChild variant="secondary" size="sm">
                    <Link to={`/manage/events/${event.id}`}>Quản lý</Link>
                  </Button>
                  <Button asChild variant="secondary" size="sm">
                    <Link to={`/events/${event.id}`}>Xem</Link>
                  </Button>
                  {event.status !== "CANCELLED" && event.status !== "ENDED" ? (
                    <Button asChild variant="secondary" size="sm">
                      <Link to={`/manage/events/${event.id}/edit`}>Sửa</Link>
                    </Button>
                  ) : null}
                  {(event.status === "PUBLISHED" || event.status === "ONGOING") &&
                  new Date(event.startTime).getTime() > Date.now() ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setRescheduleTarget(event)}
                    >
                      Dời lịch
                    </Button>
                  ) : null}
                  {event.status === "PUBLISHED" || event.status === "ONGOING" ? (
                    <Button
                      variant="destructive-ghost"
                      size="sm"
                      onClick={() => setCancelTarget(event)}
                    >
                      Huỷ
                    </Button>
                  ) : null}
                  <Button
                    variant="destructive-ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(event)}
                  >
                    Xoá
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {state.status === "ready" && state.data.meta.totalPages > 1 ? (
        <Pagination
          page={state.data.meta.page}
          totalPages={state.data.meta.totalPages}
          onChange={setPage}
        />
      ) : null}

      <RescheduleDialog
        event={rescheduleTarget}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
        onDone={() => {
          setRescheduleTarget(null);
          setReload((value) => value + 1);
        }}
      />

      <Dialog
        open={cancelTarget !== null}
        onOpenChange={(open) => (open ? null : setCancelTarget(null))}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ sự kiện?</DialogTitle>
            <DialogDescription>
              {cancelTarget?.name} — sự kiện sẽ biến mất khỏi danh sách công khai và không nhận đăng
              ký nữa. Không hoàn tác được.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCancelTarget(null)} disabled={cancelling}>
              Giữ lại
            </Button>
            <Button variant="destructive" onClick={cancelEvent} disabled={cancelling}>
              {cancelling ? "Đang huỷ…" : "Huỷ sự kiện"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => (open ? null : setDeleteTarget(null))}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá vĩnh viễn sự kiện?</DialogTitle>
            <DialogDescription>
              Thao tác này không thể hoàn tác. “{deleteTarget?.name}” cùng toàn bộ{" "}
              {deleteTarget?.registeredCount ?? 0} lượt đăng ký và lịch sử điểm rèn luyện liên
              quan sẽ bị xoá vĩnh viễn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Giữ lại
            </Button>
            <Button variant="destructive" onClick={deleteEvent} disabled={deleting}>
              {deleting ? "Đang xoá…" : "Xoá vĩnh viễn"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function UsersSection() {
  const { toast } = useToast();
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const state = usePagedApi<AdminUser>(
    `/admin/users?limit=50${search ? `&search=${encodeURIComponent(search)}` : ""}${
      role === "all" ? "" : `&role=${role}`
    }`,
    reload,
  );

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "STUDENT",
    studentId: "",
  });
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [roleChangeTarget, setRoleChangeTarget] = useState<{
    user: AdminUser;
    nextRole: AdminUser["role"];
  } | null>(null);

  async function createAccount() {
    setCreating(true);
    try {
      await api("/admin/users", {
        method: "POST",
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          ...(form.studentId.trim() ? { studentId: form.studentId.trim() } : {}),
        },
      });
      toast({ title: "Đã tạo tài khoản", variant: "success" });
      setForm({ name: "", email: "", password: "", role: "STUDENT", studentId: "" });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setCreating(false);
    }
  }

  async function changeRole(user: AdminUser, next: AdminUser["role"]) {
    setBusyId(user.id);
    try {
      await api(`/admin/users/${user.id}`, { method: "PATCH", body: { role: next } });
      toast({ title: "Đã đổi vai trò", variant: "success" });
      setRoleChangeTarget(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-semibold text-foreground">Tạo tài khoản</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Input
            aria-label="Tên"
            placeholder="Họ tên"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Input
            aria-label="Email"
            type="email"
            placeholder={school.emailPlaceholder}
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <Input
            aria-label="Mật khẩu"
            type="password"
            placeholder="Mật khẩu (ít nhất 8 ký tự)"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
          <Select value={form.role} onValueChange={(value) => setForm({ ...form, role: value })}>
            <SelectTrigger aria-label="Vai trò">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="STUDENT">Sinh viên</SelectItem>
              <SelectItem value="STAFF">Cán bộ</SelectItem>
              <SelectItem value="ADMIN">Quản trị</SelectItem>
            </SelectContent>
          </Select>
          {form.role === "STUDENT" ? (
            <Input
              aria-label={school.labels.studentId}
              inputMode="numeric"
              placeholder={`${school.labels.studentId} (8 số, có thể bỏ trống)`}
              value={form.studentId}
              onChange={(event) => setForm({ ...form, studentId: event.target.value })}
            />
          ) : null}
        </div>
        <Button className="mt-3" onClick={createAccount} disabled={creating}>
          {creating ? "Đang tạo…" : "Tạo tài khoản"}
        </Button>
      </div>

      <div className="border-t border-border pt-3">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(query.trim());
          }}
        >
          <Input
            type="search"
            aria-label="Tìm tài khoản"
            placeholder="Tìm theo tên hoặc email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger aria-label="Lọc theo vai trò" className="sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả vai trò</SelectItem>
              <SelectItem value="STUDENT">Sinh viên</SelectItem>
              <SelectItem value="STAFF">Cán bộ</SelectItem>
              <SelectItem value="ADMIN">Quản trị</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" variant="secondary" className="shrink-0">
            Tìm
          </Button>
        </form>
      </div>

      {state.status === "loading" ? <RowsSkeleton /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.data.length === 0 ? (
        <EmptyState
          icon={<UsersIcon className="size-5" />}
          title="Không có tài khoản"
          description="Thử từ khoá khác."
          action={
            search || role !== "all" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setSearch("");
                  setRole("all");
                }}
              >
                Xoá bộ lọc
              </Button>
            ) : undefined
          }
        />
      ) : null}
      {state.status === "ready" && state.data.data.length > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {state.data.data.map((user) => (
            <li
              key={user.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={`Ảnh đại diện ${user.name}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="size-10 shrink-0 rounded-control border border-border object-cover"
                  />
                ) : (
                  <InitialTile name={user.name} />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
                  <p className="truncate text-meta text-muted-foreground">{user.email}</p>
                  {user.studentProfile ? (
                    <p className="text-meta text-muted-foreground">
                      {school.labels.studentId} {user.studentProfile.studentId}
                      {user.studentProfile.className
                        ? ` · ${user.studentProfile.className}`
                        : ""}
                    </p>
                  ) : null}
                </div>
              </div>
              <Select
                value={user.role}
                onValueChange={(value) => {
                  const nextRole = value as AdminUser["role"];
                  if (nextRole !== user.role) {
                    setRoleChangeTarget({ user, nextRole });
                  }
                }}
                disabled={busyId === user.id}
              >
                <SelectTrigger aria-label={`Vai trò của ${user.name}`} className="sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STUDENT">Sinh viên</SelectItem>
                  <SelectItem value="STAFF">Cán bộ</SelectItem>
                  <SelectItem value="ADMIN">Quản trị</SelectItem>
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-meta text-muted-foreground">
        {state.status === "ready" ? `${state.data.meta.total} tài khoản` : ""}
      </p>

      <Dialog
        open={roleChangeTarget !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) setRoleChangeTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đổi vai trò tài khoản?</DialogTitle>
            <DialogDescription>
              Đổi vai trò của {roleChangeTarget?.user.name} ({roleChangeTarget?.user.email}) từ{" "}
              {roleChangeTarget ? ROLE_LABEL[roleChangeTarget.user.role] : ""} sang{" "}
              {roleChangeTarget ? ROLE_LABEL[roleChangeTarget.nextRole] : ""}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setRoleChangeTarget(null)}
              disabled={busyId !== null}
            >
              Giữ lại
            </Button>
            <Button
              disabled={busyId !== null}
              onClick={() => {
                if (roleChangeTarget) {
                  void changeRole(roleChangeTarget.user, roleChangeTarget.nextRole);
                }
              }}
            >
              {busyId !== null ? "Đang xử lý…" : "Xác nhận"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
