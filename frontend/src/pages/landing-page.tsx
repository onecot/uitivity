import { Link } from "react-router-dom";
import { Logo } from "@/components/common/logo.tsx";
import { SiteHeader } from "@/components/layout/site-header.tsx";
import GradientASCII from "@/components/reactbits/GradientASCII/GradientASCII.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Counter } from "@/components/ui/counter.tsx";
import { school } from "@/config/school.ts";
import { formatEventTime, formatSeats } from "@/lib/format.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
import { dayMonth, monthLabel, useLandingData } from "@/lib/use-landing-data.ts";
import type { ApiEvent } from "@/types/api.ts";

/**
 * Landing as a campus bulletin: the next real seminar, the programme list, the
 * faculties and the topics people follow. One quiet dot field behind the hero,
 * aware of both themes.
 */
export default function LandingPage() {
  useDocumentTitle();
  const data = useLandingData();
  const dark = useDarkMode();
  const next = data.events[0] ?? null;
  const rest = data.events.slice(1, 6);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader showMobileNav />

      <div className="relative overflow-hidden border-b border-border">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-70"
          style={{
            maskImage: "linear-gradient(to bottom, black 35%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, black 35%, transparent 100%)",
          }}
          aria-hidden="true"
        >
          <GradientASCII
            key={dark ? "dark" : "light"}
            lightMode={!dark}
            colors={dark ? ["#6f9bff", "#a78bfa", "#47cd89"] : ["#155eef", "#7c3aed", "#47cd89"]}
            shape="horizon"
            cellSize={15}
            glyphOpacity={dark ? 0.32 : 0.28}
            glow={dark ? 0.45 : 0.3}
            gradientOpacity={dark ? 0.32 : 0.28}
            speed={0.3}
            mouseInteraction
            intro
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/45 to-background/80" />
        </div>

        <section className="relative mx-auto grid w-full max-w-5xl gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.35fr_.65fr] lg:gap-14">
          <div>
            <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
              Bản tin {school.shortName} · {monthLabel(new Date().toISOString())}
            </p>
            <h1 className="mt-3 text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Tuần này ở {school.shortName}
              <br />
              <span className="text-primary">có gì?</span>
            </h1>
            <p className="mt-4 max-w-xl text-body text-muted-foreground">
              Seminar, workshop và hoạt động câu lạc bộ đang mở đăng ký. Chọn một buổi, giữ chỗ,
              nhận vé QR — điểm rèn luyện cập nhật sau khi điểm danh.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <StarBorder
                as={Link}
                to="/events"
                color={dark ? "#6f9bff" : "#155eef"}
                trailColor={dark ? "#a78bfa" : "#7c3aed"}
                backgroundColor="#155eef"
                textColor="#ffffff"
                borderColor={dark ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.28)"}
                radius={8}
                thickness={1}
                duration={7}
                hover="brighten"
                className="min-h-12 px-4 text-sm"
              >
                Xem lịch sự kiện
              </StarBorder>
              <Link
                to="/topics"
                className="inline-flex min-h-12 items-center rounded-control border border-input px-4 text-sm font-medium text-foreground hover:bg-muted"
              >
                Chủ đề đang theo dõi
              </Link>
            </div>

            <dl className="mt-8 grid max-w-lg grid-cols-3 divide-x divide-border border-y border-border">
              {[
                { value: data.eventTotal, label: "sự kiện sắp tới" },
                { value: data.clubTotal, label: "câu lạc bộ" },
                {
                  value: data.topics.length,
                  label: "chủ đề",
                },
              ].map((stat) => (
                <div key={stat.label} className="px-4 py-3 first:pl-0">
                  <dt className="text-caption uppercase tracking-wide text-muted-foreground">
                    {stat.label}
                  </dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums">
                    {stat.value ? <Counter to={stat.value} /> : "—"}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <aside className="lg:border-l lg:border-border lg:pl-8">
            <h2 className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Gần nhất
            </h2>
            {data.loading ? (
              <div className="mt-4 space-y-4" aria-hidden="true">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="h-16 animate-pulse rounded-control bg-muted" />
                ))}
              </div>
            ) : next ? (
              <div className="mt-4 space-y-4">
                <Link to={`/events/${next.id}`} className="group block">
                  <p className="text-3xl font-semibold tabular-nums text-primary">
                    {dayMonth(next.startTime)}
                  </p>
                  <p className="mt-1 text-base font-semibold leading-snug group-hover:text-primary">
                    {next.name}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatEventTime(next.startTime, next.endTime)} · {next.location}
                  </p>
                </Link>
                <ul className="space-y-3 border-t border-border pt-4">
                  {rest.slice(0, 3).map((event) => (
                    <li key={event.id}>
                      <Link
                        to={`/events/${event.id}`}
                        className="flex gap-3 text-sm hover:text-primary"
                      >
                        <span className="w-10 shrink-0 tabular-nums text-muted-foreground">
                          {dayMonth(event.startTime)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{event.name}</span>
                          <span className="block truncate text-meta text-muted-foreground">
                            {event.organizer.name}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                {data.failed ? "Chưa tải được sự kiện." : "Chưa có sự kiện sắp diễn ra."}
              </p>
            )}
          </aside>
        </section>
      </div>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <section aria-labelledby="landing-programme" className="py-10">
          <div className="flex items-end justify-between gap-3">
            <h2 id="landing-programme" className="text-2xl font-semibold tracking-tight">
              Chương trình đang mở
            </h2>
            <Link to="/events" className="text-sm font-medium text-primary hover:underline">
              Tất cả
            </Link>
          </div>

          {data.loading ? (
            <div className="mt-6 space-y-3" aria-hidden="true">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-16 animate-pulse border-b border-border bg-muted/60" />
              ))}
            </div>
          ) : (
            <ol className="mt-4 divide-y divide-border border-y border-border">
              {rest.map((event, index) => (
                <EventRow key={event.id} event={event} index={index + 1} />
              ))}
            </ol>
          )}
        </section>

        <div className="grid gap-10 border-t border-border py-10 lg:grid-cols-[1.1fr_.9fr]">
          <section aria-labelledby="landing-faculties">
            <h2
              id="landing-faculties"
              className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
            >
              Khoa tổ chức
            </h2>
            <ul className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {data.faculties.map((faculty) => (
                <li key={faculty.id} className="flex items-center gap-2 text-sm">
                  {faculty.logoUrl ? (
                    <Logo tile src={faculty.logoUrl} className="size-7" />
                  ) : null}
                  <span className="min-w-0 truncate">{faculty.name}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="landing-topics">
            <h2
              id="landing-topics"
              className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
            >
              Chủ đề
            </h2>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {data.topics.map((topic) => (
                <li key={topic.id}>
                  <Link
                    to={`/events?tag=${encodeURIComponent(topic.slug)}`}
                    className="underline decoration-border underline-offset-4 hover:decoration-primary"
                  >
                    {topic.name}
                    <span className="ml-1 text-meta text-muted-foreground">{topic.eventCount}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-md text-meta text-muted-foreground">
              Theo dõi chủ đề để nhận thông báo khi có sự kiện mới. Mọi nhắc lịch nằm trong chuông
              ở header.
            </p>
          </section>
        </div>

        <section className="border-t border-border py-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              <span className="font-medium">Bạn tổ chức sự kiện?</span>{" "}
              <span className="text-muted-foreground">
                Tạo, công bố, quét QR và cộng điểm trong cùng một chỗ.
              </span>
            </p>
            <Link
              to="/manage/events"
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
            >
              Vào trang quản lý →
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <p className="mx-auto w-full max-w-5xl px-4 text-meta text-muted-foreground sm:px-6">
          {school.footer}
        </p>
      </footer>
    </div>
  );
}

function EventRow({ event, index }: { event: ApiEvent; index: number }) {
  return (
    <li>
      <Link
        to={`/events/${event.id}`}
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 py-4 sm:gap-6"
      >
        <span className="flex w-12 flex-col items-center">
          <span className="text-caption tabular-nums text-muted-foreground">
            {String(index).padStart(2, "0")}
          </span>
          <span className="text-sm font-semibold tabular-nums">{dayMonth(event.startTime)}</span>
        </span>
        <span className="min-w-0">
          <span className="block truncate text-base font-medium group-hover:text-primary">
            {event.name}
          </span>
          <span className="mt-0.5 block truncate text-meta text-muted-foreground">
            {formatEventTime(event.startTime, event.endTime)} · {event.location} ·{" "}
            {event.organizer.name}
          </span>
        </span>
        <span className="flex items-center gap-3">
          {event.listingType === "LISTED" ? (
            <Badge variant="outline" className="hidden sm:inline-flex">
              Bài đăng gốc
            </Badge>
          ) : event.isFull ? (
            <Badge variant="warning" className="hidden sm:inline-flex">
              Đã đủ chỗ
            </Badge>
          ) : event.seatsLeft !== null ? (
            <span className="hidden text-meta text-muted-foreground sm:inline">
              {formatSeats(event.seatsLeft, false)}
            </span>
          ) : null}
          <span
            aria-hidden="true"
            className="text-muted-foreground transition-transform group-hover:translate-x-1"
          >
            →
          </span>
        </span>
      </Link>
    </li>
  );
}
