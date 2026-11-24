import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { school } from "@/config/school.ts";
import { EventListSkeleton } from "@/components/common/loaders.tsx";
import { Pagination } from "@/components/common/pagination.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { EventCard } from "@/components/events/event-card.tsx";
import { CalendarIcon, SearchIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { api } from "@/lib/api.ts";
import { currentMonth, monthKey, parseMonthKey, type YearMonth } from "@/lib/calendar.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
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

  // Topics change rarely; they are fetched once for the chip row.
  useEffect(() => {
    const controller = new AbortController();
    api<TopicTagsResponse>("/tags", { signal: controller.signal })
      .then((response) => setTags(response.data))
      .catch(() => setTags([]));
    return () => controller.abort();
  }, []);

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

  return (
    <div className="space-y-6">
      <SlowServerNotice />
      <PageHeader
        eyebrow="Khám phá"
        title="Sự kiện"
        description={`Hoạt động đang mở đăng ký tại ${school.name}.`}
      />

      {/* One framed toolbar: view, timeframe, search and page size. */}
      <section
        aria-label="Bộ lọc sự kiện"
        className="overflow-hidden rounded-card border border-border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
          <Tabs
            value={view}
            onValueChange={(value) => changeView(value === "calendar" ? "calendar" : "list")}
          >
            <TabsList aria-label="Chế độ xem sự kiện">
              <TabsTrigger value="list" className="h-10 px-4">
                Danh sách
              </TabsTrigger>
              <TabsTrigger value="calendar" className="h-10 px-4">
                Lịch
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {view === "list" ? (
            <Tabs
              value={timeframe}
              onValueChange={(value) =>
                changeTimeframe(value === "past" ? "past" : value === "all" ? "all" : "upcoming")
              }
            >
              <TabsList aria-label="Khoảng thời gian">
                <TabsTrigger value="upcoming" className="h-10 px-4">
                  Sắp diễn ra
                </TabsTrigger>
                <TabsTrigger value="past" className="h-10 px-4">
                  Đã diễn ra
                </TabsTrigger>
                <TabsTrigger value="all" className="h-10 px-4">
                  Tất cả
                </TabsTrigger>
              </TabsList>
            </Tabs>
          ) : (
            <p className="text-meta text-muted-foreground">Lịch tháng kèm chương trình bên cạnh.</p>
          )}
        </div>

        {view === "list" ? (
          <div className="flex flex-col gap-3 border-t border-border p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <form
              onSubmit={handleSearch}
              role="search"
              className="flex w-full gap-2 sm:max-w-sm"
            >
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
                variant="secondary"
                size="icon"
                aria-label="Tìm sự kiện"
                className="shrink-0"
              >
                <SearchIcon />
              </Button>
            </form>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="text-meta text-muted-foreground">Mỗi trang</span>
              <Select
                value={String(limit)}
                onValueChange={(value) => {
                  setLimit(Number(value));
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Số sự kiện mỗi trang" className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : null}
      </section>

      {view === "calendar" ? (
        <Suspense fallback={<EventListSkeleton />}>
          <CalendarView month={month} onMonthChange={changeMonth} />
        </Suspense>
      ) : (
        <>
          <div
            role="group"
            aria-label="Lọc theo chủ đề"
            className="flex flex-wrap items-center gap-2"
          >
            <span className="mr-1 text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Chủ đề
            </span>
            <Button
              variant={activeTag ? "secondary" : "default"}
              size="sm"
              className="h-10 px-3"
              aria-pressed={!activeTag}
              onClick={() => changeTag(null)}
            >
              Tất cả
            </Button>
            {tags.map((tag) => (
              <Button
                key={tag.id}
                variant={activeTag === tag.slug ? "default" : "secondary"}
                size="sm"
                className="h-10 px-3"
                aria-pressed={activeTag === tag.slug}
                onClick={() => changeTag(tag.slug)}
              >
                {tag.name}
              </Button>
            ))}
            <Button asChild variant="ghost" size="sm" className="h-10 px-3">
              <Link to="/topics">＋ Chủ đề</Link>
            </Button>
          </div>

          {state.status === "ready" ? (
            <p aria-live="polite" className="text-center text-meta text-muted-foreground">
              {state.meta.total} sự kiện
              {search ? ` cho “${search}”` : ""}
            </p>
          ) : null}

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
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {state.events.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>

              {state.meta.totalPages > 1 ? (
                <div className="mx-auto w-full max-w-md">
                  <Pagination
                    page={state.meta.page}
                    totalPages={state.meta.totalPages}
                    onChange={setPage}
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
