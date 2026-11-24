import { Link } from "react-router-dom";
import { Logo } from "@/components/common/logo.tsx";
import FluxLines from "@/components/reactbits/FluxLines/FluxLines.tsx";
import { school } from "@/config/school.ts";
import { formatEventTime, formatSeats } from "@/lib/format.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { dayMonth, monthLabel, useLabData } from "@/pages/labs/use-lab-data.ts";

/** Direction B — dark bento board with a live flux background. */
export default function LabLandingB() {
  useDocumentTitle("Lab B · Sân chơi số");
  const data = useLabData();
  const next = data.events[0] ?? null;
  const upcoming = data.events.slice(1, 4);

  return (
    <div className="dark min-h-dvh bg-background text-foreground">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <FluxLines
            colors={["#155eef", "#7c3aed", "#47cd89"]}
            speed={0.45}
            scale={1.1}
            turbulence={0.35}
            glow={0.8}
            lineWidth={1}
            opacity={0.55}
            mouseInteraction
            intro
            transparent
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/60 to-background" />
        </div>

        <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link to="/lab" className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            {school.appName}
            <span className="rounded-chip border border-white/15 px-1.5 text-caption font-normal text-muted-foreground">
              B
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm" aria-label="Điều hướng bản thử">
            <Link to="/events" className="flex min-h-11 items-center rounded-control px-3 text-muted-foreground hover:bg-white/5 hover:text-foreground">
              Sự kiện
            </Link>
            <Link to="/clubs" className="hidden min-h-11 items-center rounded-control px-3 text-muted-foreground hover:bg-white/5 hover:text-foreground sm:flex">
              CLB
            </Link>
            <Link to="/topics" className="flex min-h-11 items-center rounded-control bg-white/10 px-3 font-medium">
              Chủ đề
            </Link>
          </nav>
        </header>

        <section className="relative mx-auto w-full max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-caption font-semibold uppercase tracking-[0.2em] text-primary">
                {monthLabel(new Date().toISOString())} · {school.shortName}
              </p>
              <h1 className="mt-2 max-w-2xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
                Mọi hoạt động UIT,
                <br />
                gói trong một màn hình.
              </h1>
            </div>
            <Link
              to="/events"
              className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Mở lịch sự kiện
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-6 lg:grid-cols-12">
            <article className="sm:col-span-6 lg:col-span-7 lg:row-span-2">
              <div className="flex h-full flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-caption font-semibold uppercase tracking-[0.2em] text-primary">
                    Sự kiện kế tiếp
                  </span>
                  {next ? (
                    <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-caption text-muted-foreground">
                      {formatEventTime(next.startTime, next.endTime)}
                    </span>
                  ) : null}
                </div>

                {data.loading ? (
                  <div className="mt-8 h-40 animate-pulse rounded-2xl bg-white/5" aria-hidden="true" />
                ) : next ? (
                  <>
                    <div className="mt-6">
                      <p className="text-6xl font-semibold tabular-nums leading-none text-white/90 sm:text-7xl">
                        {dayMonth(next.startTime)}
                      </p>
                      <h2 className="mt-4 max-w-lg text-2xl font-semibold leading-snug">
                        {next.name}
                      </h2>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {next.location} · {next.organizer.name}
                      </p>
                    </div>
                    <div className="mt-6 flex flex-wrap items-center gap-2">
                      {next.listingType === "LISTED" ? (
                        <span className="rounded-full border border-white/15 px-3 py-1 text-meta text-muted-foreground">
                          Bài đăng gốc
                        </span>
                      ) : (
                        <span className="rounded-full bg-success-soft px-3 py-1 text-meta text-success">
                          {next.isFull
                            ? "Đã đủ chỗ"
                            : next.seatsLeft === null
                              ? "Không giới hạn chỗ"
                              : formatSeats(next.seatsLeft, false)}
                        </span>
                      )}
                      <Link
                        to={`/events/${next.id}`}
                        className="ml-auto inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-semibold text-[#0b0f17] hover:bg-white/90"
                      >
                        {next.listingType === "LISTED" ? "Xem thông tin →" : "Xem & đăng ký →"}
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="mt-8 text-sm text-muted-foreground">
                    {data.failed ? "Chưa tải được sự kiện." : "Chưa có sự kiện sắp diễn ra."}
                  </p>
                )}
              </div>
            </article>

            <div className="grid grid-cols-3 gap-3 sm:col-span-6 lg:col-span-5">
              {[
                { value: data.eventTotal, label: "sự kiện" },
                { value: data.clubTotal, label: "câu lạc bộ" },
                { value: data.topics.length, label: "chủ đề" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm"
                >
                  <p className="text-3xl font-semibold tabular-nums">{stat.value || "—"}</p>
                  <p className="mt-1 text-caption uppercase tracking-wide text-muted-foreground">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap content-start gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm sm:col-span-6 lg:col-span-5">
              {data.topics.slice(0, 8).map((topic) => (
                <Link
                  key={topic.id}
                  to={`/events?tag=${encodeURIComponent(topic.slug)}`}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-meta text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
                >
                  {topic.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
        <section aria-labelledby="b-sap-dien-ra">
          <div className="flex items-end justify-between gap-3">
            <h2 id="b-sap-dien-ra" className="text-2xl font-semibold tracking-tight">
              Tiếp theo
            </h2>
            <Link to="/events" className="text-sm font-medium text-primary hover:underline">
              Tất cả sự kiện
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {data.loading
              ? [0, 1, 2].map((index) => (
                  <div key={index} className="h-56 animate-pulse rounded-3xl bg-white/5" aria-hidden="true" />
                ))
              : upcoming.map((event) => (
                  <Link
                    key={event.id}
                    to={`/events/${event.id}`}
                    className="group flex flex-col rounded-3xl border border-white/10 bg-white/[0.03] p-5 transition-all hover:-translate-y-1 hover:border-primary/50 hover:bg-white/[0.06]"
                  >
                    <span className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      {dayMonth(event.startTime)} · {event.organizer.name}
                    </span>
                    <span className="mt-3 line-clamp-2 text-lg font-semibold leading-snug group-hover:text-primary">
                      {event.name}
                    </span>
                    <span className="mt-2 text-meta text-muted-foreground">
                      {event.location}
                    </span>
                    <span className="mt-auto pt-6 text-sm font-medium text-primary">
                      Chi tiết →
                    </span>
                  </Link>
                ))}
          </div>
        </section>

        <section aria-labelledby="b-don-vi" className="mt-12">
          <h2 id="b-don-vi" className="text-caption font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Khoa & câu lạc bộ
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.faculties.map((faculty) => (
              <div
                key={faculty.id}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
              >
                {faculty.logoUrl ? <Logo tile src={faculty.logoUrl} className="size-8" /> : null}
                <span className="min-w-0 truncate text-sm">{faculty.name}</span>
              </div>
            ))}
            {data.clubs.slice(0, 3).map((club) => (
              <Link
                key={club.id}
                to={`/clubs/${club.id}`}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 transition-colors hover:border-primary/50"
              >
                {club.logoUrl ? <Logo src={club.logoUrl} className="size-8" /> : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{club.name}</span>
                  <span className="block text-caption text-muted-foreground">
                    {club.memberCount} thành viên
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-12 rounded-3xl border border-white/10 bg-gradient-to-r from-primary/20 via-transparent to-[#7c3aed]/20 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">CLB hoặc khoa của bạn tổ chức sự kiện?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tạo và công bố, quét QR tại cửa, điểm rèn luyện tự cộng.
              </p>
            </div>
            <Link
              to="/manage/events"
              className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/20 px-4 text-sm font-medium hover:bg-white/10"
            >
              Vào trang quản lý
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-5">
        <p className="mx-auto w-full max-w-6xl px-4 text-meta text-muted-foreground sm:px-6">
          {school.footer}
        </p>
      </footer>
    </div>
  );
}
