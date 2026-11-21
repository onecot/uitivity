import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { UsersIcon } from "@/components/icons.tsx";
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
import { ApiError, api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDate } from "@/lib/format.ts";
import type {
  ClubDetail,
  ClubDetailResponse,
  ClubMember,
  ClubMembersResponse,
  ClubPosition,
  JoinClubResponse,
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

type ConfirmState =
  | { kind: "leave" }
  | { kind: "decide"; member: ClubMember; action: "APPROVE" | "REJECT" };

function MemberListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-card" />
      ))}
    </div>
  );
}

function MemberRow({ member, showStudentId }: { member: ClubMember; showStudentId: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-card border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{member.name}</p>
        {showStudentId && member.studentId ? (
          <p className="mt-0.5 text-xs text-muted-foreground">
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

export default function ClubDetailPage() {
  const { id } = useParams<{ id: string }>();
  const clubId = Number(id);
  const isValidId = Number.isInteger(clubId) && clubId > 0;

  const { status: authStatus, user } = useAuth();
  const { toast } = useToast();

  const [club, setClub] = useState<ClubState>({ status: "loading" });
  const [members, setMembers] = useState<MembersState>({ status: "loading" });
  const [pending, setPending] = useState<PendingState>({ status: "idle" });

  const [clubReload, setClubReload] = useState(0);
  const [membersReload, setMembersReload] = useState(0);

  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [decidingId, setDecidingId] = useState<number | null>(null);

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
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-10 w-40 rounded-control" />
        </div>
        <MemberListSkeleton />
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
  const pendingRows = pending.status === "ready" ? pending.members : [];

  function renderMembershipAction() {
    if (detail.viewer === null) {
      return (
        <Button asChild className="w-full sm:w-auto">
          <Link to="/login" state={{ from: `/clubs/${clubId}` }}>
            Đăng nhập để xin gia nhập
          </Link>
        </Button>
      );
    }

    if (membership?.status === "PENDING") {
      return (
        <Button disabled variant="secondary" className="w-full sm:w-auto">
          Đang chờ duyệt
        </Button>
      );
    }

    if (membership?.status === "ACTIVE") {
      return (
        <Button
          variant="destructive"
          className="w-full sm:w-auto"
          onClick={() => setConfirm({ kind: "leave" })}
          disabled={busy}
        >
          Rời CLB
        </Button>
      );
    }

    if (authStatus === "authenticated" && user && user.role !== "STUDENT") {
      return (
        <Button disabled variant="secondary" className="w-full sm:w-auto">
          Chỉ sinh viên có thể tham gia câu lạc bộ
        </Button>
      );
    }

    return (
      <Button className="w-full sm:w-auto" onClick={handleJoin} disabled={busy}>
        {busy ? "Đang gửi…" : "Xin gia nhập"}
      </Button>
    );
  }

  return (
    <div className="space-y-8">
      <SlowServerNotice />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {detail.name}
            </h1>
            {detail.status !== "APPROVED" ? <Badge variant="warning">Chưa duyệt</Badge> : null}
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {detail.description ?? "Câu lạc bộ này chưa có mô tả."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">
              <UsersIcon className="size-3.5" />
              {detail.memberCount} thành viên
            </Badge>
            <Badge variant="outline">Tạo ngày {formatDate(detail.createdAt)}</Badge>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:items-end">{renderMembershipAction()}</div>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">Thành viên đang hoạt động</h2>
          {members.status === "ready" ? (
            <p className="text-sm text-muted-foreground">{members.members.length} người</p>
          ) : null}
        </div>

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
          <ul className="space-y-2">
            {members.members.map((member) => (
              <MemberRow key={member.userId} member={member} showStudentId={isManager} />
            ))}
          </ul>
        ) : null}
      </section>

      {isManager ? (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">Đơn xin gia nhập</h2>
            {pending.status === "ready" ? (
              <p className="text-sm text-muted-foreground">{pending.members.length} đơn chờ</p>
            ) : null}
          </div>

          {pending.status === "loading" ? <MemberListSkeleton rows={3} /> : null}

          {pending.status === "error" ? <ErrorState message={pending.message} /> : null}

          {pending.status === "ready" && pending.members.length === 0 ? (
            <EmptyState
              title="Không có đơn nào đang chờ"
              description="Khi sinh viên gửi đơn xin gia nhập, đơn sẽ xuất hiện ở đây để bạn duyệt."
            />
          ) : null}

          {pendingRows.length > 0 ? (
            <ul className="space-y-2">
              {pendingRows.map((member) => (
                <li
                  key={member.userId}
                  className="flex flex-col gap-3 rounded-card border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{member.name}</p>
                    {member.studentId ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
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
