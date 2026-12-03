import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { PageBackdrop } from "@/components/layout/page-backdrop.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { EventCover } from "@/components/events/event-cover.tsx";
import {
  CalendarIcon,
  GridIcon,
  ListIcon,
  MapPinIcon,
  UsersIcon,
  XIcon,
} from "@/components/icons.tsx";
import { SearchToggle } from "@/components/common/search-toggle.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { TextTabs } from "@/components/ui/text-tabs.tsx";
import { school } from "@/config/school.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatCompactTime } from "@/lib/format.ts";
import { useMediaQuery } from "@/lib/use-media-query.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent, ListEventsResponse, TopicTag, TopicTagsResponse } from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; events: ApiEvent[] }
  | { status: "error"; message: string };

type Timeframe = "upcoming" | "past";
type ViewMode = "card" | "list";

/** Days shown before the first scroll; each scroll adds the same amount again. */
const DAYS_PER_BATCH = 5;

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

type HostOption = { key: string; name: string };

function organizerKey(organizer: ApiEvent["organizer"]): string {
  return `${organizer.type}:${organizer.id}`;
}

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

/**
 * Discovery follows Luma: a date-first timeline with a mini-month and topic
 * chips in the rail, a card/list switch and a search icon that grows into its
 * own input box. There is no separate full calendar page.
 */
export default function EventsPage() {
  useDocumentTitle("Sự kiện");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  // A topic chip on an event page links here as ?tag=slug.
  const [searchParams] = useSearchParams();
  const [tags, setTags] = useState<TopicTag[]>([]);
  const [reloadToken, setReloadToken] = useState(0);
  const [timeframe, setTimeframe] = useState<Timeframe>("upcoming");
  const [selectedTags, setSelectedTags] = useState<string[]>(() => searchParams.getAll("tag"));
  const tagParamsKey = searchParams.getAll("tag").join("\0");

  useEffect(() => {
    setSelectedTags(tagParamsKey ? tagParamsKey.split("\0") : []);
  }, [tagParamsKey]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [host, setHost] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<ViewMode>("card");
  // One layout is mounted at a time, so the filters are never duplicated in the DOM.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [visibleDays, setVisibleDays] = useState(DAYS_PER_BATCH);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    api<TopicTagsResponse>("/tags", { signal: controller.signal })
      .then((response) => setTags(response.data))
      .catch(() => setTags([]));

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    api<ListEventsResponse>("/events?timeframe=all&limit=100", {
      signal: controller.signal,
    })
      .then((response) => setState({ status: "ready", events: response.data }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [reloadToken]);

  const allEvents = state.status === "ready" ? state.events : [];
  const needle = query.trim().toLowerCase();

  const filtered = allEvents
    .filter((event) => {
      // A picked day wins over the timeframe tabs: show everything that day.
      if (selectedDate) {
        if (dayKey(event.startTime) !== selectedDate) {
          return false;
        }
      } else {
        if (timeframe === "upcoming" && event.phase === "ENDED") {
          return false;
        }
        if (timeframe === "past" && event.phase !== "ENDED") {
          return false;
        }
      }
      if (host !== "all" && organizerKey(event.organizer) !== host) {
        return false;
      }
      if (selectedTags.length > 0) {
        const slugs = event.tags.map((tag) => tag.slug);
        if (!selectedTags.some((slug) => slugs.includes(slug))) {
          return false;
        }
      }
      if (needle && !event.name.toLowerCase().includes(needle)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const delta = new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
      return !selectedDate && timeframe === "past" ? -delta : delta;
    });

  const groups = groupByDay(filtered);
  const hostMap = new Map<string, string>();
  for (const event of allEvents) {
    hostMap.set(organizerKey(event.organizer), event.organizer.name);
  }
  const hosts: HostOption[] = [...hostMap.entries()]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const visibleGroups = groups.slice(0, visibleDays);
  const hasMore = groups.length > visibleGroups.length;

  // Filters start a fresh list; the scroll keeps appending days until the end.
  useEffect(() => {
    setVisibleDays(DAYS_PER_BATCH);
  }, [timeframe, selectedTags, selectedDate, host, query]);

  useEffect(() => {
    const node = sentinelRef.current;

    if (!hasMore || !node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleDays((current) => current + DAYS_PER_BATCH);
        }
      },
      { rootMargin: "120px 0px" },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [hasMore, visibleDays]);

  function toggleTag(slug: string) {
    setSelectedTags((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug],
    );
  }

  const emptyAction = selectedDate ? (
    <Button variant="secondary" onClick={() => setSelectedDate(null)}>
      Bỏ lọc ngày
    </Button>
  ) : selectedTags.length > 0 ? (
    <Button variant="secondary" onClick={() => setSelectedTags([])}>
      Bỏ chọn chủ đề
    </Button>
  ) : host !== "all" ? (
    <Button variant="secondary" onClick={() => setHost("all")}>
      Bỏ lọc đơn vị
    </Button>
  ) : needle ? (
    <Button variant="secondary" onClick={() => setQuery("")}>
      Xoá tìm kiếm
    </Button>
  ) : null;

  return (
    <div className="space-y-6">
      <SlowServerNotice />
      <PageBackdrop />

      <PageHeader
        eyebrow="Khám phá"
        title="Sự kiện"
        description={`Hoạt động đang mở đăng ký tại ${school.name}.`}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="min-w-0">
          <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 pb-3 backdrop-blur sm:gap-3">
            <TextTabs<string>
              ariaLabel="Khoảng thời gian"
              value={selectedDate ? "none" : timeframe}
              onChange={(value) => {
                setSelectedDate(null);
                setTimeframe(value === "past" ? "past" : "upcoming");
              }}
              items={[
                { value: "upcoming", label: "Sắp diễn ra" },
                { value: "past", label: "Đã diễn ra" },
              ]}
            />

            <div className="flex items-center gap-1.5 has-[[aria-expanded=true]]:w-full sm:has-[[aria-expanded=true]]:w-auto">
              <div className="flex items-center gap-0.5 rounded-full bg-muted/70 p-1">
                <Button
                  variant={mode === "card" ? "secondary" : "ghost"}
                  size="icon"
                  aria-label="Xem dạng thẻ"
                  aria-pressed={mode === "card"}
                  className="size-10 rounded-full md:size-9"
                  onClick={() => setMode("card")}
                >
                  <GridIcon className="size-4" />
                </Button>
                <Button
                  variant={mode === "list" ? "secondary" : "ghost"}
                  size="icon"
                  aria-label="Xem dạng danh sách"
                  aria-pressed={mode === "list"}
                  className="size-10 rounded-full md:size-9"
                  onClick={() => setMode("list")}
                >
                  <ListIcon className="size-4" />
                </Button>
              </div>

              <SearchToggle
                label="Tìm sự kiện"
                placeholder="Tìm sự kiện…"
                value={query}
                onChange={setQuery}
                className="h-10 md:h-9 [&>button]:size-10 md:[&>button]:size-9 has-[[aria-expanded=false]]:w-10 has-[[aria-expanded=false]]:md:w-9 has-[[aria-expanded=true]]:flex-1 sm:has-[[aria-expanded=true]]:flex-none"
              />
            </div>
          </div>

          {isDesktop ? null : (
          <details className="border-b border-border py-3">
            <summary className="cursor-pointer text-sm font-medium text-foreground">
              Lịch &amp; chủ đề
              {selectedDate ? " · đang lọc theo ngày" : ""}
              {selectedTags.length > 0 ? ` · ${selectedTags.length} chủ đề` : ""}
            </summary>
            <div className="mt-4">
              <MiniMonth
                events={allEvents}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
              <div className="mt-5 space-y-5">
                <CategoryChips
                  tags={tags}
                  selected={selectedTags}
                  onToggle={toggleTag}
                  onClear={() => setSelectedTags([])}
                />
                <HostFilter hosts={hosts} value={host} onChange={setHost} />
              </div>
            </div>
          </details>
          )}

          {state.status === "loading" ? <EventRowSkeleton /> : null}

          {state.status === "error" ? (
            <ErrorState
              message={state.message}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          ) : null}

          {state.status === "ready" && filtered.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="size-5" />}
              title={
                selectedDate
                  ? "Ngày này chưa có sự kiện"
                  : needle
                    ? "Không tìm thấy sự kiện phù hợp"
                    : timeframe === "past"
                      ? "Chưa có sự kiện nào đã diễn ra"
                      : "Chưa có sự kiện nào sắp diễn ra"
              }
              description={
                selectedDate
                  ? "Chọn ngày khác trên lịch, hoặc bỏ lọc ngày để xem mọi sự kiện."
                  : needle
                    ? `Không có sự kiện nào khớp với “${query.trim()}”.`
                    : "Khi các câu lạc bộ mở đăng ký, sự kiện sẽ xuất hiện ở đây."
              }
              action={emptyAction}
            />
          ) : null}

          {state.status === "ready" && filtered.length > 0 ? (
            <>
              <div className="mt-6 space-y-8">
                {visibleGroups.map(([key, events]) => (
                  <section key={key} aria-label={dayLabel(events[0].startTime)}>
                    <h2 className="sticky top-30 z-10 bg-background/95 py-2 text-sm font-semibold capitalize backdrop-blur">
                      {dayLabel(events[0].startTime)}
                    </h2>

                    {mode === "card" ? (
                      <ul className="mt-1 space-y-3">
                        {events.map((event) => (
                          <EventCardRow key={event.id} event={event} />
                        ))}
                      </ul>
                    ) : (
                      <ul className="divide-y divide-border border-t border-border">
                        {events.map((event) => (
                          <EventListRow key={event.id} event={event} />
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>

              {hasMore ? (
                <div ref={sentinelRef} className="mt-8 flex justify-center">
                  <Button
                    variant="secondary"
                    onClick={() => setVisibleDays((current) => current + DAYS_PER_BATCH)}
                  >
                    Tải thêm sự kiện
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {isDesktop ? (
        <aside className="sticky top-20">
          <div className="space-y-7">
            <MiniMonth
              events={allEvents}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />

            <CategoryChips
              tags={tags}
              selected={selectedTags}
              onToggle={toggleTag}
              onClear={() => setSelectedTags([])}
            />

            <HostFilter hosts={hosts} value={host} onChange={setHost} />

            <p className="text-meta text-muted-foreground">
              Theo dõi chủ đề để nhận thông báo.{" "}
              <Link to="/topics" className="text-primary hover:underline">
                Quản lý theo dõi →
              </Link>
            </p>
          </div>
        </aside>
        ) : null}
      </div>
    </div>
  );
}

function EventRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-6 space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex gap-4 rounded-card border border-border bg-card p-4"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/5" />
            <div className="mt-auto flex gap-2 pt-2">
              <Skeleton className="h-5 w-20 rounded-chip" />
              <Skeleton className="h-5 w-16" />
            </div>
          </div>
          <Skeleton className="hidden aspect-[4/3] w-44 shrink-0 rounded-control sm:block" />
        </div>
      ))}
    </div>
  );
}

function EventListRow({ event }: { event: ApiEvent }) {
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group grid grid-cols-[58px_minmax(0,1fr)_auto] items-start gap-4 py-4"
      >
        <span className="whitespace-nowrap pt-0.5 text-sm tabular-nums text-muted-foreground">
          {formatCompactTime(event.startTime, event.endTime)}
        </span>
        <span className="min-w-0">
          <span className="block text-base font-medium leading-snug text-foreground group-hover:text-primary">
            {event.name}
          </span>
          <span className="mt-0.5 block truncate text-meta text-muted-foreground">
            {event.organizer.name} · {event.location}
          </span>
        </span>
        <span className="flex items-center gap-3 pt-0.5 text-meta tabular-nums text-muted-foreground">
          {event.phase === "ENDED" ? (
            <span>Đã diễn ra</span>
          ) : event.isFull ? (
            <span>Hết chỗ</span>
          ) : event.seatsLeft !== null ? (
            <span>Còn {event.seatsLeft} chỗ</span>
          ) : null}
          <span aria-hidden="true">→</span>
        </span>
      </Link>
    </li>
  );
}

function EventCardRow({ event }: { event: ApiEvent }) {
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group flex gap-4 rounded-card border border-border bg-card p-4 transition-colors hover:border-primary/40"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-meta text-muted-foreground">
            {formatCompactTime(event.startTime, event.endTime)}
            {event.phase === "ENDED" ? " · Đã diễn ra" : ""}
          </p>
          <h3 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground group-hover:text-primary">
            {event.name}
          </h3>
          <p className="mt-2 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <UsersIcon className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{event.organizer.name}</span>
          </p>
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <MapPinIcon className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{event.location}</span>
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-meta">
            {event.phase !== "ENDED" && event.isFull ? (
              <span className="rounded-chip bg-destructive-soft px-2 py-0.5 text-destructive">
                Hết chỗ
              </span>
            ) : event.phase !== "ENDED" && event.seatsLeft !== null ? (
              <span className="rounded-chip bg-success-soft px-2 py-0.5 text-success">
                Còn {event.seatsLeft} chỗ
              </span>
            ) : null}
            {event.tags.slice(0, 1).map((tag) => (
              <span key={tag.id} className="text-muted-foreground">
                {tag.name}
              </span>
            ))}
          </div>
        </div>

        <div className="hidden w-44 shrink-0 overflow-hidden rounded-control sm:block">
          <div className="aspect-[4/3]">
            <EventCover
              coverUrl={event.coverUrl}
              name={event.name}
              organizerName={event.organizer.name}
            />
          </div>
        </div>
      </Link>
    </li>
  );
}

/** Inline topic chips; several can be on at once and show the union. */
function CategoryChips({
  tags,
  selected,
  onToggle,
  onClear,
  className,
}: {
  tags: TopicTag[];
  selected: string[];
  onToggle: (slug: string) => void;
  onClear: () => void;
  className?: string;
}) {
  if (tags.length === 0) {
    return null;
  }

  return (
    <section aria-label="Lọc theo chủ đề" className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Chủ đề
        </p>
        {selected.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="text-meta text-primary hover:underline"
          >
            Xoá bộ lọc
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag) => {
          const active = selected.includes(tag.slug);
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(tag.slug)}
              className={cn(
                "inline-flex min-h-8 items-center rounded-full border px-2.5 text-meta",
                active
                  ? "border-primary/40 bg-primary-soft font-medium text-primary"
                  : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              {tag.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** 280px mini-month; a day filters the list, the chevrons move the month. */
function MiniMonth({
  events,
  selectedDate,
  onSelectDate,
}: {
  events: ApiEvent[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}) {
  const [preview, setPreview] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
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

  const cells: Array<number | null> = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <section aria-label="Lịch tháng" className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Lịch
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label="Tháng trước"
            className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground md:size-8"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Tháng sau"
            className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground md:size-8"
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
          const isSelected = key === selectedDate;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : key)}
              aria-pressed={isSelected}
              aria-label={`${day}/${preview.month}${hasEvents ? ", có sự kiện" : ""}`}
              className={cn(
                "relative mx-auto flex size-10 items-center justify-center rounded-full text-meta transition-colors md:size-8",
                hasEvents ? "font-semibold text-foreground" : "text-muted-foreground/60",
                isSelected
                  ? "bg-primary-fill text-primary-foreground"
                  : hasEvents
                    ? "hover:bg-muted"
                    : "",
                isToday && !isSelected && "ring-1 ring-primary/40",
              )}
            >
              {day}
              {hasEvents && !isSelected ? (
                <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      {selectedDate ? (
        <button
          type="button"
          onClick={() => onSelectDate(null)}
          className="inline-flex min-h-9 items-center gap-1 text-sm text-primary hover:underline"
        >
          <XIcon className="size-3.5" /> Bỏ lọc ngày
        </button>
      ) : null}
    </section>
  );
}

/** Host picker under the topic chips; one organizer at a time. */
function HostFilter({
  hosts,
  value,
  onChange,
}: {
  hosts: HostOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  if (hosts.length === 0) {
    return null;
  }

  return (
    <section className="space-y-2" aria-label="Bộ lọc đơn vị tổ chức">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Đơn vị tổ chức
        </p>
        {value !== "all" ? (
          <button
            type="button"
            onClick={() => onChange("all")}
            className="text-meta text-primary hover:underline"
          >
            Xoá bộ lọc
          </button>
        ) : null}
      </div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label="Lọc theo đơn vị tổ chức" className="w-full [&>span]:truncate">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tất cả đơn vị</SelectItem>
          {hosts.map((option) => (
            <SelectItem key={option.key} value={option.key}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </section>
  );
}
