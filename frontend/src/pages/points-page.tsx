import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { AwardIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { school, semesterLabel } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDate } from "@/lib/format.ts";
import type { TrainingPoints, TrainingPointsResponse } from "@/types/api.ts";

type PointsState =
  | { status: "loading" }
  | { status: "ready"; data: TrainingPoints }
  | { status: "error"; message: string };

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {school.labels.trainingPoints}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Điểm được cộng sau khi bạn điểm danh tại sự kiện.
        </p>
      </div>

      {state.status === "loading" ? (
        <div className="space-y-4" aria-hidden="true">
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="h-16 rounded-card" />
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <Card className="flex-1">
              <CardContent className="flex items-center justify-between gap-4 p-5">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Tổng điểm {semesterLabel(data.semester)}
                  </p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight text-foreground">
                    {data.totalPoints}
                    <span className="ml-1.5 text-base font-normal text-muted-foreground">điểm</span>
                  </p>
                </div>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <AwardIcon className="size-5" />
                </span>
              </CardContent>
            </Card>

            <div className="sm:w-80">
              <label
                htmlFor="semester-select"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Học kỳ
              </label>
              <Select
                value={data.semester}
                onValueChange={(value) => setSelected(value)}
              >
                <SelectTrigger id="semester-select" aria-label="Chọn học kỳ">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => (
                    <SelectItem key={option.semester} value={option.semester}>
                      {semesterLabel(option.semester)} · {option.total} điểm
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Sự kiện đã cộng điểm</h2>

            {data.logs.length === 0 ? (
              <EmptyState
                icon={<AwardIcon className="size-5" />}
                title="Chưa có điểm trong học kỳ này"
                description="Tham gia sự kiện và điểm danh để nhận điểm rèn luyện."
                action={
                  <Button asChild variant="secondary">
                    <Link to="/">Xem sự kiện đang mở</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="space-y-2">
                {data.logs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-card border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {log.event.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDate(log.event.startTime)} · {semesterLabel(log.semester)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-success">
                      +{log.points}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
