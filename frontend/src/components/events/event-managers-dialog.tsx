import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ErrorState } from "@/components/common/error-state.tsx";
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
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { ApiError, api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";

/** Mirrors GET /events/:id/managers; `types/api.ts` belongs to another slice. */
type EventManager = { id: number; name: string; email: string };

type ManagersState =
  | { status: "loading" }
  | { status: "ready"; managers: EventManager[] }
  | { status: "error"; message: string };

const MANAGER_ERRORS: Record<string, string> = {
  USER_NOT_FOUND: "Không tìm thấy tài khoản nào dùng email này.",
  ALREADY_MANAGER: "Người này đã quản lý sự kiện rồi.",
  FORBIDDEN: "Chỉ quản lý đơn vị hoặc quản trị viên mới thêm, xoá được người quản lý.",
};

function managerError(error: unknown): string {
  if (error instanceof ApiError && MANAGER_ERRORS[error.code]) {
    return MANAGER_ERRORS[error.code];
  }
  return messageForError(error);
}

/**
 * Co-organizers of one event: everyone listed manages the event like the unit
 * manager, so the list stays short and the email field is the one way in.
 */
export function EventManagersDialog({
  event,
  onOpenChange,
}: {
  event: { id: number; name: string } | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const [state, setState] = useState<ManagersState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<number | null>(null);

  useEffect(() => {
    if (!event) {
      return;
    }

    const controller = new AbortController();
    setState({ status: "loading" });
    setEmail("");
    setError(null);
    setConfirmingRemoveId(null);

    api<{ data: EventManager[] }>(`/events/${event.id}/managers`, {
      signal: controller.signal,
    })
      .then((response) => setState({ status: "ready", managers: response.data }))
      .catch((failure: unknown) => {
        if (failure instanceof DOMException && failure.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: managerError(failure) });
      });

    return () => controller.abort();
  }, [event, reloadToken]);

  async function handleAdd(submit: FormEvent) {
    submit.preventDefault();
    const trimmed = email.trim();
    if (!event || !trimmed || busy) {
      return;
    }

    setBusy("add");
    setError(null);
    try {
      await api(`/events/${event.id}/managers`, {
        method: "POST",
        body: { email: trimmed },
      });
      setEmail("");
      toast({ title: "Đã thêm người quản lý", variant: "success" });
      setReloadToken((token) => token + 1);
    } catch (failure) {
      setError(managerError(failure));
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove(manager: EventManager) {
    if (!event || busy) {
      return;
    }

    setBusy(`remove-${manager.id}`);
    setError(null);
    try {
      await api(`/events/${event.id}/managers/${manager.id}`, { method: "DELETE" });
      setConfirmingRemoveId(null);
      toast({ title: `Đã xoá ${manager.name}`, variant: "success" });
      setReloadToken((token) => token + 1);
    } catch (failure) {
      setError(managerError(failure));
    } finally {
      setBusy(null);
    }
  }

  const managers = state.status === "ready" ? state.managers : [];

  return (
    <Dialog open={event !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Người quản lý</DialogTitle>
          <DialogDescription>
            {event?.name} — người được thêm có toàn quyền như quản lý đơn vị: sửa, công bố,
            điểm danh vé.
          </DialogDescription>
        </DialogHeader>

        {state.status === "loading" ? (
          <div className="mt-4 divide-y divide-border border-y border-border" aria-hidden="true">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 py-3">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
                <Skeleton className="h-7 w-12 rounded-control" />
              </div>
            ))}
          </div>
        ) : null}

        {state.status === "error" ? (
          <div className="mt-4">
            <ErrorState
              message={state.message}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          </div>
        ) : null}

        {state.status === "ready" && managers.length === 0 ? (
          <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
            Chưa có người quản lý nào. Thêm đồng nghiệp bằng email bên dưới để họ cùng quản lý
            sự kiện này.
          </p>
        ) : null}

        {managers.length > 0 ? (
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {managers.map((manager) => (
              <li
                key={manager.id}
                className="flex min-w-0 items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{manager.name}</p>
                  <p className="truncate text-meta text-muted-foreground">{manager.email}</p>
                </div>
                {confirmingRemoveId === manager.id ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy !== null}
                      onClick={() => setConfirmingRemoveId(null)}
                    >
                      Hủy
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={busy !== null}
                      onClick={() => handleRemove(manager)}
                    >
                      {busy === `remove-${manager.id}` ? "Đang xoá…" : "Xác nhận xóa"}
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="destructive-ghost"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => setConfirmingRemoveId(manager.id)}
                  >
                    Xoá
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        <form onSubmit={handleAdd} className="mt-4 space-y-2">
          <label htmlFor="manager-email" className="text-sm font-medium text-foreground">
            Thêm bằng email
          </label>
          <div className="flex gap-2">
            <Input
              id="manager-email"
              type="email"
              value={email}
              placeholder="ten@uit.edu.vn"
              autoComplete="off"
              maxLength={191}
              onChange={(input) => setEmail(input.target.value)}
            />
            <Button type="submit" disabled={busy !== null || email.trim() === ""}>
              {busy === "add" ? "Đang thêm…" : "Thêm"}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </form>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
