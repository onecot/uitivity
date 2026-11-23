import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { Logo } from "@/components/common/logo.tsx";
import { EventCard } from "@/components/events/event-card.tsx";
import { SiteHeader } from "@/components/layout/site-header.tsx";
import {
  CalendarIcon,
  MapPinIcon,
  SparkIcon,
  TicketIcon,
} from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { school } from "@/config/school.ts";
import { api, getStoredToken } from "@/lib/api.ts";
import { apiDocsUrl } from "@/lib/api-docs.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatEventTime } from "@/lib/format.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import type {
  ApiEvent,
  ClubListResponse,
  ClubSummary,
  ListEventsResponse,
  MyRegistrationsResponse,
  TopicTagsResponse,
  UnitListResponse,
} from "@/types/api.ts";

type Load<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

/**
 * Landing as a campus board: the next real seminar, what is coming up, which
 * units exist and what to follow. Every block loads on its own, so a sleeping
 * API never blanks the whole page.
 */
export default function LandingPage() {
  useDocumentTitle();
  const signedIn = getStoredToken() !== null;

  const [events, setEvents] = useState<Load<ListEventsResponse>>({ status: "loading" });
  const [clubs, setClubs] = useState<Load<ClubListResponse>>({ status: "loading" });
  const [tags, setTags] = useState<Load<TopicTagsResponse>>({ status: "loading" });
  const [departments, setDepartments] = useState<Load<UnitListResponse>>({ status: "loading" });
  const [myTicket, setMyTicket] = useState<{ name: string; time: string } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    setEvents({ status: "loading" });
    setClubs({ status: "loading" });
    setTags({ status: "loading" });
    setDepartments({ status: "loading" });

    api<ListEventsResponse>("/events?timeframe=upcoming&limit=12", { signal })
      .then((response) => setEvents({ status: "ready", data: response }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setEvents({ status: "error", message: messageForError(error) });
      });

    api<ClubListResponse>("/clubs?limit=12", { signal })
      .then((response) => setClubs({ status: "ready", data: response }))
      .catch(() => setClubs({ status: "error", message: "" }));

    api<TopicTagsResponse>("/tags", { signal })
      .then((response) => setTags({ status: "ready", data: response }))
      .catch(() => setTags({ status: "error", message: "" }));

    api<UnitListResponse>("/departments", { signal })
      .then((response) => setDepartments({ status: "ready", data: response }))
      .catch(() => setDepartments({ status: "error", message: "" }));

    if (signedIn) {
      api<MyRegistrationsResponse>("/me/registrations", { signal })
        .then((response) => {
          const next = response.data
            .filter(
              (row) =>
                row.status === "REGISTERED" &&
                new Date(row.event.startTime).getTime() > Date.now(),
            )
            .sort(
              (a, b) =>
                new Date(a.event.startTime).getTime() - new Date(b.event.startTime).getTime(),
            )[0];
          setMyTicket(
            next
              ? {
                  name: next.event.name,
                  time: formatEventTime(next.event.startTime, next.event.endTime),
                }
              : null,
          );
        })
        .catch(() => setMyTicket(null));
    }

    return () => controller.abort();
  }, [reloadToken, signedIn]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader showMobileNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        <Hero
          signedIn={signedIn}
          events={events}
          clubs={clubs}
          tags={tags}
          myTicket={myTicket}
        />
        <Upcoming
          events={events}
          tags={tags}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
        <Units clubs={clubs} departments={departments} />
        <Topics tags={tags} signedIn={signedIn} />
        <OrganizerBand signedIn={signedIn} />
      </main>
      <LandingFooter />
    </div>
  );
}

/** Earliest upcoming event, sorted by start time rather than by newest. */
function sortBySoonest(events: ApiEvent[]): ApiEvent[] {
  return [...events].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
  );
}

function Hero({
  signedIn,
  events,
  clubs,
  tags,
  myTicket,
}: {
  signedIn: boolean;
  events: Load<ListEventsResponse>;
  clubs: Load<ClubListResponse>;
  tags: Load<TopicTagsResponse>;
  myTicket: { name: string; time: string } | null;
}) {
  const upcoming = events.status === "ready" ? sortBySoonest(events.data.data) : [];
  const next = upcoming[0] ?? null;

  const stats = [
    events.status === "ready" ? `${events.data.meta.total} sự kiện sắp diễn ra` : null,
    clubs.status === "ready" ? `${clubs.data.meta.total} câu lạc bộ` : null,
    tags.status === "ready" ? `${tags.data.data.length} chủ đề` : null,
  ].filter(Boolean);

  return (
    <section className="grid gap-8 py-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center lg:gap-12">
      <div className="min-w-0 space-y-4">
        <p className="text-meta font-medium tracking-wide text-primary uppercase">
          Bảng tin {school.shortName}
        </p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-4xl">
          Tuần này ở {school.shortName} có gì?
        </h1>
        <p className="max-w-xl text-body text-muted-foreground">
          {stats.length > 0
            ? `${stats.join(" · ")}. Đăng ký một lần, nhận vé QR và điểm rèn luyện ngay trong ứng dụng.`
            : "Seminar, workshop, câu lạc bộ và điểm rèn luyện của UIT trong một chỗ."}
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/events">Xem tất cả sự kiện</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link to={signedIn ? "/topics" : "/login"}>
              {signedIn ? "Chủ đề đang theo dõi" : "Đăng nhập để theo dõi"}
            </Link>
          </Button>
        </div>

        {myTicket ? (
          <Link
            to="/tickets"
            className="flex max-w-md items-center gap-2 rounded-control border border-border bg-card px-3 py-2 text-sm transition-colors hover:border-primary/40"
          >
            <TicketIcon className="size-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-foreground">{myTicket.name}</span>
            <span className="shrink-0 text-meta text-muted-foreground">{myTicket.time}</span>
          </Link>
        ) : null}
      </div>

      <NextEventCard event={next} loading={events.status === "loading"} failed={events.status === "error"} />
    </section>
  );
}

/** The one event a visitor should see first, with a direct way in. */
function NextEventCard({
  event,
  loading,
  failed,
}: {
  event: ApiEvent | null;
  loading: boolean;
  failed: boolean;
}) {
  if (loading) {
    return (
      <Card className="space-y-3" aria-hidden="true">
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-11 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (failed) {
    return (
      <Card>
        <CardContent className="space-y-2">
          <p className="text-sm font-medium text-foreground">Chưa tải được sự kiện</p>
          <p className="text-sm text-muted-foreground">
            Máy chủ có thể đang khởi động. Danh sách đầy đủ vẫn mở được.
          </p>
          <Button asChild variant="secondary">
            <Link to="/events">Mở trang sự kiện</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!event) {
    return (
      <Card>
        <CardContent className="space-y-2">
          <p className="text-sm font-medium text-foreground">Chưa có sự kiện sắp diễn ra</p>
          <p className="text-sm text-muted-foreground">
            Khi câu lạc bộ mở đăng ký, sự kiện mới sẽ xuất hiện ở đây.
          </p>
          <Button asChild variant="secondary">
            <Link to="/topics">Theo dõi chủ đề để nhận tin</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="text-caption font-semibold uppercase tracking-wide text-primary">
          Gần nhất
        </p>
        <div>
          <p className="text-2xl font-semibold tracking-tight text-foreground">
            {formatEventTime(event.startTime, event.endTime)}
          </p>
          <h2 className="mt-1 line-clamp-2 text-base font-semibold text-foreground">
            {event.name}
          </h2>
        </div>
        <div className="space-y-1.5 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <MapPinIcon className="size-4 shrink-0" />
            <span className="truncate">{event.location}</span>
          </p>
          <p className="flex items-center gap-2">
            <SparkIcon className="size-4 shrink-0" />
            <span className="truncate">{event.organizer.name}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {event.listingType === "LISTED" ? (
            <Badge variant="outline">Bài đăng gốc</Badge>
          ) : event.isFull ? (
            <Badge variant="warning">Đã đủ chỗ</Badge>
          ) : (
            <Badge variant="success">
              {event.seatsLeft === null ? "Không giới hạn chỗ" : `Còn ${event.seatsLeft} chỗ`}
            </Badge>
          )}
          <Badge variant="neutral">{event.listingType === "LISTED" ? "Tham khảo" : "Có vé QR"}</Badge>
        </div>
        <Button asChild className="w-full">
          <Link to={`/events/${event.id}`}>
            {event.listingType === "LISTED" ? "Xem thông tin" : "Xem và đăng ký"}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function Upcoming({
  events,
  tags,
  onRetry,
}: {
  events: Load<ListEventsResponse>;
  tags: Load<TopicTagsResponse>;
  onRetry: () => void;
}) {
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const sorted = events.status === "ready" ? sortBySoonest(events.data.data) : [];
  const visible = activeTag
    ? sorted.filter((event) => event.tags.some((tag) => tag.slug === activeTag))
    : sorted;

  return (
    <section aria-labelledby="landing-upcoming" className="space-y-4 border-t border-border py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="landing-upcoming"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Sắp diễn ra
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Lọc theo chủ đề, rồi mở sự kiện để đăng ký.
          </p>
        </div>
        <Link
          to="/events"
          className="flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Xem tất cả
        </Link>
      </div>

      {tags.status === "ready" ? (
        <div role="group" aria-label="Lọc theo chủ đề" className="flex flex-wrap gap-2">
          <Button
            variant={activeTag === null ? "default" : "secondary"}
            size="sm"
            className="h-11 px-3"
            aria-pressed={activeTag === null}
            onClick={() => setActiveTag(null)}
          >
            Tất cả
          </Button>
          {tags.data.data.map((tag) => (
            <Button
              key={tag.id}
              variant={activeTag === tag.slug ? "default" : "secondary"}
              size="sm"
              className="h-11 px-3"
              aria-pressed={activeTag === tag.slug}
              onClick={() => setActiveTag(tag.slug)}
            >
              {tag.name}
            </Button>
          ))}
        </div>
      ) : null}

      {events.status === "loading" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-72 w-full rounded-card" />
          ))}
        </div>
      ) : null}

      {events.status === "error" ? <ErrorState message={events.message} onRetry={onRetry} /> : null}

      {events.status === "ready" && visible.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="size-5" />}
          title={activeTag ? "Chưa có sự kiện cho chủ đề này" : "Chưa có sự kiện sắp diễn ra"}
          description={
            activeTag
              ? "Thử chủ đề khác, hoặc xem toàn bộ danh sách sự kiện."
              : "Khi câu lạc bộ mở đăng ký, sự kiện sẽ xuất hiện ở đây."
          }
          action={
            activeTag ? (
              <Button variant="secondary" onClick={() => setActiveTag(null)}>
                Bỏ lọc chủ đề
              </Button>
            ) : (
              <Button asChild variant="secondary">
                <Link to="/events">Mở trang sự kiện</Link>
              </Button>
            )
          }
        />
      ) : null}

      {events.status === "ready" && visible.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.slice(0, 6).map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Units({
  clubs,
  departments,
}: {
  clubs: Load<ClubListResponse>;
  departments: Load<UnitListResponse>;
}) {
  // Departments also hold offices and partner units; the faculty block shows
  // only the real faculties, whose names start with "Khoa".
  const faculties =
    departments.status === "ready"
      ? departments.data.data.filter((unit) => unit.name.startsWith("Khoa "))
      : [];

  return (
    <section aria-labelledby="landing-units" className="space-y-4 border-t border-border py-8 sm:py-10">
      <div>
        <h2
          id="landing-units"
          className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          Đơn vị của trường
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Sự kiện ở UIT do các khoa và câu lạc bộ này tổ chức.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Khoa</h3>
          {departments.status === "loading" ? (
            <Skeleton className="h-40 w-full rounded-card" />
          ) : faculties.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa tải được danh sách khoa.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {faculties.map((unit) => (
                <li
                  key={unit.id}
                  className="flex min-h-14 items-center gap-2 rounded-card border border-border bg-card px-3"
                >
                  {unit.logoUrl ? <Logo src={unit.logoUrl} className="h-8 w-auto max-w-24" /> : null}
                  <span className="min-w-0 text-sm font-medium text-foreground">{unit.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">Câu lạc bộ</h3>
            <Link to="/clubs" className="text-sm font-medium text-primary hover:underline">
              Tất cả CLB
            </Link>
          </div>
          {clubs.status === "loading" ? (
            <Skeleton className="h-40 w-full rounded-card" />
          ) : clubs.status === "ready" && clubs.data.data.length > 0 ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {clubs.data.data.slice(0, 6).map((club) => (
                <li key={club.id}>
                  <ClubRow club={club} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Chưa tải được danh sách câu lạc bộ.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function ClubRow({ club }: { club: ClubSummary }) {
  return (
    <Link
      to={`/clubs/${club.id}`}
      className="flex min-h-14 items-center gap-2 rounded-card border border-border bg-card px-3 transition-colors hover:border-primary/40"
    >
      {club.logoUrl ? (
        <Logo src={club.logoUrl} className="size-8" />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-control bg-muted text-sm font-semibold text-muted-foreground"
        >
          {club.name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{club.name}</span>
        <span className="block text-caption text-muted-foreground">
          {club.memberCount} thành viên
        </span>
      </span>
    </Link>
  );
}

function Topics({ tags, signedIn }: { tags: Load<TopicTagsResponse>; signedIn: boolean }) {
  return (
    <section aria-labelledby="landing-topics" className="space-y-4 border-t border-border py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="landing-topics"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Chủ đề đang được quan tâm
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Theo dõi chủ đề để nhận thông báo khi có sự kiện mới; nhắc lịch nằm trong chuông ở
            góc phải header.
          </p>
        </div>
        <Link
          to={signedIn ? "/topics" : "/login"}
          className="flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          {signedIn ? "Quản lý theo dõi" : "Đăng nhập để theo dõi"}
        </Link>
      </div>

      {tags.status === "loading" ? <Skeleton className="h-10 w-2/3" /> : null}
      {tags.status === "ready" ? (
        <ul className="flex flex-wrap gap-2">
          {tags.data.data.map((tag) => (
            <li key={tag.id}>
              <Link
                to={`/events?tag=${encodeURIComponent(tag.slug)}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-chip border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40"
              >
                {tag.name}
                <span className="text-caption text-muted-foreground">{tag.eventCount}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

const ORGANIZER_STEPS = [
  "Tạo và công bố sự kiện",
  "Quét QR điểm danh tại cửa",
  "Điểm rèn luyện tự động",
] as const;

function OrganizerBand({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="landing-organizers" className="py-8 sm:py-10">
      <Card>
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2
              id="landing-organizers"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Bạn tổ chức sự kiện?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {ORGANIZER_STEPS.join(" → ")} — dành cho CLB và khoa.
            </p>
          </div>
          <Button asChild variant="secondary" className="shrink-0">
            <Link to={signedIn ? "/manage/events" : "/login"}>
              {signedIn ? "Vào trang quản lý" : "Đăng nhập để quản lý"}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-medium text-foreground">{school.footer}</p>
          <p className="mt-1 text-meta">Đồ án môn học {school.course}</p>
        </div>
        <a
          href={apiDocsUrl()}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center font-medium text-primary hover:underline"
        >
          Tài liệu API
        </a>
      </div>
    </footer>
  );
}
