import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { RefreshIcon, TicketIcon } from "@/components/icons.tsx";
import { TicketCard } from "@/components/tickets/ticket-card.tsx";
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
import { api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { formatEventTime } from "@/lib/format.ts";
import type { MyRegistration, MyRegistrationsResponse } from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string };

type TicketGroup = { key: string; title: string; tickets: MyRegistration[] };

function sortByStart(a: MyRegistration, b: MyRegistration) {
  return new Date(a.event.startTime).getTime() - new Date(b.event.startTime).getTime();
}

/**
 * Three buckets the user can reason about: seats for events that have not ended,
 * waitlist entries, and everything already over (cancelled, attended, ended).
 */
function groupTickets(tickets: MyRegistration[]): TicketGroup[] {
  const now = Date.now();
  const upcoming: MyRegistration[] = [];
  const waiting: MyRegistration[] = [];
  const history: MyRegistration[] = [];

  for (const ticket of tickets) {
    if (ticket.status === "WAITLISTED") {
      waiting.push(ticket);
      continue;
    }
    if (
      ticket.status === "CANCELLED" ||
      ticket.checkedInAt !== null ||
      new Date(ticket.event.endTime).getTime() <= now
    ) {
      history.push(ticket);
      continue;
    }
    upcoming.push(ticket);
  }

  upcoming.sort(sortByStart);
  waiting.sort(
    (a, b) =>
      (a.waitlistPosition ?? Number.MAX_SAFE_INTEGER) -
        (b.waitlistPosition ?? Number.MAX_SAFE_INTEGER) || sortByStart(a, b),
  );
  history.sort((a, b) => sortByStart(b, a));

  return [
    { key: "upcoming", title: "Sắp diễn ra", tickets: upcoming },
    { key: "waiting", title: "Danh sách chờ", tickets: waiting },
    { key: "history", title: "Đã huỷ / đã tham dự", tickets: history },
  ].filter((group) => group.tickets.length > 0);
}

function TicketListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="space-y-3 rounded-card border border-border bg-card p-4">
          <Skeleton className="h-5 w-28 rounded-full" />
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export default function TicketsPage() {
  useDocumentTitle("Vé của tôi");
  const { user } = useAuth();
  const { toast } = useToast();

  const [tickets, setTickets] = useState<MyRegistration[]>([]);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [selected, setSelected] = useState<MyRegistration | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MyRegistration | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api<MyRegistrationsResponse>("/me/registrations", { signal: controller.signal })
      .then((response) => {
        setTickets(response.data);
        setState({ status: "ready" });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [reloadToken]);

  async function confirmCancel() {
    if (!cancelTarget) {
      return;
    }

    setCancelling(true);
    try {
      await api<void>(`/registrations/${cancelTarget.id}`, { method: "DELETE" });
      toast({ title: "Đã huỷ vé", variant: "success" });
      setCancelTarget(null);
      setSelected(null);
      setReloadToken((token) => token + 1);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setCancelling(false);
    }
  }

  const groups = groupTickets(tickets);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Vé của tôi
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mã QR để điểm danh và các suất đang chờ.
          </p>
        </div>
        <Button
          variant="secondary"
          className="shrink-0 px-3"
          onClick={() => setReloadToken((token) => token + 1)}
          aria-label="Làm mới danh sách vé"
        >
          <RefreshIcon />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      </div>

      {state.status === "loading" ? <TicketListSkeleton /> : null}

      {state.status === "error" ? (
        <ErrorState
          message={state.message}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {state.status === "ready" && tickets.length === 0 ? (
        <EmptyState
          icon={<TicketIcon className="size-5" />}
          title="Bạn chưa đăng ký sự kiện nào"
          description="Khám phá các sự kiện đang mở đăng ký và giữ chỗ của bạn."
          action={
            <Button asChild>
              <Link to="/">Xem danh sách sự kiện</Link>
            </Button>
          }
        />
      ) : null}

      {state.status === "ready" && groups.length > 0 ? (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.key} className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">
                {group.title}{" "}
                <span className="font-normal text-muted-foreground">({group.tickets.length})</span>
              </h2>
              <ul className="space-y-3">
                {group.tickets.map((ticket) => (
                  <li key={ticket.id}>
                    <TicketCard ticket={ticket} onOpenQr={setSelected} onCancel={setCancelTarget} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-sm">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="pr-8">{selected.event.name}</DialogTitle>
                <DialogDescription>
                  {formatEventTime(selected.event.startTime, selected.event.endTime)} ·{" "}
                  {selected.event.location}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 rounded-card border border-border bg-card p-3">
                {selected.qrToken ? (
                  <QRCodeSVG
                    value={selected.qrToken}
                    size={480}
                    level="M"
                    marginSize={2}
                    // CSS variables keep the QR on the same palette as the app.
                    fgColor="var(--color-qr-ink)"
                    bgColor="var(--color-qr-paper)"
                    className="h-auto w-full"
                    title={`Mã QR vé ${selected.event.name}`}
                  />
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Vé này chưa có mã QR. Tải lại sau khi bạn được nâng từ danh sách chờ.
                  </p>
                )}
              </div>

              <div className="mt-3 space-y-0.5 text-center">
                <p className="text-sm font-medium text-foreground">{user?.name}</p>
                {user?.studentProfile ? (
                  <p className="text-xs text-muted-foreground">
                    {school.labels.studentId} {user.studentProfile.studentId}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Đưa mã này cho ban tổ chức tại cửa.
                </p>
              </div>

              <DialogFooter>
                <Button variant="secondary" onClick={() => setSelected(null)}>
                  Đóng
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Huỷ vé?</DialogTitle>
            <DialogDescription>
              {cancelTarget?.event.name}
              {cancelTarget?.status === "REGISTERED"
                ? " — nếu bạn đang giữ chỗ, người đầu tiên trong danh sách chờ sẽ được nâng lên."
                : " — vé khỏi danh sách chờ và không thể hoàn tác."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCancelTarget(null)} disabled={cancelling}>
              Giữ vé
            </Button>
            <Button variant="destructive" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? "Đang huỷ…" : "Huỷ vé"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
