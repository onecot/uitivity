import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { EventListSkeleton } from "@/components/common/loaders.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { EventCover } from "@/components/events/event-cover.tsx";
import {
  CalendarIcon,
  GridIcon,
  ListIcon,
  MapPinIcon,
  SearchIcon,
  UsersIcon,
  XIcon,
} from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Check } from "@/components/ui/check.tsx";
import { Input } from "@/components/ui/input.tsx";
import { school } from "@/config/school.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { cn } from "@/lib/utils.ts";
import type { ApiEvent, ListEventsResponse, TopicTag, TopicTagsResponse } from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; events: ApiEvent[]; total: number }
  | { status: "error"; message: string };

type Timeframe = "upcoming" | "past" | "all";
type ViewMode = "card" | "list";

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
 * Discovery follows Luma: a date-first timeline with a mini-month and category
 * list in the rail, a card/list switch, and a search field that expands from an
 * icon. There is no separate full calendar page.
 */
export default function EventsPage() {
  useDocumentTitle("Sự kiện");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [tags, setTags] = useState<TopicTag[]>([]);
  const [reloadToken, setReloadToken] = useState(0);
  const [timeframe, setTimeframe] = useState<Timeframe>("upcoming");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mode, setMode] = useState<ViewMode>("list");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      searchRef.current?.focus();
    }
  }, [searchOpen]);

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
      .then((response) =>
        setState({ status: "ready", events: response.data, total: response.meta.total }),
      )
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
      if (timeframe === "upcoming" && event.phase === "ENDED") {
        return false;
      }
      if (timeframe === "past" && event.phase !== "ENDED") {
        return false;
      }
      if (selectedDate && dayKey(event.startTime) !== selectedDate) {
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
      return timeframe === "past" ? -delta : delta;
    });

  const groups = groupByDay(filtered);
  const hasFilters =
    Boolean(selectedDate) || selectedTags.length > 0 || needle.length > 0 || timeframe !== "upcoming";

  function toggleTag(slug: string) {
    setSelectedTags((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug],
    );
  }

  function resetFilters() {
    setSelectedDate(null);
    setSelectedTags([]);
    setQuery("");
    setTimeframe("upcoming");
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <div className="space-y-6">
      <SlowServerNotice />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow="Khám phá"
          title="Sự kiện"
          description={`Hoạt động đang mở đăng ký tại ${school.name}.`}
        />

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-full bg-muted/70 p-1">
            <Button
              variant={mode === "card" ? "secondary" : "ghost"}
              size="icon"
              aria-label="Xem dạng thẻ"
              aria-pressed={mode === "card"}
              className="size-9 rounded-full"
              onClick={() => setMode("card")}
            >
              <GridIcon className="size-4" />
            </Button>
            <Button
              variant={mode === "list" ? "secondary" : "ghost"}
              size="icon"
              aria-label="Xem dạng danh sách"
              aria-pressed={mode === "list"}
              className="size-9 rounded-full"
              onClick={() => setMode("list")}
            >
              <ListIcon className="size-4" />
            </Button>
            <Button
              variant={searchOpen || query ? "secondary" : "ghost"}
              size="icon"
              aria-label={searchOpen ? "Đóng tìm kiếm" : "Tìm sự kiện"}
              aria-expanded={searchOpen}
              className="size-9 rounded-full"
              onClick={() => setSearchOpen((open) => !open)}
            >
              <SearchIcon className="size-4" />
            </Button>
          </div>

          <form
            onSubmit={handleSearch}
            role="search"
            className={cn(
              "overflow-hidden transition-all duration-200",
              searchOpen ? "w-44 opacity-100 sm:w-60" : "w-0 opacity-0",
            )}
          >
            <Input
              ref={searchRef}
              type="search"
              name="search"
              aria-label="Tìm sự kiện theo tên"
              placeholder="Tìm sự kiện…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setSearchOpen(false);
                }
              }}
              className="h-10"
              tabIndex={searchOpen ? 0 : -1}
            />
          </form>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div role="group" aria-label="Khoảng thời gian" className="flex gap-5">
              {(
                [
                  ["upcoming", "Sắp diễn ra"],
                  ["past", "Đã diễn ra"],
                  ["all", "Tất cả"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={timeframe === value}
                  onClick={() => setTimeframe(value)}
                  className={cn(
                    "-mb-px min-h-11 border-b-2 px-0.5 text-sm font-medium transition-colors",
                    timeframe === value
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-meta text-muted-foreground">
              <span aria-live="polite">
                {state.status === "ready" ? `${filtered.length} sự kiện` : ""}
              </span>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-9 items-center gap-1 text-sm text-primary hover:underline"
                >
                  <XIcon className="size-3.5" /> Xoá bộ lọc
                </button>
              ) : null}
            </div>
          </div>

          <details className="border-b border-border py-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium text-foreground">
              Lịch &amp; chủ đề
              {selectedDate ? " · đang lọc theo ngày" : ""}
            </summary>
            <div className="mt-4">
              <MiniMonth
                events={allEvents}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
              <CategoryList
                tags={tags}
                selected={selectedTags}
                onToggle={toggleTag}
                className="mt-5"
              />
            </div>
          </details>

          {state.status === "loading" ? <EventListSkeleton /> : null}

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
                  ? "Chọn ngày khác trên lịch, hoặc xoá bộ lọc để xem mọi sự kiện."
                  : needle
                    ? `Không có sự kiện nào khớp với “${query.trim()}”.`
                    : "Khi các câu lạc bộ mở đăng ký, sự kiện sẽ xuất hiện ở đây."
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={resetFilters}>
                    Xoá bộ lọc
                  </Button>
                ) : null
              }
            />
          ) : null}

          {state.status === "ready" && filtered.length > 0 ? (
            <div className="mt-6 space-y-8">
              {groups.map(([key, events]) => (
                <section key={key} aria-label={dayLabel(events[0].startTime)}>
                  <h2 className="sticky top-16 z-10 flex items-baseline justify-between gap-3 bg-background/95 py-2 text-sm font-semibold backdrop-blur">
                    <span className="capitalize">{dayLabel(events[0].startTime)}</span>
                    <span className="text-meta font-normal text-muted-foreground">
                      {events.length} sự kiện
                    </span>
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
          ) : null}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-7">
            <MiniMonth
              events={allEvents}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />

            <CategoryList tags={tags} selected={selectedTags} onToggle={toggleTag} />

            <p className="text-meta text-muted-foreground">
              Theo dõi chủ đề để nhận thông báo.{" "}
              <Link to="/topics" className="text-primary hover:underline">
                Quản lý theo dõi →
              </Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function EventListRow({ event }: { event: ApiEvent }) {
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group grid grid-cols-[48px_minmax(0,1fr)_auto] items-start gap-4 py-4"
      >
        <span className="pt-0.5 text-sm tabular-nums text-muted-foreground">
          {timeLabel(event.startTime)}
        </span>
        <span className="min-w-0">
          <span className="block text-base font-medium leading-snug text-foreground group-hover:text-primary">
            {event.name}
          </span>
          <span className="mt-0.5 block truncate text-meta text-muted-foreground">
            {event.organizer.name} · {event.location}
            {event.listingType === "LISTED" ? " · Bài đăng gốc" : ""}
          </span>
        </span>
        <span className="flex items-center gap-3 pt-0.5 text-meta text-muted-foreground">
          {event.phase === "ENDED" ? (
            <span>Đã diễn ra</span>
          ) : event.listingType === "MANAGED" && event.isFull ? (
            <span>Hết chỗ</span>
          ) : event.listingType === "MANAGED" && event.seatsLeft !== null ? (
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

function EventCardRow({ event }: { event: ApiEvent }) {
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group flex gap-4 rounded-card border border-border bg-card p-4 transition-colors hover:border-primary/40"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-meta text-muted-foreground">
            {timeLabel(event.startTime)}
            {event.phase === "ENDED" ? " · Đã diễn ra" : ""}
          </p>
          <h3 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground group-hover:text-primary">
            {event.name}
          </h3>
          <p className="mt-2 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
            <UsersIcon className="size-4 shrink-0" />
            {event.organizer.name}
          </p>
          <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
            <MapPinIcon className="size-4 shrink-0" />
            {event.location}
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-meta">
            {event.listingType === "MANAGED" && event.isFull ? (
              <span className="rounded-chip bg-destructive-soft px-2 py-0.5 text-destructive">
                Hết chỗ
              </span>
            ) : event.listingType === "MANAGED" && event.seatsLeft !== null ? (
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

function CategoryList({
  tags,
  selected,
  onToggle,
  className,
}: {
  tags: TopicTag[];
  selected: string[];
  onToggle: (slug: string) => void;
  className?: string;
}) {
  return (
    <section aria-label="Lọc theo chủ đề" className={cn("space-y-2", className)}>
      <p className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Chủ đề
      </p>
      <div className="space-y-1">
        {tags.map((tag) => (
          <Check
            key={tag.id}
            ariaLabel={tag.name}
            label={
              <span className="flex w-full items-baseline justify-between gap-2">
                <span>{tag.name}</span>
                <span className="text-caption text-muted-foreground">{tag.eventCount}</span>
              </span>
            }
            checked={selected.includes(tag.slug)}
            onChange={() => onToggle(tag.slug)}
            boxSize={16}
            fontSize={13}
            className="w-full"
          />
        ))}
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
          const isSelected = key === selectedDate;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : key)}
              aria-pressed={isSelected}
              aria-label={`${day}/${preview.month}${hasEvents ? ", có sự kiện" : ""}`}
              className={cn(
                "relative flex size-8 items-center justify-center rounded-full text-meta transition-colors",
                hasEvents ? "font-semibold text-foreground" : "text-muted-foreground/60",
                isSelected
                  ? "bg-primary text-primary-foreground"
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
