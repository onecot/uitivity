import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { Logo } from "@/components/common/logo.tsx";
import { ArrowLeftIcon, LinkIcon, UsersIcon } from "@/components/icons.tsx";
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
import { messageForError } from "@/lib/error-messages.ts";
import { formatDate } from "@/lib/format.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import type { AdminClub, AdminClubMember } from "@/types/api.ts";

type ClubPosition = AdminClubMember["position"];

const POSITION_LABEL: Record<ClubPosition, string> = {
  OWNER: "Chủ nhiệm",
  OFFICER: "Ban chủ nhiệm",
  MEMBER: "Thành viên",
};

const CLUB_STATUS_LABEL: Record<AdminClub["status"], string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đang hoạt động",
  REJECTED: "Đã từ chối",
};

const CLUB_STATUS_VARIANT: Record<AdminClub["status"], "warning" | "success" | "neutral"> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "neutral",
};

type LoadState =
  | { status: "loading" }
  | { status: "ready"; club: AdminClub }
  | { status: "error"; message: string };

export default function AdminClubDetailPage() {
  const { id } = useParams();
  const clubId = Number(id);
  const { toast } = useToast();

  const [reload, setReload] = useState(0);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [email, setEmail] = useState("");
  const [position, setPosition] = useState<ClubPosition>("OFFICER");
  const [search, setSearch] = useState("");
  const [positionFilter, setPositionFilter] = useState<"all" | ClubPosition>("all");
  const [memberBusy, setMemberBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    | { type: "position"; member: AdminClubMember; nextPosition: ClubPosition }
    | { type: "remove"; member: AdminClubMember }
    | null
  >(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useDocumentTitle(
    state.status === "ready" ? `${state.club.name} · Quản trị CLB` : "Quản trị câu lạc bộ",
  );

  useEffect(() => {
    if (!Number.isInteger(clubId) || clubId <= 0) {
      setState({ status: "error", message: "Mã câu lạc bộ không hợp lệ." });
      return;
    }

    let cancelled = false;
    setState({ status: "loading" });

    api<{ data: AdminClub }>(`/admin/clubs/${clubId}`)
      .then((res) => {
        if (!cancelled) {
          setState({ status: "ready", club: res.data });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: "error", message: messageForError(error) });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clubId, reload]);

  async function handleLogoChange(file: File | undefined) {
    if (!file) return;
    setLogoBusy(true);
    try {
      const logoUrl = await uploadImage(file, "logos");
      await api(`/admin/clubs/${clubId}`, { method: "PATCH", body: { logoUrl } });
      toast({ title: "Đã cập nhật logo câu lạc bộ", variant: "success" });
      setReload((v) => v + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setLogoBusy(false);
    }
  }

  async function handleAssignMember(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setMemberBusy(true);
    try {
      await api(`/admin/clubs/${clubId}/members`, {
        method: "POST",
        body: { email: trimmed, position },
      });
      setEmail("");
      toast({ title: "Đã gán quyền thành viên CLB", variant: "success" });
      setReload((v) => v + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setMemberBusy(false);
    }
  }

  async function handleChangePosition(member: AdminClubMember, nextPosition: ClubPosition) {
    if (member.position === nextPosition) return;
    setMemberBusy(true);
    try {
      await api(`/admin/clubs/${clubId}/members`, {
        method: "POST",
        body: { email: member.email, position: nextPosition },
      });
      toast({ title: `Đã đổi chức vụ của ${member.name}`, variant: "success" });
      setConfirmAction(null);
      setReload((v) => v + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setMemberBusy(false);
    }
  }

  async function handleRemoveMember(member: AdminClubMember) {
    setMemberBusy(true);
    try {
      await api(`/admin/clubs/${clubId}/members/${member.userId}`, { method: "DELETE" });
      toast({ title: `Đã gỡ ${member.name} khỏi CLB`, variant: "success" });
      setConfirmAction(null);
      setReload((v) => v + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setMemberBusy(false);
    }
  }

  const backLink = (
    <Link
      to="/admin/clubs"
      className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" />
      CLB & quyền
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="space-y-6" aria-hidden="true">
        {backLink}
        <Skeleton className="h-24 w-full rounded-card" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-4">
        {backLink}
        <ErrorState message={state.message} onRetry={() => setReload((v) => v + 1)} />
      </div>
    );
  }

  const { club } = state;
  const members = club.members ?? [];
  const filteredMembers = members.filter((member) => {
    if (positionFilter !== "all" && member.position !== positionFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      member.name.toLowerCase().includes(q) ||
      member.email.toLowerCase().includes(q) ||
      (member.studentId?.toLowerCase().includes(q) ?? false)
    );
  });

  const ownerCount = members.filter((m) => m.position === "OWNER").length;
  const officerCount = members.filter((m) => m.position === "OFFICER").length;

  return (
    <div className="space-y-6">
      {backLink}

      <input
        ref={logoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void handleLogoChange(file);
        }}
      />

      <header className="space-y-4 border-b border-border pb-5">
        <div className="flex flex-wrap items-start gap-4">
          {club.logoUrl ? (
            <Logo tile src={club.logoUrl} className="size-14 shrink-0" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-control bg-primary-soft text-lg font-semibold uppercase text-primary">
              {club.name.trim().charAt(0) || "?"}
            </span>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={CLUB_STATUS_VARIANT[club.status]}>
                {CLUB_STATUS_LABEL[club.status]}
              </Badge>
              <span className="text-meta text-muted-foreground">
                Thành lập {formatDate(club.createdAt)}
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {club.name}
            </h1>
            {club.description ? (
              <p className="text-sm text-muted-foreground">{club.description}</p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link to={`/clubs/${club.id}`}>
              <LinkIcon className="size-3.5" />
              Trang công khai
            </Link>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={logoBusy}
            onClick={() => logoInputRef.current?.click()}
            className="border-primary/30 bg-primary-soft text-primary hover:bg-primary/15"
          >
            {logoBusy ? "Đang tải ảnh…" : "Đổi logo"}
          </Button>
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-3">
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Thành viên
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">{members.length}</dd>
        </div>
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Chủ nhiệm
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-primary">{ownerCount}</dd>
        </div>
        <div className="rounded-card border border-border bg-card p-3.5">
          <dt className="text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Ban chủ nhiệm
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">{officerCount}</dd>
        </div>
      </dl>

      {club.status === "APPROVED" ? (
        <section className="rounded-card border border-border bg-card p-4">
          <h2 className="text-sm font-semibold text-foreground">Thêm hoặc gán quyền thành viên</h2>
          <p className="mt-0.5 text-meta text-muted-foreground">
            Nhập email tài khoản sinh viên để thêm vào CLB hoặc nâng chức vụ ngay.
          </p>
          <form onSubmit={handleAssignMember} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              aria-label="Email sinh viên"
              placeholder="Email sinh viên (@gm.uit.edu.vn)…"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <Select
              value={position}
              onValueChange={(value) => setPosition(value as ClubPosition)}
            >
              <SelectTrigger aria-label="Chức vụ" className="shrink-0 sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OWNER">Chủ nhiệm</SelectItem>
                <SelectItem value="OFFICER">Ban chủ nhiệm</SelectItem>
                <SelectItem value="MEMBER">Thành viên</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" disabled={memberBusy || !email.trim()} className="shrink-0">
              {memberBusy && !confirmAction ? "Đang xử lý…" : "Gán quyền"}
            </Button>
          </form>
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            type="search"
            aria-label="Tìm thành viên"
            placeholder="Tìm theo tên, MSSV hoặc email…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="sm:max-w-xs"
          />
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "Tất cả"],
                ["OWNER", "Chủ nhiệm"],
                ["OFFICER", "Ban chủ nhiệm"],
                ["MEMBER", "Thành viên"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={positionFilter === key ? "default" : "secondary"}
                onClick={() => setPositionFilter(key)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <EmptyState
            icon={<UsersIcon className="size-5" />}
            title="Không có thành viên nào"
            description={
              members.length === 0
                ? "CLB này chưa có thành viên đang hoạt động."
                : "Không tìm thấy thành viên khớp với bộ lọc hiện tại."
            }
            action={
              members.length > 0 && (search.trim() !== "" || positionFilter !== "all") ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setPositionFilter("all");
                  }}
                >
                  Xoá bộ lọc
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border bg-card">
            {filteredMembers.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-center gap-3 px-4 py-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primary-soft text-xs font-semibold uppercase text-primary">
                  {member.name.trim().charAt(0) || "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{member.name}</p>
                  <p className="truncate text-meta text-muted-foreground">
                    {member.email}
                    {member.studentId ? ` · ${member.studentId}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Select
                    value={member.position}
                    disabled={memberBusy}
                    onValueChange={(value) => {
                      const nextPosition = value as ClubPosition;
                      if (nextPosition !== member.position) {
                        setConfirmAction({ type: "position", member, nextPosition });
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label={`Đổi chức vụ của ${member.name}`}
                      className="w-40 shrink-0"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OWNER">{POSITION_LABEL.OWNER}</SelectItem>
                      <SelectItem value="OFFICER">{POSITION_LABEL.OFFICER}</SelectItem>
                      <SelectItem value="MEMBER">{POSITION_LABEL.MEMBER}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="destructive-ghost"
                    size="sm"
                    disabled={memberBusy}
                    onClick={() => setConfirmAction({ type: "remove", member })}
                  >
                    {memberBusy &&
                    confirmAction?.type === "remove" &&
                    confirmAction.member.userId === member.userId
                      ? "Đang gỡ…"
                      : "Gỡ"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && !memberBusy) setConfirmAction(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.type === "remove"
                ? "Gỡ thành viên khỏi CLB?"
                : "Đổi chức vụ thành viên?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.type === "remove"
                ? `Gỡ ${confirmAction.member.name} (${confirmAction.member.email}) khỏi danh sách thành viên hoạt động của ${club.name}.`
                : confirmAction?.type === "position"
                  ? `Đổi chức vụ của ${confirmAction.member.name} từ ${POSITION_LABEL[confirmAction.member.position]} sang ${POSITION_LABEL[confirmAction.nextPosition]}.`
                  : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setConfirmAction(null)}
              disabled={memberBusy}
            >
              Giữ lại
            </Button>
            <Button
              variant={confirmAction?.type === "remove" ? "destructive" : "default"}
              disabled={memberBusy}
              onClick={() => {
                if (!confirmAction) return;
                if (confirmAction.type === "remove") {
                  void handleRemoveMember(confirmAction.member);
                } else {
                  void handleChangePosition(confirmAction.member, confirmAction.nextPosition);
                }
              }}
            >
              {memberBusy
                ? confirmAction?.type === "remove"
                  ? "Đang gỡ…"
                  : "Đang xử lý…"
                : confirmAction?.type === "remove"
                  ? "Gỡ"
                  : "Xác nhận"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
