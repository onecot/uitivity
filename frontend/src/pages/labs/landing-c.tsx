import { Link } from "react-router-dom";
import { Logo } from "@/components/common/logo.tsx";
import Aurora from "@/components/reactbits/Aurora/Aurora.tsx";
import { school } from "@/config/school.ts";
import { formatEventTime, formatSeats } from "@/lib/format.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { dayMonth, monthLabel, useLabData } from "@/pages/labs/use-lab-data.ts";

/** Direction C — aurora hero, glass panels, centred composition. */
export default function LabLandingC() {
  useDocumentTitle("Lab C · Kính & ánh sáng");
  const data = useLabData();
  const next = data.events[0] ?? null;

  return (
    <div className="dark min-h-dvh bg-[#070b14] text-white">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[720px]" aria-hidden="true">
          <Aurora
            colorStops={["#155eef", "#7c3aed", "#47cd89"]}
            amplitude={1}
            blend={0.5}
            speed={0.5}
            glow={1}
            layers={2}
            height={1}
            opacity={0.6}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#070b14]/15 via-[#070b14]/45 to-[#070b14]" />
        </div>

        <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <Link to="/lab" className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-2.5 rounded-full bg-[#6f9bff]" aria-hidden="true" />
            {school.appName}
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-caption font-normal text-white/50">
              C
            </span>
          </Link>
          <nav aria-label="Điều hướng bản thử">
            <ul className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 text-sm backdrop-blur-md">
              <li>
                <Link to="/events" className="flex min-h-9 items-center rounded-full px-3 text-white/70 hover:bg-white/10 hover:text-white">
                  Sự kiện
                </Link>
              </li>
              <li className="hidden sm:block">
                <Link to="/clubs" className="flex min-h-9 items-center rounded-full px-3 text-white/70 hover:bg-white/10 hover:text-white">
                  CLB
                </Link>
              </li>
              <li>
                <Link to="/login" className="flex min-h-9 items-center rounded-full bg-white px-3 font-medium text-[#070b14]">
                  Đăng nhập
                </Link>
              </li>
            </ul>
          </nav>
        </header>

        <section className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-16">
          <p className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-caption uppercase tracking-[0.18em] text-white/70 backdrop-blur-md">
            {school.shortName} · {monthLabel(new Date().toISOString())}
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Một nơi để không bỏ lỡ
            <br />
            <span className="bg-gradient-to-r from-[#9db4ff] via-[#c4b5fd] to-[#7bdba5] bg-clip-text text-transparent">
              hoạt động nào của UIT.
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-body text-white/65">
            Seminar, workshop, câu lạc bộ và điểm rèn luyện. Đăng ký một lần, nhận vé QR, điểm
            danh tại cửa.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/events"
              className="inline-flex min-h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-[#070b14] hover:bg-white/90"
            >
              Khám phá sự kiện
            </Link>
            <Link
              to="/topics"
              className="inline-flex min-h-12 items-center rounded-full border border-white/20 bg-white/5 px-6 text-sm font-medium backdrop-blur-md hover:bg-white/10"
            >
              Theo dõi chủ đề
            </Link>
          </div>

          <dl className="mt-10 grid w-full max-w-2xl grid-cols-3 overflow-hidden rounded-2xl border border-white/15 bg-white/5 text-left backdrop-blur-xl">
            {[
              { value: data.eventTotal, label: "sự kiện đang mở" },
              { value: data.clubTotal, label: "câu lạc bộ" },
              { value: data.topics.length, label: "chủ đề" },
            ].map((stat, index) => (
              <div
                key={stat.label}
                className={`px-4 py-4 sm:px-6 ${index > 0 ? "border-l border-white/10" : ""}`}
              >
                <dt className="text-caption uppercase tracking-wide text-white/50">{stat.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{stat.value || "—"}</dd>
              </div>
            ))}
          </dl>

          {next ? (
            <Link
              to={`/events/${next.id}`}
              className="mt-6 flex w-full max-w-2xl flex-col gap-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left backdrop-blur-md transition-colors hover:border-white/25 sm:flex-row sm:items-center sm:gap-3"
            >
              <span className="text-caption uppercase tracking-wide text-white/50">Gần nhất</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{next.name}</span>
              <span className="text-meta text-white/60">
                {dayMonth(next.startTime)} · {formatEventTime(next.startTime, next.endTime)}
              </span>
            </Link>
          ) : null}
        </section>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
        <section aria-labelledby="c-sap-dien-ra">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="c-sap-dien-ra" className="text-2xl font-semibold tracking-tight">
                Sắp diễn ra
              </h2>
              <p className="mt-1 text-sm text-white/55">Vuốt ngang để xem thêm.</p>
            </div>
            <Link to="/events" className="min-h-11 text-sm font-medium text-[#9db4ff] hover:underline">
              Xem tất cả
            </Link>
          </div>

          <div className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0 [scrollbar-width:thin]">
            {data.loading
              ? [0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="h-64 w-72 shrink-0 animate-pulse rounded-2xl border border-white/10 bg-white/5"
                    aria-hidden="true"
                  />
                ))
              : data.events.slice(0, 6).map((event) => (
                  <Link
                    key={event.id}
                    to={`/events/${event.id}`}
                    className="group flex w-72 shrink-0 snap-start flex-col rounded-2xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-xl transition-colors hover:border-white/25"
                  >
                    <span className="text-caption uppercase tracking-[0.18em] text-[#9db4ff]">
                      {dayMonth(event.startTime)} · {event.organizer.name}
                    </span>
                    <span className="mt-3 line-clamp-3 text-lg font-semibold leading-snug">
                      {event.name}
                    </span>
                    <span className="mt-2 text-meta text-white/55">{event.location}</span>
                    <span className="mt-auto flex items-center justify-between pt-6 text-meta">
                      <span className="text-white/55">
                        {event.listingType === "LISTED"
                          ? "Bài đăng gốc"
                          : event.isFull
                            ? "Đã đủ chỗ"
                            : event.seatsLeft === null
                              ? "Không giới hạn"
                              : formatSeats(event.seatsLeft, false)}
                      </span>
                      <span className="font-medium text-white group-hover:text-[#9db4ff]">Chi tiết →</span>
                    </span>
                  </Link>
                ))}
          </div>
        </section>

        <section aria-labelledby="c-don-vi" className="mt-10">
          <h2 id="c-don-vi" className="text-caption uppercase tracking-[0.2em] text-white/50">
            Đơn vị
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.faculties.map((faculty) => (
              <li
                key={faculty.id}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm backdrop-blur-md"
              >
                {faculty.logoUrl ? <Logo tile src={faculty.logoUrl} className="size-6" /> : null}
                {faculty.name}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="c-chu-de" className="mt-8">
          <h2 id="c-chu-de" className="text-caption uppercase tracking-[0.2em] text-white/50">
            Chủ đề đang quan tâm
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.topics.map((topic) => (
              <li key={topic.id}>
                <Link
                  to={`/events?tag=${encodeURIComponent(topic.slug)}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-white/10 bg-white/5 px-4 text-sm backdrop-blur-md hover:bg-white/10"
                >
                  {topic.name}
                  <span className="ml-2 text-caption text-white/45">{topic.eventCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10 flex flex-col items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Dành cho ban tổ chức</h2>
            <p className="mt-1 text-sm text-white/60">
              Tạo sự kiện, quét QR, cộng điểm — không cần bảng tính.
            </p>
          </div>
          <Link
            to="/manage/events"
            className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-medium hover:bg-white/10"
          >
            Vào trang quản lý
          </Link>
        </section>
      </main>

      <footer className="border-t border-white/10 py-5">
        <p className="mx-auto w-full max-w-6xl px-4 text-meta text-white/40 sm:px-6">{school.footer}</p>
      </footer>
    </div>
  );
}
