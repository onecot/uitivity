import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { AwardIcon } from "@/components/icons.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { school, semesterLabel } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDayMonth, formatTime } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type { TrainingPoints, TrainingPointsResponse } from "@/types/api.ts";

type PointsState =
  | { status: "loading" }
  | { status: "ready"; data: TrainingPoints }
  | { status: "error"; message: string };

/**
 * The school rates training points per semester on a 100-point scale.
 * shortcut: 100 is a fixed reference until the school exposes its milestone;
 * move it to config if that rule changes.
 */
const SEMESTER_MILESTONE = 100;

/** `2026-1` → `HK1 2026–2027`, short enough for a pill. */
function semesterPill(semester: string): string {
  const [yearText, term] = semester.split("-");
  const year = Number(yearText);
  if (!Number.isInteger(year) || (term !== "1" && term !== "2")) {
    return semester;
  }
  return `HK${term} ${year}–${year + 1}`;
}

export default function PointsPage() {
  useDocumentTitle("Điểm rèn luyện");
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [state, setState] = useState<PointsState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const query = selected ? `?semester=${encodeURIComponent(selected)}` : "";

    setState({ status: "loading" });

    api<TrainingPointsResponse>(`/me/training-points${query}`, { signal: controller.signal })
      .then((response) => setState({ status: "ready", data: response.data }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      });

    return () => controller.abort();
  }, [selected, reloadToken]);

  const data = state.status === "ready" ? state.data : null;
  const options =
    data && data.semesters.length > 0
      ? data.semesters
      : data
        ? [{ semester: data.semester, total: 0 }]
        : [];

  const progress = data
    ? Math.min(100, Math.round((data.totalPoints / SEMESTER_MILESTONE) * 100))
    : 0;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Sinh viên"
        title={school.labels.trainingPoints}
        description="Điểm được cộng sau khi bạn điểm danh tại sự kiện."
      />

      {state.status === "loading" ? (
        <div className="space-y-4" aria-hidden="true">
          <Skeleton className="h-36 rounded-card" />
          <Skeleton className="h-11 w-full max-w-md rounded-chip" />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-14 rounded-control" />
          ))}
        </div>
      ) : null}

      {state.status === "error" ? (
        <ErrorState
          message={state.message}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {data ? (
        <>
          <section
            aria-labelledby="points-summary"
            className="rounded-card border border-border bg-card p-5 sm:p-6"
          >
            <h2 id="points-summary" className="sr-only">
              Tổng điểm {semesterLabel(data.semester)}
            </h2>

            <div className="grid gap-6 sm:grid-cols-[1fr_1fr] sm:items-end sm:gap-8">
              <div>
                <p className="flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.18em] text-primary">
                  <AwardIcon className="size-4" />
                  {semesterLabel(data.semester)}
                </p>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tabular-nums tracking-tight text-foreground sm:text-6xl">
                    {data.totalPoints}
                  </span>
                  <span className="text-meta text-muted-foreground">điểm</span>
                </p>
                <p className="mt-1 text-meta text-muted-foreground">
                  {data.logs.length > 0
                    ? `${data.logs.length} sự kiện đã cộng điểm trong học kỳ này`
                    : "Chưa có sự kiện nào cộng điểm trong học kỳ này"}
                </p>
              </div>

              <div className="sm:border-l sm:border-border sm:pl-8">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-meta font-medium text-foreground">
                    Mốc tham chiếu {SEMESTER_MILESTONE} điểm
                  </p>
                  <p className="text-meta tabular-nums text-muted-foreground">{progress}%</p>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={SEMESTER_MILESTONE}
                  aria-valuenow={Math.min(data.totalPoints, SEMESTER_MILESTONE)}
                  aria-label={`Điểm rèn luyện ${semesterLabel(data.semester)} trên mốc tham chiếu ${SEMESTER_MILESTONE}`}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-2 text-meta text-muted-foreground">
                  {data.totalPoints >= SEMESTER_MILESTONE
                    ? "Bạn đã vượt mốc tham chiếu."
                    : `Còn ${SEMESTER_MILESTONE - data.totalPoints} điểm để chạm mốc.`}
                </p>
              </div>
            </div>
          </section>

          <div
            role="group"
            aria-label="Chọn học kỳ"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
          >
            {options.map((option) => {
              const active = option.semester === data.semester;
              return (
                <button
                  key={option.semester}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(option.semester)}
                  className={cn(
                    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-chip border px-3 text-meta font-medium transition-colors",
                    active
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {semesterPill(option.semester)}
                  <span className="tabular-nums">{option.total}</span>
                </button>
              );
            })}
          </div>

          <section aria-labelledby="points-ledger" className="space-y-3">
            <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
              <h2
                id="points-ledger"
                className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground"
              >
                Sổ điểm
              </h2>
              <span className="text-meta tabular-nums text-muted-foreground">
                {data.logs.length}
              </span>
            </div>

            {data.logs.length === 0 ? (
              <EmptyState
                icon={<AwardIcon className="size-5" />}
                title="Chưa có điểm trong học kỳ này"
                description="Điểm chỉ được cộng sau khi bạn điểm danh thành công tại cửa sự kiện. Đăng ký một sự kiện, mang vé QR đến cửa và quét mã để nhận điểm."
                action={
                  <StarBorder
                    as={Link}
                    to="/events"
                    color="#155eef"
                    trailColor="#7c3aed"
                    backgroundColor="#155eef"
                    textColor="#ffffff"
                    borderColor="rgba(255,255,255,0.28)"
                    radius={8}
                    thickness={1}
                    duration={7}
                    hover="brighten"
                    className="min-h-11 px-4 text-sm"
                  >
                    Xem sự kiện đang mở
                  </StarBorder>
                }
              />
            ) : (
              <ol className="divide-y divide-border border-b border-border">
                {data.logs.map((log) => (
                  <li
                    key={log.id}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-3.5 sm:gap-5"
                  >
                    <span className="flex w-12 shrink-0 flex-col items-center">
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {formatDayMonth(log.event.startTime)}
                      </span>
                      <span className="text-caption tabular-nums text-muted-foreground">
                        {formatTime(log.event.startTime)}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <Link
                        to={`/events/${log.event.id}`}
                        className="block truncate text-body font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                      >
                        {log.event.name}
                      </Link>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-body font-semibold tabular-nums text-success">
                        +{log.points}
                      </span>
                      <span className="block text-caption text-muted-foreground">điểm</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
