import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { AgendaList } from "@/components/calendar/agenda-list.tsx";
import { MonthGrid } from "@/components/calendar/month-grid.tsx";
import { CalendarIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  buildMonthGrid,
  currentMonth,
  dayHeading,
  groupByDay,
  monthKey,
  monthLabel,
  shiftMonth,
  vietnamDateKey,
  type YearMonth,
} from "@/lib/calendar.ts";
import { api } from "@/lib/api.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent, ListEventsResponse, MyRegistrationsResponse } from "@/types/api.ts";

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

type EventsState =
  | { status: "loading" }
  | { status: "ready"; events: ApiEvent[] }
  | { status: "error"; message: string };

type CalendarViewProps = {
  month: YearMonth;
  onMonthChange: (month: YearMonth) => void;
};

/**
 * Calendar mode for `/events`. It loads every page of `GET /events` once (the
 * list mode keeps its own paged request) and filters in the browser, so
 * changing month or filters never hits the API again.
 */
export function CalendarView({ month, onMonthChange }: CalendarViewProps) {
  const { status: authStatus } = useAuth();
  const [state, setState] = useState<EventsState>({ status: "loading" });
  const [registeredIds, setRegisteredIds] = useState<Set<number> | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState("");
  const [organizerKey, setOrganizerKey] = useState("all");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    async function loadAllPages(): Promise<ApiEvent[]> {
      const first = await api<ListEventsResponse>(`/events?page=1&limit=${PAGE_SIZE}`, {
        signal: controller.signal,
      });
      const events = [...first.data];
      const lastPage = Math.min(first.meta.totalPages, MAX_PAGES);

      for (let page = 2; page <= lastPage; page += 1) {
        const next = await api<ListEventsResponse>(`/events?page=${page}&limit=${PAGE_SIZE}`, {
          signal: controller.signal,
        });
        events.push(...next.data);
      }

      return events;
    }

    loadAllPages()
      .then((events) => {
        setState({ status: "ready", events });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [reloadToken]);

  // The "Tôi đã đăng ký" filter is optional: a failure hides it instead of
  // breaking the calendar.
  useEffect(() => {
    if (authStatus !== "authenticated") {
      setRegisteredIds(null);
      return;
    }

    let cancelled = false;

    api<MyRegistrationsResponse>("/me/registrations")
      .then((response) => {
        if (cancelled) {
          return;
        }
        setRegisteredIds(
          new Set(
            response.data
              .filter((item) => item.status === "REGISTERED" || item.status === "WAITLISTED")
              .map((item) => item.event.id),
          ),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setRegisteredIds(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authStatus, reloadToken]);

  const events = state.status === "ready" ? state.events : [];

  const organizers = useMemo(() => {
    const map = new Map<string, string>();

    for (const event of events) {
      map.set(`${event.organizer.type}-${event.organizer.id}`, event.organizer.name);
    }

    return [...map.entries()]
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [events]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return events.filter((event) => {
      if (needle && !event.name.toLowerCase().includes(needle)) {
        return false;
      }
      if (organizerKey !== "all" && `${event.organizer.type}-${event.organizer.id}` !== organizerKey) {
        return false;
      }
      if (onlyAvailable && event.isFull) {
        return false;
      }
      if (onlyMine && !(registeredIds?.has(event.id) ?? false)) {
        return false;
      }
      return true;
    });
  }, [events, search, organizerKey, onlyAvailable, onlyMine, registeredIds]);

  const monthPrefix = monthKey(month.year, month.month);
  const monthEvents = useMemo(
    () => filtered.filter((event) => vietnamDateKey(event.startTime).startsWith(monthPrefix)),
    [filtered, monthPrefix],
  );
  const days = useMemo(() => groupByDay(monthEvents), [monthEvents]);
  const weeks = useMemo(() => buildMonthGrid(month), [month]);
  const todayKey = vietnamDateKey(new Date());
  const thisMonth = currentMonth();
  const isThisMonth = thisMonth.year === month.year && thisMonth.month === month.month;
  const hasFilters = search.trim() !== "" || organizerKey !== "all" || onlyAvailable || onlyMine;

  function clearFilters() {
    setSearch("");
    setOrganizerKey("all");
    setOnlyAvailable(false);
    setOnlyMine(false);
  }

  return (
    <div className="space-y-4">
      <SlowServerNotice />

      {/* Month navigation and filters share one frame with the grid below. */}
      <section
        aria-label="Lịch sự kiện theo tháng"
        className="overflow-hidden rounded-card border border-border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3 sm:p-4">
          <p
            aria-live="polite"
            className="order-first w-full text-center text-base font-semibold text-foreground sm:order-none sm:w-auto"
          >
            {monthLabel(month)}
          </p>

          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Tháng trước"
              onClick={() => onMonthChange(shiftMonth(month, -1))}
            >
              <ChevronIcon direction="left" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Tháng sau"
              onClick={() => onMonthChange(shiftMonth(month, 1))}
            >
              <ChevronIcon direction="right" />
            </Button>
          </div>

          <Button
            variant="secondary"
            onClick={() => onMonthChange(thisMonth)}
            disabled={isThisMonth}
          >
            Hôm nay
          </Button>
        </div>

        <div className="space-y-3 p-3 sm:p-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              type="search"
              name="calendar-search"
              aria-label="Tìm sự kiện theo tên"
              placeholder="Tìm theo tên sự kiện"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <Select value={organizerKey} onValueChange={setOrganizerKey}>
              <SelectTrigger aria-label="Lọc theo đơn vị tổ chức">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả đơn vị</SelectItem>
                {organizers.map((organizer) => (
                  <SelectItem key={organizer.key} value={organizer.key}>
                    {organizer.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <FilterCheckbox
              checked={onlyAvailable}
              onChange={setOnlyAvailable}
              label="Còn chỗ"
            />

            {registeredIds ? (
              <FilterCheckbox
                checked={onlyMine}
                onChange={setOnlyMine}
                label="Tôi đã đăng ký"
              />
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-meta text-muted-foreground">
              {state.status === "ready"
                ? `${monthEvents.length} sự kiện trong tháng này`
                : "Đang tải sự kiện…"}
            </p>
            <Button variant="ghost" size="sm" onClick={clearFilters} disabled={!hasFilters}>
              Xoá bộ lọc
            </Button>
          </div>
        </div>
      </section>

      {state.status === "loading" ? <CalendarSkeleton /> : null}

      {state.status === "error" ? (
        <ErrorState
          message={state.message}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {state.status === "ready" && monthEvents.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="size-5" />}
          title="Không có sự kiện nào trong tháng này"
          description={
            hasFilters
              ? "Thử xoá bộ lọc hoặc chuyển sang tháng khác."
              : "Chuyển sang tháng khác để xem các hoạt động sắp tới."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {hasFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Xoá bộ lọc
                </Button>
              ) : null}
              <Button onClick={() => onMonthChange(thisMonth)}>Về tháng hiện tại</Button>
            </div>
          }
        />
      ) : null}

      {state.status === "ready" && monthEvents.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="hidden rounded-card border border-border bg-card p-2 md:block sm:p-3">
            <MonthGrid
              weeks={weeks}
              days={days}
              todayKey={todayKey}
              caption={monthLabel(month)}
            />
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-card border border-border bg-card">
              <MonthAgenda days={days} total={monthEvents.length} />
            </div>
          </aside>

          <AgendaList days={days} />
        </div>
      ) : null}
    </div>
  );
}

/** Desktop agenda column: the whole month as a readable list next to the grid. */
function MonthAgenda({ days, total }: { days: Map<string, ApiEvent[]>; total: number }) {
  const dayKeys = [...days.keys()].sort();

  return (
    <div>
      <div className="border-b border-border px-4 py-3">
        <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Chương trình trong tháng
        </h2>
        <p className="mt-1 text-meta text-muted-foreground">{total} sự kiện</p>
      </div>

      <ul className="divide-y divide-border">
        {dayKeys.map((key) => (
          <li key={key} className="px-4 py-3">
            <h3 className="text-caption font-semibold uppercase tracking-[0.14em] text-primary">
              {dayHeading(key)}
            </h3>
            <ul className="mt-2 space-y-1">
              {(days.get(key) ?? []).map((event) => (
                <li key={event.id}>
                  <Link
                    to={`/events/${event.id}`}
                    className={cn(
                      "flex gap-2 rounded-control py-1.5",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    )}
                  >
                    <span className="w-10 shrink-0 text-meta tabular-nums text-muted-foreground">
                      {formatTime(event.startTime)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-meta font-medium text-foreground hover:text-primary">
                        {event.name}
                      </span>
                      <span className="block truncate text-caption text-muted-foreground">
                        {event.location}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilterCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-input bg-card px-3 text-sm text-foreground",
        "focus-within:ring-2 focus-within:ring-primary/20",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  );
}

/** Small chevron so the month buttons do not need a text label. */
function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      <path d={direction === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

function CalendarSkeleton() {
  return (
    <div className="rounded-card border border-border bg-card p-2 sm:p-3" aria-hidden="true">
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }).map((_, index) => (
          <Skeleton key={index} className="h-4" />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-2">
        {Array.from({ length: 35 }).map((_, index) => (
          <Skeleton key={index} className="h-20 rounded-control" />
        ))}
      </div>
    </div>
  );
}

export default CalendarView;
