import { useEffect, useState, type FormEvent } from "react";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { EventListSkeleton } from "@/components/common/loaders.tsx";
import { Pagination } from "@/components/common/pagination.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { EventCard } from "@/components/events/event-card.tsx";
import { CalendarIcon, SearchIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { api } from "@/lib/api.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { messageForError } from "@/lib/error-messages.ts";
import type { ApiEvent, ListEventsResponse, PaginationMeta } from "@/types/api.ts";

type EventsState =
  | { status: "loading" }
  | { status: "ready"; events: ApiEvent[]; meta: PaginationMeta }
  | { status: "error"; message: string };

const PAGE_SIZES = [12, 24, 48];

export default function EventsPage() {
  useDocumentTitle("Sự kiện");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<EventsState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) {
      params.set("search", search);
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
  }, [page, limit, search, reloadToken]);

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
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Sự kiện
        </h1>
        <p className="text-sm text-muted-foreground">
          Hoạt động đang mở đăng ký tại Đại học Công nghệ Thông tin.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearch} className="flex w-full gap-2 sm:max-w-md">
          <Input
            type="search"
            name="search"
            aria-label="Tìm sự kiện theo tên"
            placeholder="Tìm theo tên sự kiện"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" variant="secondary" className="shrink-0 px-4" aria-label="Tìm sự kiện">
            <SearchIcon />
            <span className="hidden sm:inline">Tìm</span>
          </Button>
        </form>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          {state.status === "ready" ? (
            <p className="text-sm text-muted-foreground">{state.meta.total} sự kiện</p>
          ) : null}
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Hiển thị</span>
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
          title={search ? "Không tìm thấy sự kiện phù hợp" : "Chưa có sự kiện nào"}
          description={
            search
              ? `Không có sự kiện nào khớp với “${search}”. Thử từ khoá khác nhé.`
              : "Khi các câu lạc bộ mở đăng ký, sự kiện sẽ xuất hiện ở đây."
          }
          action={
            search ? (
              <Button variant="secondary" onClick={clearSearch}>
                Xoá tìm kiếm
              </Button>
            ) : null
          }
        />
      ) : null}

      {state.status === "ready" && state.events.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {state.events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

          {state.meta.totalPages > 1 ? (
            <Pagination
              page={state.meta.page}
              totalPages={state.meta.totalPages}
              onChange={setPage}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
