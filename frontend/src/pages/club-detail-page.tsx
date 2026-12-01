import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { Logo } from "@/components/common/logo.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { ArrowLeftIcon, CalendarIcon, UsersIcon } from "@/components/icons.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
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
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { ApiError, api, uploadImage } from "@/lib/api.ts";
import { coverTint } from "@/lib/cover-tint.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDate, formatDayMonth, formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type {
  ApiEvent,
  ClubDetail,
  ClubDetailResponse,
  ClubMember,
  ClubMembersResponse,
  ClubPosition,
  JoinClubResponse,
  ListEventsResponse,
} from "@/types/api.ts";

const POSITION_LABEL: Record<ClubPosition, string> = {
  OWNER: "Chủ nhiệm",
  OFFICER: "Cán bộ",
  MEMBER: "Thành viên",
};

type ClubState =
  | { status: "loading" }
  | { status: "ready"; club: ClubDetail }
  | { status: "error"; message: string }
  | { status: "not-found" };

type MembersState =
  | { status: "loading" }
  | { status: "ready"; members: ClubMember[] }
  | { status: "error"; message: string };

type PendingState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; members: ClubMember[] }
  | { status: "error"; message: string };

type EventsState =
  | { status: "loading" }
  | { status: "ready"; events: ApiEvent[] }
  | { status: "error"; message: string };

type ConfirmState =
  | { kind: "leave" }
  | { kind: "decide"; member: ClubMember; action: "APPROVE" | "REJECT" };

function SectionHeading({
  id,
  index,
  title,
  meta,
}: {
  id: string;
  index: string;
  title: string;
  meta?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
      <h2
        id={id}
        className="flex items-baseline gap-2 text-lg font-semibold tracking-tight text-foreground"
      >
        <span className="text-caption font-semibold tabular-nums text-muted-foreground">
          {index}
        </span>
        {title}
      </h2>
      {meta ? <p className="text-meta text-muted-foreground">{meta}</p> : null}
    </div>
  );
}

function MemberListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 py-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}

function MemberRow({ member, showStudentId }: { member: ClubMember; showStudentId: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{member.name}</p>
        {showStudentId && member.studentId ? (
          <p className="mt-0.5 text-meta text-muted-foreground">
            {school.labels.studentId} {member.studentId}
            {member.className ? ` · ${member.className}` : ""}
          </p>
        ) : null}
      </div>
      <Badge variant={member.position === "MEMBER" ? "neutral" : "primary"}>
        {POSITION_LABEL[member.position]}
      </Badge>
    </li>
  );
}

function ClubEventRow({ event }: { event: ApiEvent }) {
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group flex items-center gap-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="w-14 shrink-0 border-r border-border pr-3 text-right">
          <span className="block text-sm font-semibold tabular-nums text-foreground">
            {formatDayMonth(event.startTime)}
          </span>
          <span className="block text-caption uppercase tracking-wide text-muted-foreground">
            {formatTime(event.startTime)}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground group-hover:text-primary">
            {event.name}
          </span>
          <span className="block truncate text-meta text-muted-foreground">
            {event.location}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="text-muted-foreground"
        >
          →
        </span>
      </Link>
    </li>
  );
}

export default function ClubDetailPage() {
  const { id } = useParams<{ id: string }>();
  const clubId = Number(id);
  const isValidId = Number.isInteger(clubId) && clubId > 0;

  const { status: authStatus, user } = useAuth();
  const { toast } = useToast();
  const dark = useDarkMode();

  const [club, setClub] = useState<ClubState>({ status: "loading" });
  const [members, setMembers] = useState<MembersState>({ status: "loading" });
  const [pending, setPending] = useState<PendingState>({ status: "idle" });
  const [events, setEvents] = useState<EventsState>({ status: "loading" });

  const [clubReload, setClubReload] = useState(0);
  const [membersReload, setMembersReload] = useState(0);
  const [eventsReload, setEventsReload] = useState(0);

  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [decidingId, setDecidingId] = useState<number | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useDocumentTitle(club.status === "ready" ? club.club.name : "Câu lạc bộ");

  useEffect(() => {
    if (!isValidId) {
      setClub({ status: "not-found" });
      return;
    }

    const controller = new AbortController();
    setClub({ status: "loading" });

    api<ClubDetailResponse>(`/clubs/${clubId}`, { signal: controller.signal })
      .then((response) => {
        setClub({ status: "ready", club: response.data });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setClub({ status: "not-found" });
          return;
        }
        setClub({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [clubId, isValidId, clubReload]);

  useEffect(() => {
    if (!isValidId) {
      return;
    }

    const controller = new AbortController();
    setMembers({ status: "loading" });

    api<ClubMembersResponse>(`/clubs/${clubId}/members?status=ACTIVE&limit=50`, {
      signal: controller.signal,
    })
      .then((response) => {
        setMembers({ status: "ready", members: response.data });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setMembers({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [clubId, isValidId, membersReload]);

  // The events API has no club filter, so the upcoming feed is filtered here.
  // shortcut: only the first 100 upcoming events are considered; add a server
  // filter when a single club can outgrow that page.
  useEffect(() => {
    if (!isValidId) {
      return;
    }

    const controller = new AbortController();
    setEvents({ status: "loading" });

    api<ListEventsResponse>("/events?timeframe=upcoming&limit=100", { signal: controller.signal })
      .then((response) => {
        setEvents({
          status: "ready",
          events: response.data.filter(
            (event) => event.organizer.type === "CLUB" && event.organizer.id === clubId,
          ),
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setEvents({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [clubId, isValidId, eventsReload]);

  // The pending queue is only meaningful for a manager; the server re-checks it.
  const canManage = club.status === "ready" && club.club.viewer?.canManage === true;

  useEffect(() => {
    if (!canManage) {
      setPending({ status: "idle" });
      return;
    }

    const controller = new AbortController();
    setPending({ status: "loading" });

    api<ClubMembersResponse>(`/clubs/${clubId}/members?status=PENDING&limit=50`, {
      signal: controller.signal,
    })
      .then((response) => {
        setPending({ status: "ready", members: response.data });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setPending({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [canManage, clubId]);

  function refreshAll() {
    setClubReload((token) => token + 1);
    setMembersReload((token) => token + 1);
  }

  async function handleJoin() {
    setBusy(true);
    try {
      await api<JoinClubResponse>(`/clubs/${clubId}/join`, { method: "POST" });
      toast({
        title: "Đã gửi đơn xin gia nhập",
        description: "Ban điều hành CLB sẽ duyệt đơn của bạn.",
        variant: "success",
      });
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
      refreshAll();
    }
  }

  async function handleLeave() {
    setBusy(true);
    try {
      await api(`/clubs/${clubId}/membership`, { method: "DELETE" });
      toast({ title: "Đã rời câu lạc bộ", variant: "success" });
      setConfirm(null);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusy(false);
      refreshAll();
    }
  }

  async function handleLogoFile(file: File | undefined) {
    if (!file || logoBusy) {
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

    setLogoBusy(true);
    try {
      const image = await uploadImage(file, "logos");
      const response = await api<{ data: { id: number; logoUrl: string | null } }>(
        `/clubs/${clubId}`,
        { method: "PATCH", body: { logoUrl: image.url } },
      );
      // Patch the loaded club instead of refetching: the logo is the only change.
      setClub((current) =>
        current.status === "ready"
          ? { status: "ready", club: { ...current.club, logoUrl: response.data.logoUrl } }
          : current,
      );
      toast({ title: "Đã cập nhật logo câu lạc bộ", variant: "success" });
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setLogoBusy(false);
    }
  }

  async function handleDecide(member: ClubMember, action: "APPROVE" | "REJECT") {
    setDecidingId(member.userId);
    try {
      await api(`/clubs/${clubId}/members/${member.userId}`, {
        method: "PATCH",
        body: { action },
      });
      // Update the queue in place so the officer sees the decision immediately.
      setPending((current) =>
        current.status === "ready"
          ? {
              status: "ready",
              members: current.members.filter((row) => row.userId !== member.userId),
            }
          : current,
      );
      toast({
        title: action === "APPROVE" ? "Đã duyệt đơn gia nhập" : "Đã từ chối đơn gia nhập",
        description: member.name,
        variant: "success",
      });
      setConfirm(null);
      if (action === "APPROVE") {
        refreshAll();
      }
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
      setConfirm(null);
    } finally {
      setDecidingId(null);
    }
  }

  if (club.status === "loading") {
    return (
      <div className="space-y-6">
        <SlowServerNotice />
        <div className="space-y-4 rounded-card border border-border bg-card p-5 sm:p-8">
          <Skeleton className="size-16 rounded-card" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-3">
            <Skeleton className="h-4 w-32" />
            <MemberListSkeleton />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <Skeleton className="h-44 w-full rounded-card" />
        </div>
      </div>
    );
  }

  if (club.status === "not-found") {
    return (
      <div className="mx-auto w-full max-w-2xl py-8">
        <EmptyState
          icon={<UsersIcon className="size-5" />}
          title="Không tìm thấy câu lạc bộ"
          description="Câu lạc bộ không tồn tại hoặc chưa được duyệt."
          action={
            <Button asChild variant="secondary">
              <Link to="/clubs">Về danh sách câu lạc bộ</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (club.status === "error") {
    return (
      <div className="space-y-6">
        <SlowServerNotice />
        <ErrorState
          message={club.message}
          onRetry={isValidId ? () => setClubReload((token) => token + 1) : undefined}
        />
        <div className="text-center">
          <Button asChild variant="secondary">
            <Link to="/clubs">Về danh sách câu lạc bộ</Link>
          </Button>
        </div>
      </div>
    );
  }

  const detail = club.club;
  const membership = detail.viewer?.myMembership ?? null;
  const isManager = detail.viewer?.canManage === true;
  const canEditLogo = isManager || user?.role === "ADMIN";
  const pendingRows = pending.status === "ready" ? pending.members : [];
  const upcoming = events.status === "ready" ? events.events : [];
  const tint = coverTint(detail.name);
  const initial = detail.name.trim().charAt(0).toUpperCase();

  const joinCtaClassName =
    "min-h-11 w-full px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

  function renderMembershipAction() {
    if (detail.viewer === null) {
      return (
        <StarBorder
          as={Link}
          to="/login"
          state={{ from: `/clubs/${clubId}` }}
          radius={8}
          thickness={1}
          duration={7}
          hover="brighten"
          backgroundColor="var(--color-primary)"
          textColor="var(--color-primary-foreground)"
          color={dark ? "#6f9bff" : "#155eef"}
          trailColor={dark ? "#a78bfa" : "#7c3aed"}
          borderColor="rgba(255,255,255,0.28)"
          className={joinCtaClassName}
        >
          Đăng nhập để xin gia nhập
        </StarBorder>
      );
    }

    if (membership?.status === "PENDING") {
      return (
        <Button disabled variant="secondary" className="w-full">
          Đang chờ duyệt
        </Button>
      );
    }

    if (membership?.status === "ACTIVE") {
      return (
        <Button
          variant="destructive"
          className="w-full"
          onClick={() => setConfirm({ kind: "leave" })}
          disabled={busy}
        >
          Rời CLB
        </Button>
      );
    }

    if (authStatus === "authenticated" && user && user.role !== "STUDENT") {
      return (
        <Button disabled variant="secondary" className="w-full">
          Chỉ sinh viên có thể tham gia
        </Button>
      );
    }

    return (
      <StarBorder
        onClick={handleJoin}
        disabled={busy}
        radius={8}
        thickness={1}
        duration={7}
        hover="brighten"
        backgroundColor="var(--color-primary)"
        textColor="var(--color-primary-foreground)"
        color={dark ? "#6f9bff" : "#155eef"}
        trailColor={dark ? "#a78bfa" : "#7c3aed"}
        borderColor="rgba(255,255,255,0.28)"
        className={joinCtaClassName}
      >
        {busy ? "Đang gửi…" : "Xin gia nhập"}
      </StarBorder>
    );
  }

  function membershipNote() {
    if (detail.viewer === null) {
      return "Bạn cần đăng nhập để gửi đơn xin gia nhập.";
    }
    if (membership?.status === "PENDING") {
      return "Đơn của bạn đang chờ ban điều hành duyệt.";
    }
    if (membership?.status === "ACTIVE") {
      return `Vai trò của bạn: ${POSITION_LABEL[membership.position]}.`;
    }
    return "Sinh viên UIT có thể gửi đơn xin gia nhập.";
  }

  return (
    <div className="space-y-6">
      <SlowServerNotice />

      <Link
        to="/clubs"
        className="inline-flex items-center gap-1.5 rounded-control text-meta font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <ArrowLeftIcon className="size-4" />
        Danh sách câu lạc bộ
      </Link>

      <section className={cn("overflow-hidden rounded-card", tint.bg)}>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
          {detail.logoUrl ? (
            <Logo src={detail.logoUrl} tile className="size-16 rounded-card sm:size-20" />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-16 shrink-0 items-center justify-center rounded-card bg-card text-2xl font-semibold text-foreground sm:size-20 sm:text-3xl"
            >
              {initial}
            </span>
          )}

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
              Câu lạc bộ
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {detail.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {detail.status !== "APPROVED" ? <Badge variant="warning">Chưa duyệt</Badge> : null}
              <Badge variant="neutral">
                <UsersIcon className="size-3.5" />
                {detail.memberCount} thành viên
              </Badge>
              <Badge variant="outline" className="bg-card">
                Tạo ngày {formatDate(detail.createdAt)}
              </Badge>
            </div>
          </div>

          {canEditLogo ? (
            <div className="sm:ml-auto">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                tabIndex={-1}
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  // Reset so picking the same file twice still fires onChange.
                  event.target.value = "";
                  void handleLogoFile(file);
                }}
              />
              <Button
                variant="secondary"
                className="w-full sm:w-auto"
                disabled={logoBusy}
                onClick={() => logoInputRef.current?.click()}
              >
                {logoBusy ? "Đang tải ảnh…" : "Đổi logo"}
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        <aside className="lg:order-2">
          <div className="space-y-4 border-t border-border pt-5 lg:sticky lg:top-24">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
                    Tham gia
                  </p>
                  <p className="mt-1 text-meta text-muted-foreground">{membershipNote()}</p>
                </div>

                {renderMembershipAction()}

                <dl className="space-y-2 border-t border-border pt-4 text-meta">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Thành viên</dt>
                    <dd className="font-medium tabular-nums text-foreground">
                      {detail.memberCount}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Sự kiện sắp tới</dt>
                    <dd className="font-medium tabular-nums text-foreground">
                      {events.status === "ready" ? upcoming.length : "—"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Thành lập</dt>
                    <dd className="font-medium text-foreground">{formatDate(detail.createdAt)}</dd>
                  </div>
                </dl>

                <Link
                  to="/events"
                  className="inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-control border border-border px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  Xem lịch sự kiện
                  <span aria-hidden="true">→</span>
                </Link>
          </div>
        </aside>

        <div className="space-y-10 lg:order-1">
          <section aria-labelledby="club-about" className="space-y-3">
            <SectionHeading id="club-about" index="01" title="Giới thiệu" />
            <p className="max-w-2xl whitespace-pre-line text-body text-muted-foreground">
              {detail.description ?? "Câu lạc bộ này chưa có mô tả."}
            </p>
          </section>

          <section aria-labelledby="club-events" className="space-y-3">
            <SectionHeading
              id="club-events"
              index="02"
              title="Sự kiện sắp tới"
              meta={
                events.status === "ready"
                  ? `${upcoming.length} sự kiện`
                  : events.status === "error"
                    ? "Không tải được"
                    : undefined
              }
            />

            {events.status === "loading" ? <MemberListSkeleton rows={3} /> : null}

            {events.status === "error" ? (
              <ErrorState
                message={events.message}
                onRetry={() => setEventsReload((token) => token + 1)}
              />
            ) : null}

            {events.status === "ready" && upcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon className="size-5" />}
                title="Chưa có sự kiện sắp diễn ra"
                description="Khi câu lạc bộ công bố sự kiện mới, sự kiện sẽ hiện ở đây."
                action={
                  <Button asChild variant="secondary">
                    <Link to="/events">Xem tất cả sự kiện</Link>
                  </Button>
                }
              />
            ) : null}

            {upcoming.length > 0 ? (
              <ul className="divide-y divide-border border-y border-border">
                {upcoming.map((event) => (
                  <ClubEventRow key={event.id} event={event} />
                ))}
              </ul>
            ) : null}
          </section>

          <section aria-labelledby="club-members" className="space-y-3">
            <SectionHeading
              id="club-members"
              index="03"
              title="Thành viên đang hoạt động"
              meta={members.status === "ready" ? `${members.members.length} người` : undefined}
            />

            {members.status === "loading" ? <MemberListSkeleton /> : null}

            {members.status === "error" ? (
              <ErrorState
                message={members.message}
                onRetry={() => setMembersReload((token) => token + 1)}
              />
            ) : null}

            {members.status === "ready" && members.members.length === 0 ? (
              <EmptyState
                icon={<UsersIcon className="size-5" />}
                title="Chưa có thành viên đang hoạt động"
                description="Hãy là người đầu tiên gửi đơn xin gia nhập câu lạc bộ này."
              />
            ) : null}

            {members.status === "ready" && members.members.length > 0 ? (
              <ul className="divide-y divide-border border-y border-border">
                {members.members.map((member) => (
                  <MemberRow key={member.userId} member={member} showStudentId={isManager} />
                ))}
              </ul>
            ) : null}
          </section>

          {isManager ? (
            <section aria-labelledby="club-pending" className="space-y-3">
              <SectionHeading
                id="club-pending"
                index="04"
                title="Đơn xin gia nhập"
                meta={pending.status === "ready" ? `${pending.members.length} đơn chờ` : undefined}
              />

              {pending.status === "loading" ? <MemberListSkeleton rows={3} /> : null}

              {pending.status === "error" ? (
                <ErrorState message={pending.message} onRetry={refreshAll} />
              ) : null}

              {pending.status === "ready" && pending.members.length === 0 ? (
                <EmptyState
                  title="Không có đơn nào đang chờ"
                  description="Khi sinh viên gửi đơn xin gia nhập, đơn sẽ xuất hiện ở đây để bạn duyệt."
                />
              ) : null}

              {pendingRows.length > 0 ? (
                <ul className="divide-y divide-border border-y border-border">
                  {pendingRows.map((member) => (
                    <li
                      key={member.userId}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{member.name}</p>
                        {member.studentId ? (
                          <p className="mt-0.5 text-meta text-muted-foreground">
                            {school.labels.studentId} {member.studentId}
                            {member.className ? ` · ${member.className}` : ""}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          className="flex-1 sm:flex-none"
                          disabled={decidingId !== null}
                          onClick={() => setConfirm({ kind: "decide", member, action: "APPROVE" })}
                        >
                          Duyệt
                        </Button>
                        <Button
                          variant="secondary"
                          className="flex-1 sm:flex-none"
                          disabled={decidingId !== null}
                          onClick={() => setConfirm({ kind: "decide", member, action: "REJECT" })}
                        >
                          Từ chối
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>

      <Dialog open={confirm !== null} onOpenChange={(open) => (open ? undefined : setConfirm(null))}>
        <DialogContent>
          {confirm?.kind === "leave" ? (
            <>
              <DialogHeader>
                <DialogTitle>Rời câu lạc bộ?</DialogTitle>
                <DialogDescription>
                  Bạn sẽ không còn là thành viên của {detail.name}. Bạn có thể xin gia nhập lại sau.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>
                  Ở lại
                </Button>
                <Button variant="destructive" onClick={handleLeave} disabled={busy}>
                  {busy ? "Đang rời…" : "Rời CLB"}
                </Button>
              </DialogFooter>
            </>
          ) : null}

          {confirm?.kind === "decide" ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirm.action === "APPROVE" ? "Duyệt đơn gia nhập?" : "Từ chối đơn gia nhập?"}
                </DialogTitle>
                <DialogDescription>
                  {confirm.action === "APPROVE"
                    ? `${confirm.member.name} sẽ trở thành thành viên của ${detail.name}.`
                    : `${confirm.member.name} sẽ không được vào ${detail.name} lần này.`}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="secondary"
                  onClick={() => setConfirm(null)}
                  disabled={decidingId !== null}
                >
                  Huỷ
                </Button>
                <Button
                  variant={confirm.action === "APPROVE" ? "default" : "destructive"}
                  onClick={() => handleDecide(confirm.member, confirm.action)}
                  disabled={decidingId !== null}
                >
                  {decidingId !== null
                    ? "Đang xử lý…"
                    : confirm.action === "APPROVE"
                      ? "Duyệt"
                      : "Từ chối"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
