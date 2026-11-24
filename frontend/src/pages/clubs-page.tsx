import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ClubCard } from "@/components/clubs/club-card.tsx";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { Logo } from "@/components/common/logo.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { Pagination } from "@/components/common/pagination.tsx";
import { SlowServerNotice } from "@/components/common/slow-server-notice.tsx";
import { BellIcon, SearchIcon, UsersIcon } from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { api } from "@/lib/api.ts";
import { coverTint } from "@/lib/cover-tint.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDate } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type {
  ClubListResponse,
  ClubSummary,
  MemberStatus,
  Membership,
  MyClubsResponse,
  PaginationMeta,
} from "@/types/api.ts";

const PAGE_SIZE = 12;

type ClubsState =
  | { status: "loading" }
  | { status: "ready"; clubs: ClubSummary[]; meta: PaginationMeta }
  | { status: "error"; message: string };

type MyClubsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; memberships: Membership[] }
  | { status: "error"; message: string };

const STATUS_LABEL: Record<MemberStatus, string> = {
  ACTIVE: "Đang tham gia",
  PENDING: "Đang chờ duyệt",
  LEFT: "Đã rời",
};

const POSITION_LABEL = {
  OWNER: "Chủ nhiệm",
  OFFICER: "Cán bộ",
  MEMBER: "Thành viên",
} as const;

function ClubGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-3 rounded-card border border-border bg-card p-5">
          <Skeleton className="size-11 rounded-control" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      ))}
    </div>
  );
}

function ClubMonogram({ club }: { club: Membership["club"] }) {
  if (club.logoUrl) {
    return <Logo src={club.logoUrl} className="size-10" />;
  }

  const tint = coverTint(club.name);
  const initial = club.name.trim().charAt(0).toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-control text-sm font-semibold",
        tint.bg,
        tint.text,
      )}
    >
      {initial}
    </span>
  );
}

function MyClubRow({ membership }: { membership: Membership }) {
  return (
    <li>
      <Link
        to={`/clubs/${membership.club.id}`}
        className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
      >
        <ClubMonogram club={membership.club} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{membership.club.name}</p>
          <p className="mt-0.5 truncate text-meta text-muted-foreground">
            {membership.joinedAt
              ? `Tham gia ${formatDate(membership.joinedAt)}`
              : "Đơn đang chờ ban điều hành duyệt"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge variant={membership.status === "ACTIVE" ? "success" : "warning"}>
            {STATUS_LABEL[membership.status]}
          </Badge>
          {membership.status === "ACTIVE" ? (
            <Badge variant="outline">{POSITION_LABEL[membership.position]}</Badge>
          ) : null}
        </div>
      </Link>
    </li>
  );
}

export default function ClubsPage() {
  useDocumentTitle("Câu lạc bộ");
  const { status: authStatus } = useAuth();
  const [tab, setTab] = useState<"all" | "mine">("all");

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [clubs, setClubs] = useState<ClubsState>({ status: "loading" });

  const [mine, setMine] = useState<MyClubsState>({ status: "idle" });
  const [mineReload, setMineReload] = useState(0);

  useEffect(() => {
    if (tab !== "all") {
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (search) {
      params.set("search", search);
    }

    setClubs({ status: "loading" });

    api<ClubListResponse>(`/clubs?${params.toString()}`, { signal: controller.signal })
      .then((response) => {
        setClubs({ status: "ready", clubs: response.data, meta: response.meta });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setClubs({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [tab, page, search, reloadToken]);

  // Fetched for both tabs: the browse tab shows a notice for a pending request.
  useEffect(() => {
    if (authStatus !== "authenticated") {
      return;
    }

    const controller = new AbortController();
    setMine({ status: "loading" });

    api<MyClubsResponse>("/me/clubs", { signal: controller.signal })
      .then((response) => {
        setMine({ status: "ready", memberships: response.data });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setMine({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [authStatus, mineReload]);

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

  const pendingMemberships =
    mine.status === "ready" ? mine.memberships.filter((row) => row.status === "PENDING") : [];

  return (
    <div className="space-y-6">
      <SlowServerNotice />

      <PageHeader
        eyebrow="Cộng đồng"
        title="Câu lạc bộ"
        description="Tìm câu lạc bộ phù hợp và gửi đơn xin gia nhập. Ban điều hành CLB sẽ duyệt đơn của bạn."
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as "all" | "mine")}>
        <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-3 sm:flex-row-reverse sm:items-center sm:justify-between sm:p-4">
          <TabsList className="grid w-full grid-cols-2 sm:w-auto">
            <TabsTrigger value="all" className="h-11 px-4">
              Tất cả
            </TabsTrigger>
            <TabsTrigger value="mine" className="h-11 px-4">
              CLB của tôi
            </TabsTrigger>
          </TabsList>

          {tab === "all" ? (
            <form onSubmit={handleSearch} className="flex w-full gap-2 sm:max-w-md">
              <Input
                type="search"
                name="search"
                aria-label="Tìm câu lạc bộ theo tên"
                placeholder="Tìm theo tên câu lạc bộ"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <Button
                type="submit"
                variant="secondary"
                className="shrink-0 px-4"
                aria-label="Tìm câu lạc bộ"
              >
                <SearchIcon />
                <span className="hidden sm:inline">Tìm</span>
              </Button>
            </form>
          ) : (
            <p className="text-meta text-muted-foreground">
              Các CLB bạn đang tham gia và đơn đang chờ duyệt.
            </p>
          )}
        </div>

        <TabsContent value="all" className="mt-6 space-y-5">
          {pendingMemberships.length > 0 ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-card border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning"
            >
              <BellIcon className="mt-0.5 size-4 shrink-0" />
              <p>
                <span className="font-semibold">Đơn xin gia nhập đang chờ duyệt:</span>{" "}
                {pendingMemberships.map((row, index) => (
                  <span key={row.id}>
                    {index > 0 ? ", " : ""}
                    <Link
                      to={`/clubs/${row.club.id}`}
                      className="font-medium underline underline-offset-2 hover:text-foreground"
                    >
                      {row.club.name}
                    </Link>
                  </span>
                ))}
                . Ban điều hành sẽ phản hồi sớm.
              </p>
            </div>
          ) : null}

          <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
            <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Danh sách câu lạc bộ
            </h2>
            {clubs.status === "ready" ? (
              <p className="text-meta text-muted-foreground">
                {clubs.meta.total} câu lạc bộ
                {search ? ` cho “${search}”` : ""}
              </p>
            ) : null}
          </div>

          {clubs.status === "loading" ? <ClubGridSkeleton /> : null}

          {clubs.status === "error" ? (
            <ErrorState
              message={clubs.message}
              onRetry={() => setReloadToken((token) => token + 1)}
            />
          ) : null}

          {clubs.status === "ready" && clubs.clubs.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="size-5" />}
              title={search ? "Không tìm thấy câu lạc bộ phù hợp" : "Chưa có câu lạc bộ nào"}
              description={
                search
                  ? `Không có câu lạc bộ nào khớp với “${search}”. Thử từ khoá khác nhé.`
                  : "Khi các câu lạc bộ được duyệt, chúng sẽ xuất hiện ở đây."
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

          {clubs.status === "ready" && clubs.clubs.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {clubs.clubs.map((club) => (
                  <ClubCard key={club.id} club={club} />
                ))}
              </div>
              {clubs.meta.totalPages > 1 ? (
                <Pagination
                  page={clubs.meta.page}
                  totalPages={clubs.meta.totalPages}
                  onChange={setPage}
                />
              ) : null}
            </>
          ) : null}
        </TabsContent>

        <TabsContent value="mine" className="mt-6 space-y-5">
          {authStatus === "anonymous" ? (
            <EmptyState
              icon={<UsersIcon className="size-5" />}
              title="Đăng nhập để xem CLB của bạn"
              description="Sau khi đăng nhập, bạn sẽ thấy các câu lạc bộ đang tham gia và đơn đang chờ duyệt."
              action={
                <Button asChild>
                  <Link to="/login" state={{ from: "/clubs" }}>
                    Đăng nhập
                  </Link>
                </Button>
              }
            />
          ) : null}

          {authStatus === "authenticated" && mine.status === "loading" ? (
            <div className="space-y-3" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full rounded-card" />
              ))}
            </div>
          ) : null}

          {authStatus === "authenticated" && mine.status === "error" ? (
            <ErrorState
              message={mine.message}
              onRetry={() => setMineReload((token) => token + 1)}
            />
          ) : null}

          {authStatus === "authenticated" && mine.status === "ready" && mine.memberships.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="size-5" />}
              title="Bạn chưa tham gia câu lạc bộ nào"
              description="Chuyển sang tab “Tất cả” để tìm và gửi đơn xin gia nhập."
              action={
                <Button variant="secondary" onClick={() => setTab("all")}>
                  Xem danh sách CLB
                </Button>
              }
            />
          ) : null}

          {authStatus === "authenticated" && mine.status === "ready" && mine.memberships.length > 0 ? (
            <>
              <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
                <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Câu lạc bộ của tôi
                </h2>
                <p className="text-meta text-muted-foreground">
                  {mine.memberships.length} câu lạc bộ
                </p>
              </div>
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                {mine.memberships.map((membership) => (
                  <MyClubRow key={membership.id} membership={membership} />
                ))}
              </ul>
            </>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}
