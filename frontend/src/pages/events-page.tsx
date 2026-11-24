import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { school } from "@/config/school.ts";
import { EventListSkeleton } from "@/components/common/loaders.tsx";
import { Pagination } from "@/components/common/pagination.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { CalendarIcon, SearchIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { GlideSelect } from "@/components/ui/glide-select.tsx";
import { Input } from "@/components/ui/input.tsx";
import { api } from "@/lib/api.ts";
import { currentMonth, monthKey, parseMonthKey, type YearMonth } from "@/lib/calendar.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { cn } from "@/lib/utils.ts";
import type {
  ApiEvent,
  ListEventsResponse,
  PaginationMeta,
  TopicTag,
  TopicTagsResponse,
} from "@/types/api.ts";

// The calendar ships as its own chunk; the list view never downloads it.
const CalendarView = lazy(() => import("@/components/calendar/calendar-view.tsx"));

type EventsState =
  | { status: "loading" }
  | { status: "ready"; events: ApiEvent[]; meta: PaginationMeta }
  | { status: "error"; message: string };

const PAGE_SIZES = [12, 24, 48];
const TZ = "Asia/Ho_Chi_Minh";

function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TZ,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(iso));
}

function timeLabel(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** Timeline model borrowed from Luma: day groups, a time gutter, then the row. */
function groupByDay(events: ApiEvent[]): Array<[string, ApiEvent[]]> {
  const groups = new Map<string, ApiEvent[]>();
  for (const event of events) {
    const key = dayKey(event.startTime);
    const list = groups.get(key) ?? [];
    list.push(event);
    groups.set(key, list);
  }
  return [...groups.entries()];
}

export default function EventsPage() {
  useDocumentTitle("Sự kiện");
  const [searchParams, setSearchParams] = useSearchParams();
  const view: "list" | "calendar" =
    searchParams.get("view") === "calendar" ? "calendar" : "list";
  const timeframeParam = searchParams.get("timeframe");
  const timeframe: "upcoming" | "past" | "all" =
    timeframeParam === "past" ? "past" : timeframeParam === "all" ? "all" : "upcoming";
  const month = parseMonthKey(searchParams.get("month"), currentMonth());
  const activeTag = searchParams.get("tag");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<EventsState>({ status: "loading" });
  const [tags, setTags] = useState<TopicTag[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<ApiEvent[]>([]);

  // Topics change rarely; they are fetched once for the chip row.
  useEffect(() => {
    const controller = new AbortController();
    api<TopicTagsResponse>("/tags", { signal: controller.signal })
      .then((response) => setTags(response.data))
      .catch(() => setTags([]));
    return () => controller.abort();
  }, []);

  // Dots in the mini-month come from the whole public calendar, not the page.
  useEffect(() => {
    const controller = new AbortController();
    api<ListEventsResponse>("/events?timeframe=all&limit=100", {
      signal: controller.signal,
    })
      .then((response) => setCalendarEvents(response.data))
      .catch(() => setCalendarEvents([]));
    return () => controller.abort();
  }, [reloadToken]);

  useEffect(() => {
    if (view !== "list") {
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      timeframe,
    });
    if (search) {
      params.set("search", search);
    }
    if (activeTag) {
      params.set("tag", activeTag);
    }

    setState({ status: "loading" });

    api<ListEventsResponse>(`/events?${params.toString()}`, { signal: controller.signal })
      .then((response) => {
        setState({ status: "ready", events: response.data, meta: response.meta });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [page, limit, search, reloadToken, view, timeframe, activeTag]);

  function changeView(next: "list" | "calendar") {
    const params = new URLSearchParams(searchParams);

    if (next === "calendar") {
      params.set("view", "calendar");
      params.set("month", params.get("month") ?? monthKey(month.year, month.month));
    } else {
      // Keep the month in the URL so switching back restores it.
      params.delete("view");
    }

    setSearchParams(params);
  }

  function changeTimeframe(next: "upcoming" | "past" | "all") {
    const params = new URLSearchParams(searchParams);

    if (next === "upcoming") {
      params.delete("timeframe");
    } else {
      params.set("timeframe", next);
    }

    setPage(1);
    setSearchParams(params);
  }

  function changeTag(next: string | null) {
    const params = new URLSearchParams(searchParams);
    if (next) {
      params.set("tag", next);
    } else {
      params.delete("tag");
    }
    setPage(1);
    setSearchParams(params);
  }

  function changeMonth(next: YearMonth) {
    const params = new URLSearchParams(searchParams);
    params.set("view", "calendar");
    params.set("month", monthKey(next.year, next.month));
    setSearchParams(params);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
    setReloadToken((token) => token + 1);
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
    setReloadToken((token) => token + 1);
  }

  const ordered =
    state.status === "ready"
      ? [...state.events].sort((a, b) => {
          const delta = new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
          return timeframe === "past" ? -delta : delta;
        })
      : [];
  const groups = groupByDay(ordered);

  return (
    <div className="space-y-5">
      <SlowServerNotice />
      <PageHeader
        eyebrow="Khám phá"
        title="Sự kiện"
        description={`Hoạt động đang mở đăng ký tại ${school.name}.`}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border">
        <TextTabs
          ariaLabel="Chế độ xem sự kiện"
          value={view}
          onChange={(value) => changeView(value === "calendar" ? "calendar" : "list")}
          items={[
            { value: "list", label: "Danh sách" },
            { value: "calendar", label: "Lịch" },
          ]}
        />

        {view === "list" ? (
          <TextTabs
            ariaLabel="Khoảng thời gian"
            value={timeframe}
            onChange={(value) =>
              changeTimeframe(value === "past" ? "past" : value === "all" ? "all" : "upcoming")
            }
            items={[
              { value: "upcoming", label: "Sắp diễn ra" },
              { value: "past", label: "Đã diễn ra" },
              { value: "all", label: "Tất cả" },
            ]}
          />
        ) : null}
      </div>

      {view === "calendar" ? (
        <Suspense fallback={<EventListSkeleton />}>
          <CalendarView month={month} onMonthChange={changeMonth} />
        </Suspense>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={handleSearch} role="search" className="flex w-full max-w-sm gap-2">
              <Input
                type="search"
                name="search"
                aria-label="Tìm sự kiện theo tên"
                placeholder="Tìm theo tên sự kiện"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Tìm sự kiện"
                className="shrink-0"
              >
                <SearchIcon />
              </Button>
            </form>

            <p aria-live="polite" className="text-meta text-muted-foreground">
              {state.status === "ready" ? `${state.meta.total} sự kiện` : null}
              {search ? ` cho “${search}”` : ""}
            </p>

            <div className="ml-auto flex items-center gap-2">
              <span className="text-meta text-muted-foreground">Mỗi trang</span>
              <GlideSelect
                ariaLabel="Số sự kiện mỗi trang"
                options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))}
                value={String(limit)}
                onChange={(value) => {
                  setLimit(Number(value));
                  setPage(1);
                }}
                className="[&>button]:w-20 [&>button]:justify-between"
              />
            </div>
          </div>

          <div role="group" aria-label="Lọc theo chủ đề" className="flex flex-wrap items-center gap-1">
            <Chip active={!activeTag} onClick={() => changeTag(null)}>
              Tất cả
            </Chip>
            {tags.map((tag) => (
              <Chip
                key={tag.id}
                active={activeTag === tag.slug}
                onClick={() => changeTag(tag.slug)}
              >
                {tag.name}
              </Chip>
            ))}
            <Link
              to="/topics"
              className="ml-1 inline-flex min-h-9 items-center px-2 text-sm text-muted-foreground hover:text-foreground"
            >
              + Chủ đề
            </Link>
          </div>

          {state.status === "loading" ? <EventListSkeleton /> : null}

          {state.status === "error" ? (
            <ErrorState
              message={state.message}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          ) : null}

          {state.status === "ready" && state.events.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="size-5" />}
              title={
                activeTag
                  ? "Chưa có sự kiện cho chủ đề này"
                  : search
                    ? "Không tìm thấy sự kiện phù hợp"
                    : timeframe === "past"
                      ? "Chưa có sự kiện nào đã diễn ra"
                      : timeframe === "all"
                        ? "Chưa có sự kiện nào"
                        : "Chưa có sự kiện nào sắp diễn ra"
              }
              description={
                activeTag
                  ? "Chủ đề này chưa có sự kiện trong khoảng thời gian đang chọn. Thử tab khác hoặc bỏ lọc."
                  : search
                    ? `Không có sự kiện nào khớp với “${search}”. Thử từ khoá khác nhé.`
                    : "Khi các câu lạc bộ mở đăng ký, sự kiện sẽ xuất hiện ở đây."
              }
              action={
                activeTag ? (
                  <Button variant="secondary" onClick={() => changeTag(null)}>
                    Bỏ lọc chủ đề
                  </Button>
                ) : search ? (
                  <Button variant="secondary" onClick={clearSearch}>
                    Xoá tìm kiếm
                  </Button>
                ) : null
              }
            />
          ) : null}

          {state.status === "ready" && state.events.length > 0 ? (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
              <div className="min-w-0 space-y-8">
                {groups.map(([key, events]) => (
                  <section key={key} aria-label={dayLabel(events[0].startTime)}>
                    <h2 className="sticky top-16 z-10 -mx-2 flex items-baseline justify-between gap-3 bg-background/95 px-2 py-2 text-sm font-semibold backdrop-blur">
                      <span className="capitalize">{dayLabel(events[0].startTime)}</span>
                      <span className="text-meta font-normal text-muted-foreground">
                        {events.length} sự kiện
                      </span>
                    </h2>
                    <ul className="divide-y divide-border border-t border-border">
                      {events.map((event) => (
                        <EventRow key={event.id} event={event} />
                      ))}
                    </ul>
                  </section>
                ))}

                {state.meta.totalPages > 1 ? (
                  <div className="mx-auto w-full max-w-md">
                    <Pagination
                      page={state.meta.page}
                      totalPages={state.meta.totalPages}
                      onChange={setPage}
                    />
                  </div>
                ) : null}
              </div>

              <aside className="hidden lg:block">
                <div className="sticky top-20">
                  <MiniMonth
                    events={calendarEvents}
                    month={month}
                    onOpenMonth={(next) => changeMonth(next)}
                  />
                </div>
              </aside>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function TextTabs<T extends string>({
  ariaLabel,
  items,
  value,
  onChange,
}: {
  ariaLabel: string;
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex gap-5">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "-mb-px min-h-11 border-b-2 px-0.5 text-sm font-medium transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function Chip({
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
        "min-h-9 rounded-full px-3 text-sm transition-colors",
        active
          ? "bg-primary-soft font-medium text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function EventRow({ event }: { event: ApiEvent }) {
  const time = timeLabel(event.startTime);
  const listed = event.listingType === "LISTED";
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group grid grid-cols-[48px_minmax(0,1fr)_auto] items-start gap-4 py-4"
      >
        <span className="pt-0.5 text-sm tabular-nums text-muted-foreground">{time}</span>
        <span className="min-w-0">
          <span className="block text-base font-medium leading-snug text-foreground group-hover:text-primary">
            {event.name}
          </span>
          <span className="mt-0.5 block truncate text-meta text-muted-foreground">
            {event.organizer.name} · {event.location}
            {listed ? " · Bài đăng gốc" : ""}
          </span>
        </span>
        <span className="flex items-center gap-3 pt-0.5 text-meta text-muted-foreground">
          {event.phase === "ENDED" ? (
            <span>Đã diễn ra</span>
          ) : !listed && event.isFull ? (
            <span>Hết chỗ</span>
          ) : !listed && event.seatsLeft !== null ? (
            <span className="hidden sm:inline">Còn {event.seatsLeft} chỗ</span>
          ) : null}
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
            →
          </span>
        </span>
      </Link>
    </li>
  );
}

/** 260px mini-month: dots on days with events, any click opens the calendar. */
function MiniMonth({
  events,
  month,
  onOpenMonth,
}: {
  events: ApiEvent[];
  month: YearMonth;
  onOpenMonth: (month: YearMonth) => void;
}) {
  const [preview, setPreview] = useState(month);
  const eventDays = new Set(events.map((event) => dayKey(event.startTime)));
  const first = new Date(preview.year, preview.month - 1, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(preview.year, preview.month, 0).getDate();
  const today = dayKey(new Date().toISOString());
  const monthName = new Intl.DateTimeFormat("vi-VN", { month: "long" }).format(first);
  const monthLabel = `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} năm ${preview.year}`;

  function shift(delta: number) {
    const next = new Date(preview.year, preview.month - 1 + delta, 1);
    setPreview({ year: next.getFullYear(), month: next.getMonth() + 1 });
  }

  const cells = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <section aria-label="Lịch tháng" className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Lịch
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label="Tháng trước"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Tháng sau"
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            ›
          </button>
        </div>
      </div>

      <p className="text-sm font-semibold text-foreground">{monthLabel}</p>

      <div className="grid grid-cols-7 text-center text-caption text-muted-foreground">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((label) => (
          <span key={label} className="py-1">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((day, index) => {
          if (day === null) {
            return <span key={`empty-${index}`} />;
          }
          const key = `${preview.year}-${String(preview.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const hasEvents = eventDays.has(key);
          const isToday = key === today;
          return (
            <button
              key={key}
              type="button"
              disabled={!hasEvents}
              onClick={() => onOpenMonth(preview)}
              aria-label={`${day}/${preview.month}${hasEvents ? ", có sự kiện" : ""}`}
              className={cn(
                "relative flex size-8 items-center justify-center rounded-full text-meta",
                hasEvents
                  ? "font-semibold text-foreground hover:bg-muted"
                  : "cursor-default text-muted-foreground/60",
                isToday && "ring-1 ring-primary/40",
              )}
            >
              {day}
              {hasEvents ? (
                <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="px-0 text-primary hover:bg-transparent hover:text-primary"
        onClick={() => onOpenMonth(preview)}
      >
        Mở lịch đầy đủ →
      </Button>
    </section>
  );
}
