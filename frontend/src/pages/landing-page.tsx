import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  AwardIcon,
  CalendarIcon,
  MapPinIcon,
  ScanIcon,
  ShieldIcon,
  SparkIcon,
  TicketIcon,
  UsersIcon,
} from "@/components/icons.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { school } from "@/config/school.ts";
import { getStoredToken } from "@/lib/api.ts";
import { apiDocsUrl } from "@/lib/api-docs.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";

/**
 * Public landing page. It renders without any API call so it still works while
 * the API server is asleep; the only session signal is the stored token, which
 * is read synchronously instead of waiting for `/auth/me`.
 */
export default function LandingPage() {
  useDocumentTitle();
  const signedIn = getStoredToken() !== null;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <LandingHeader signedIn={signedIn} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        <Hero signedIn={signedIn} />
        <Features />
        <HowItWorks />
        <Audience />
        <FinalCall signedIn={signedIn} />
      </main>
      <LandingFooter />
    </div>
  );
}

function LandingHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0">
        <Link
          to="/"
          className="flex min-h-11 items-center gap-2 rounded-control px-1 text-foreground"
        >
          <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
          <span className="text-brand font-semibold tracking-tight">{school.appName}</span>
        </Link>

        <nav
          aria-label="Liên kết trang chủ"
          className="order-3 flex w-full items-center gap-5 border-t border-border pt-2 text-sm sm:order-none sm:w-auto sm:border-0 sm:pt-0"
        >
          <Link
            to="/events"
            className="flex min-h-11 items-center font-medium text-foreground hover:text-primary"
          >
            Sự kiện
          </Link>
          <Link
            to="/clubs"
            className="flex min-h-11 items-center font-medium text-foreground hover:text-primary"
          >
            Câu lạc bộ
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {signedIn ? (
            <Button asChild>
              <Link to="/events">Vào ứng dụng</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link to="/login">Đăng nhập</Link>
              </Button>
              <Button asChild>
                <Link to="/register">Đăng ký</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="grid gap-10 py-10 sm:py-14 lg:grid-cols-2 lg:items-center lg:gap-12">
      <div className="min-w-0 space-y-5">
        <p className="text-meta font-medium tracking-wide text-primary uppercase">
          Dành cho sinh viên {school.shortName}
        </p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-4xl">
          {school.tagline}
        </h1>
        <p className="max-w-xl text-body text-muted-foreground">
          Tìm câu lạc bộ, đăng ký sự kiện, nhận vé QR và theo dõi{" "}
          {school.labels.trainingPoints.toLowerCase()} — gọn trong một ứng dụng thay cho bài
          đăng và biểu mẫu rải rác.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/events">Khám phá sự kiện</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link to={signedIn ? "/events" : "/login"}>
              {signedIn ? "Vào ứng dụng" : "Đăng nhập"}
            </Link>
          </Button>
        </div>
      </div>

      <TicketPreview />
    </section>
  );
}

/** Static illustration of a ticket; the QR value is a fixed sample string. */
function TicketPreview() {
  return (
    <div className="mx-auto w-full max-w-sm">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-caption text-muted-foreground uppercase">Vé sự kiện</p>
              <h2 className="mt-1 truncate text-base font-semibold text-foreground">
                Workshop Git &amp; GitHub
              </h2>
            </div>
            <Badge variant="success">Đã đăng ký</Badge>
          </div>

          <dl className="space-y-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarIcon className="size-4 shrink-0" />
              <dt className="sr-only">Thời gian</dt>
              <dd>08:00 – 10:00</dd>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPinIcon className="size-4 shrink-0" />
              <dt className="sr-only">Địa điểm</dt>
              <dd>Phòng B1.02</dd>
            </div>
          </dl>

          <div className="flex flex-col items-center gap-2 rounded-card border border-border bg-card py-5">
            <div className="rounded-control bg-qr-paper p-2" aria-hidden="true">
              <QRCodeSVG
                value="UITIVITY-MAU-VE-SU-KIEN-KHONG-PHAI-VE-THAT"
                size={144}
                fgColor="var(--color-qr-ink)"
                bgColor="var(--color-qr-paper)"
              />
            </div>
            <p className="text-caption text-muted-foreground">Minh họa</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

const FEATURES = [
  {
    icon: UsersIcon,
    title: "Khám phá câu lạc bộ và sự kiện",
    body: "Xem câu lạc bộ của trường, sự kiện đang mở đăng ký và thông tin chi tiết từng hoạt động.",
  },
  {
    icon: TicketIcon,
    title: "Đăng ký và nhận vé QR",
    body: "Đăng ký một lần là có vé QR ngay trong ứng dụng, dùng khi điểm danh tại cửa.",
  },
  {
    icon: SparkIcon,
    title: "Danh sách chờ tự động",
    body: "Sự kiện hết chỗ thì bạn vào danh sách chờ; ai chờ lâu nhất được nâng lên khi có người huỷ.",
  },
  {
    icon: AwardIcon,
    title: `${school.labels.trainingPoints} tự động`,
    body: `Điểm được cộng sau khi bạn được điểm danh tại cửa và xem lại được theo học kỳ.`,
  },
] as const;

function Features() {
  return (
    <section aria-labelledby="landing-features" className="py-10 sm:py-14">
      <h2
        id="landing-features"
        className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
      >
        Ứng dụng làm được gì
      </h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((feature) => (
          <li key={feature.title}>
            <Card className="flex h-full flex-col gap-3 p-5">
              <span className="flex size-10 items-center justify-center rounded-control bg-primary-soft text-primary">
                <feature.icon className="size-5" />
              </span>
              <h3 className="text-base font-semibold text-foreground">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.body}</p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS = [
  { title: "Tìm sự kiện", body: "Duyệt danh sách sự kiện hoặc tìm theo tên." },
  { title: "Đăng ký nhận vé QR", body: "Giữ chỗ và nhận vé ngay trong ứng dụng." },
  { title: "Quét QR tại cửa", body: "Ban tổ chức điểm danh bằng camera của điện thoại." },
  { title: "Điểm được cộng", body: "Điểm rèn luyện hiện trong hồ sơ của bạn." },
] as const;

function HowItWorks() {
  return (
    <section aria-labelledby="landing-steps" className="py-10 sm:py-14">
      <h2
        id="landing-steps"
        className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
      >
        Cách hoạt động
      </h2>
      <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3 rounded-card border border-border bg-card p-5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
              {index + 1}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const AUDIENCE = [
  {
    icon: UsersIcon,
    title: "Sinh viên",
    body: "Tìm câu lạc bộ, đăng ký sự kiện, giữ vé QR và theo dõi điểm rèn luyện của mình.",
  },
  {
    icon: ShieldIcon,
    title: "Ban tổ chức câu lạc bộ",
    body: "Tạo và công bố sự kiện, duyệt đơn xin gia nhập, quét QR điểm danh tại cửa.",
  },
  {
    icon: ScanIcon,
    title: `Cán bộ ${school.labels.department.toLowerCase()}`,
    body: "Tổ chức sự kiện cho khoa, theo dõi người tham gia và điểm danh tại chỗ.",
  },
] as const;

function Audience() {
  return (
    <section aria-labelledby="landing-audience" className="py-10 sm:py-14">
      <h2
        id="landing-audience"
        className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
      >
        Dành cho ai
      </h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-3">
        {AUDIENCE.map((item) => (
          <li key={item.title}>
            <Card className="flex h-full flex-col gap-2 p-5">
              <item.icon className="size-5 text-primary" />
              <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
              <p className="text-sm text-muted-foreground">{item.body}</p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FinalCall({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="landing-call" className="py-10 sm:py-14">
      <Card>
        <CardContent className="flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2
              id="landing-call"
              className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
            >
              Sẵn sàng cho hoạt động tiếp theo?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Danh sách sự kiện đang mở đăng ký, vé QR và điểm rèn luyện nằm trong cùng một chỗ.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {signedIn ? null : (
              <Button asChild>
                <Link to="/register">Đăng ký</Link>
              </Button>
            )}
            <Button asChild variant={signedIn ? "default" : "secondary"}>
              <Link to="/events">Xem sự kiện</Link>
            </Button>
          </div>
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
