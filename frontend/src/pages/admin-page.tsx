import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { UsersIcon } from "@/components/icons.tsx";
import { RescheduleDialog } from "@/components/events/reschedule-dialog.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { api } from "@/lib/api.ts";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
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
  { path: "/admin/clubs", label: "CLB chờ duyệt" },
  { path: "/admin/departments", label: "Khoa & quyền" },
  { path: "/admin/events", label: "Sự kiện" },
  { path: "/admin/tags", label: "Chủ đề" },
  { path: "/admin/users", label: "Tài khoản" },
] as const;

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

export default function AdminPage() {
  useDocumentTitle("Quản trị");
  const location = useLocation();
  const section = SECTIONS.find((item) => location.pathname.startsWith(item.path));

  if (!section) {
    return <Navigate to={SECTIONS[0].path} replace />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản trị"
        description={`Quản lý câu lạc bộ, quyền theo khoa, sự kiện và tài khoản của ${school.shortName}.`}
      />

      <nav aria-label="Mục quản trị" className="flex flex-wrap gap-2">
        {SECTIONS.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              "inline-flex min-h-11 items-center rounded-control px-4 text-sm font-medium",
              location.pathname.startsWith(item.path)
                ? "bg-primary-soft text-primary"
                : "border border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {location.pathname.startsWith("/admin/clubs") ? <ClubsSection /> : null}
      {location.pathname.startsWith("/admin/departments") ? <DepartmentsSection /> : null}
      {location.pathname.startsWith("/admin/events") ? <EventsSection /> : null}
      {location.pathname.startsWith("/admin/tags") ? <TagsSection /> : null}
      {location.pathname.startsWith("/admin/users") ? <UsersSection /> : null}
    </div>
  );
}

function ClubsSection() {
  const { toast } = useToast();
  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [reload, setReload] = useState(0);
  const state = useApi<AdminClub[]>(`/admin/clubs?status=${status}`, reload);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function decide(club: AdminClub, next: "APPROVED" | "REJECTED") {
    setBusyId(club.id);
    try {
      await api(`/admin/clubs/${club.id}`, { method: "PATCH", body: { status: next } });
      toast({
        title: next === "APPROVED" ? "Đã duyệt câu lạc bộ" : "Đã từ chối câu lạc bộ",
        variant: "success",
      });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["PENDING", "APPROVED", "REJECTED"] as const).map((value) => (
          <Button
            key={value}
            variant={status === value ? "default" : "secondary"}
            onClick={() => setStatus(value)}
          >
            {value === "PENDING" ? "Chờ duyệt" : value === "APPROVED" ? "Đã duyệt" : "Đã từ chối"}
          </Button>
        ))}
      </div>

      {state.status === "loading" ? <Skeleton className="h-24 rounded-card" /> : null}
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
        <ul className="space-y-3">
          {state.data.map((club) => (
            <li key={club.id}>
              <Card>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{club.name}</p>
                    <p className="mt-0.5 text-meta text-muted-foreground">
                      {club.memberCount} thành viên đang hoạt động · tạo{" "}
                      {new Date(club.createdAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                  {club.status === "PENDING" ? (
                    <div className="flex gap-2">
                      <Button disabled={busyId === club.id} onClick={() => decide(club, "APPROVED")}>
                        Duyệt
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busyId === club.id}
                        onClick={() => decide(club, "REJECTED")}
                      >
                        Từ chối
                      </Button>
                    </div>
                  ) : (
                    <Badge variant={club.status === "APPROVED" ? "success" : "neutral"}>
                      {club.status === "APPROVED" ? "Đã duyệt" : "Đã từ chối"}
                    </Badge>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function DepartmentsSection() {
  const { toast } = useToast();
  const [reload, setReload] = useState(0);
  const state = useApi<AdminDepartment[]>("/admin/departments", reload);
  const [emails, setEmails] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  async function addStaff(departmentId: number) {
    const email = (emails[departmentId] ?? "").trim();
    if (!email) {
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/departments/${departmentId}/staff`, { method: "POST", body: { email } });
      toast({ title: "Đã gán quyền quản lý khoa", variant: "success" });
      setEmails((value) => ({ ...value, [departmentId]: "" }));
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function removeStaff(departmentId: number, userId: number) {
    setBusy(true);
    try {
      await api(`/admin/departments/${departmentId}/staff/${userId}`, { method: "DELETE" });
      toast({ title: "Đã gỡ quyền quản lý khoa", variant: "success" });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  if (state.status === "loading") {
    return <Skeleton className="h-24 rounded-card" />;
  }
  if (state.status === "error") {
    return <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />;
  }

  return (
    <ul className="space-y-3">
      {state.data.map((department) => (
        <li key={department.id}>
          <Card>
            <CardContent className="space-y-3 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                {department.logoUrl ? (
                  <img
                    src={department.logoUrl}
                    alt=""
                    loading="lazy"
                    className="size-7 shrink-0 rounded-control object-contain"
                  />
                ) : null}
                {department.name}
              </p>

              {department.staff.length === 0 ? (
                <p className="text-meta text-muted-foreground">Chưa có cán bộ nào được gán.</p>
              ) : (
                <ul className="space-y-1.5">
                  {department.staff.map(({ user }) => (
                    <li key={user.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="font-medium text-foreground">{user.name}</span>
                      <span className="text-meta text-muted-foreground">{user.email}</span>
                      <Badge variant="neutral">{user.role}</Badge>
                      <Button
                        variant="ghost"
                        className="ml-auto text-destructive"
                        disabled={busy}
                        onClick={() => removeStaff(department.id, user.id)}
                      >
                        Gỡ
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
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
                  Gán cán bộ
                </Button>
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function TagsSection() {
  const [reload, setReload] = useState(0);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [names, setNames] = useState<Record<number, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<TopicTag | null>(null);
  const [busy, setBusy] = useState(false);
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
    setBusy(true);
    try {
      await api("/admin/tags", { method: "POST", body: { name: name.trim(), slug } });
      toast({ title: "Đã tạo chủ đề", variant: "success" });
      setName("");
      setSlug("");
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function rename(tag: TopicTag) {
    const next = (names[tag.id] ?? tag.name).trim();
    if (!next || next === tag.name || busy) {
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/tags/${tag.id}`, { method: "PATCH", body: { name: next } });
      toast({ title: "Đã đổi tên chủ đề", variant: "success" });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteTarget || busy) {
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/tags/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Đã xoá chủ đề", variant: "success" });
      setDeleteTarget(null);
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <Card>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm font-medium text-foreground">Thêm chủ đề</p>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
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
              Tạo
            </Button>
          </div>
          <p className="text-meta text-muted-foreground">
            Mã chủ đề dùng cho bộ lọc trên URL: chữ thường, số và gạch nối.
          </p>
        </CardContent>
      </Card>

      {state.status === "loading" ? <Skeleton className="h-24 rounded-card" /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.length === 0 ? (
        <EmptyState title="Chưa có chủ đề" description="Tạo chủ đề đầu tiên ở khung phía trên." />
      ) : null}
      {state.status === "ready" && state.data.length > 0 ? (
        <ul className="space-y-2">
          {state.data.map((tag) => (
            <li key={tag.id}>
              <Card>
                <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <Input
                      aria-label={`Tên chủ đề ${tag.name}`}
                      value={names[tag.id] ?? tag.name}
                      maxLength={60}
                      onChange={(event) =>
                        setNames((value) => ({ ...value, [tag.id]: event.target.value }))
                      }
                    />
                    <p className="mt-1 text-meta text-muted-foreground">
                      /{tag.slug} · {tag.eventCount} sự kiện
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => rename(tag)}
                      disabled={busy || (names[tag.id] ?? tag.name).trim() === tag.name}
                    >
                      Đổi tên
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-destructive hover:bg-destructive-soft hover:text-destructive"
                      onClick={() => setDeleteTarget(tag)}
                    >
                      Xoá
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => (open ? null : setDeleteTarget(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá chủ đề?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.name} — chỉ xoá được khi chủ đề không còn sự kiện và không còn ai theo dõi.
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
  const [rescheduleTarget, setRescheduleTarget] = useState<AdminEventRow | null>(null);
  const [cancelling, setCancelling] = useState(false);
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

  return (
    <section className="space-y-4">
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
        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
          <SelectTrigger aria-label="Lọc theo trạng thái" className="sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            <SelectItem value="DRAFT">Nháp</SelectItem>
            <SelectItem value="PUBLISHED">Đã công bố</SelectItem>
            <SelectItem value="CANCELLED">Đã huỷ</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" variant="secondary" className="shrink-0">
          Tìm
        </Button>
      </form>

      {state.status === "loading" ? <Skeleton className="h-24 rounded-card" /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.data.length === 0 ? (
        <EmptyState title="Không có sự kiện" description="Thử từ khoá hoặc trạng thái khác." />
      ) : null}
      {state.status === "ready" && state.data.data.length > 0 ? (
        <ul className="space-y-2">
          {state.data.data.map((event) => (
            <li key={event.id}>
              <Card>
                <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{event.name}</p>
                    <p className="mt-0.5 text-meta text-muted-foreground">
                      {event.organizer.name} · {new Date(event.startTime).toLocaleDateString("vi-VN")} ·{" "}
                      {event.registeredCount} đăng ký
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={event.status === "CANCELLED" ? "destructive" : "neutral"}>
                      {event.status}
                    </Badge>
                    <Button asChild variant="secondary">
                      <Link to={`/events/${event.id}`}>Xem</Link>
                    </Button>
                    <Button asChild>
                      <Link to={`/manage/events/${event.id}/edit`}>Sửa</Link>
                    </Button>
                    {(event.status === "PUBLISHED" || event.status === "ONGOING") &&
                    new Date(event.startTime).getTime() > Date.now() ? (
                      <Button variant="secondary" onClick={() => setRescheduleTarget(event)}>
                        Dời lịch
                      </Button>
                    ) : null}
                    {event.status === "CANCELLED" ? null : (
                      <Button
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setCancelTarget(event)}
                      >
                        Huỷ
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}

      {state.status === "ready" && state.data.meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Trước
          </Button>
          <span>
            Trang {state.data.meta.page}/{state.data.meta.totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= state.data.meta.totalPages}
            onClick={() => setPage((value) => value + 1)}
          >
            Sau
          </Button>
        </div>
      ) : null}

      <RescheduleDialog
        event={rescheduleTarget}
        onOpenChange={(open) => !open && setRescheduleTarget(null)}
        onDone={() => {
          setRescheduleTarget(null);
          setReload((value) => value + 1);
        }}
      />

      <Dialog open={cancelTarget !== null} onOpenChange={(open) => (open ? null : setCancelTarget(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ sự kiện?</DialogTitle>
            <DialogDescription>
              {cancelTarget?.name} — sự kiện sẽ biến mất khỏi danh sách công khai và không nhận đăng ký
              nữa. Không hoàn tác được.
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

  async function changeRole(user: AdminUser, next: string) {
    setBusyId(user.id);
    try {
      await api(`/admin/users/${user.id}`, { method: "PATCH", body: { role: next } });
      toast({ title: "Đã đổi vai trò", variant: "success" });
      setReload((value) => value + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-5">
      <Card>
        <CardContent className="space-y-3 p-4">
          <h2 className="text-sm font-semibold text-foreground">Tạo tài khoản</h2>
          <div className="grid gap-2 sm:grid-cols-2">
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
            <Select
              value={form.role}
              onValueChange={(value) => setForm({ ...form, role: value })}
            >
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
          <Button onClick={createAccount} disabled={creating}>
            {creating ? "Đang tạo…" : "Tạo tài khoản"}
          </Button>
        </CardContent>
      </Card>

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

      {state.status === "loading" ? <Skeleton className="h-24 rounded-card" /> : null}
      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReload((value) => value + 1)} />
      ) : null}
      {state.status === "ready" && state.data.data.length === 0 ? (
        <EmptyState title="Không có tài khoản" description="Thử từ khoá khác." />
      ) : null}
      {state.status === "ready" && state.data.data.length > 0 ? (
        <ul className="space-y-2">
          {state.data.data.map((user) => (
            <li key={user.id}>
              <Card>
                <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
                    <p className="mt-0.5 text-meta text-muted-foreground">{user.email}</p>
                    {user.studentProfile ? (
                      <p className="text-meta text-muted-foreground">
                        {school.labels.studentId} {user.studentProfile.studentId}
                      </p>
                    ) : null}
                  </div>
                  <Select
                    value={user.role}
                    onValueChange={(value) => changeRole(user, value)}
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
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-meta text-muted-foreground">
        {state.status === "ready" ? `${state.data.meta.total} tài khoản` : ""}
      </p>
    </section>
  );
}
