import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { TextField } from "@/components/common/text-field.tsx";
import { CoverUpload } from "@/components/events/cover-upload.tsx";
import { Check } from "@/components/ui/check.tsx";
import { EventStatusBadge } from "@/components/events/event-status-badge.tsx";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { AlertIcon, ArrowLeftIcon, CalendarIcon, XIcon } from "@/components/icons.tsx";
import { PrimaryCta } from "@/components/ui/primary-cta.tsx";
import { RadioChips } from "@/components/ui/radio-chips.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { ApiError, api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { formatDateTime, fromVietnamInput, toVietnamInputValue } from "@/lib/format.ts";
import { cn } from "@/lib/utils.ts";
import type {
  ApiEvent,
  EventVisibility,
  MyOrganizer,
  MyOrganizersResponse,
  TopicTag,
  TopicTagsResponse,
} from "@/types/api.ts";

type FormState = {
  organizer: string;
  visibility: EventVisibility;
  name: string;
  description: string;
  speakers: string[];
  coverUrl: string;
  location: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  registrationDeadline: string;
  capacity: string;
  trainingPoints: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string }
  | { status: "not-draft" };

const FIELD_MESSAGES: Record<string, string> = {
  "Name is required": "Nhập tên sự kiện.",
  "Location is required": "Nhập địa điểm.",
  "End time must be after start time": "Thời gian kết thúc phải sau thời gian bắt đầu.",
  "Registration deadline cannot be after the start time":
    "Hạn đăng ký không được sau thời gian bắt đầu.",
  "Capacity must be positive": "Sức chứa phải lớn hơn 0.",
  "Training points cannot be negative": "Điểm rèn luyện không được âm.",
  "Cover URL must be valid": "Ảnh bìa phải là URL hợp lệ.",
};

function translateFieldMessage(message: string | undefined): string {
  return (message && FIELD_MESSAGES[message]) || message || "Giá trị chưa hợp lệ.";
}

function defaultSchedule(): Pick<FormState, "startTime" | "endTime" | "registrationDeadline"> {
  const now = Date.now();
  const startDate = new Date(now + 15 * 60 * 1000);
  const endDate = new Date(startDate.getTime() + 2 * 60 * 60 * 1000);
  const deadlineDate = new Date(now + 10 * 60 * 1000);

  return {
    startTime: toVietnamInputValue(startDate.toISOString()),
    endTime: toVietnamInputValue(endDate.toISOString()),
    registrationDeadline: toVietnamInputValue(deadlineDate.toISOString()),
  };
}

function emptyForm(): FormState {
  return {
    organizer: "",
    visibility: "PUBLIC",
    name: "",
    description: "",
    speakers: [""],
    coverUrl: "",
    location: "",
    ...defaultSchedule(),
    allDay: false,
    capacity: "50",
    trainingPoints: "0",
  };
}

function formFromEvent(event: ApiEvent): FormState {
  const startInput = toVietnamInputValue(event.startTime);
  const endInput = event.endTime ? toVietnamInputValue(event.endTime) : "";
  const allDay = startInput.endsWith("T00:00") && endInput.endsWith("T23:59");

  return {
    organizer: `${event.organizer.type}:${event.organizer.id}`,
    visibility: event.visibility ?? "PUBLIC",
    name: event.name,
    description: event.description ?? "",
    speakers: event.speaker
      ? event.speaker
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [""],
    coverUrl: event.coverUrl ?? "",
    location: event.location,
    startTime: allDay ? startInput.slice(0, 10) : startInput,
    endTime: allDay ? endInput.slice(0, 10) : endInput,
    allDay,
    registrationDeadline: toVietnamInputValue(event.registrationDeadline),
    capacity: event.capacity === null ? "" : String(event.capacity),
    trainingPoints: String(event.trainingPoints),
  };
}

/** A datetime-local (or YYYY-MM-DD when all-day) value read back as Vietnamese time, for the summary card. */
function inputLabel(value: string, allDay = false, endOfDay = false): string {
  const normalized =
    allDay && value ? `${value.slice(0, 10)}T${endOfDay ? "23:59" : "00:00"}` : value;
  const iso = fromVietnamInput(normalized);
  return iso ? formatDateTime(iso) : "Chưa chọn";
}

function FormSection({
  step,
  title,
  description,
  children,
}: {
  step: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border pt-6 first:border-t-0 first:pt-0">
      <div className="flex items-baseline gap-3">
        <span className="text-caption tabular-nums text-muted-foreground">{step}</span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-meta text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export default function EventFormPage({ mode }: { mode: "create" | "edit" }) {
  useDocumentTitle(mode === "create" ? "Tạo sự kiện" : "Sửa sự kiện");
  const { id } = useParams();
  const eventId = Number(id);
  const navigate = useNavigate();
  const { toast } = useToast();

  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [organizers, setOrganizers] = useState<MyOrganizer[]>([]);
  const [tags, setTags] = useState<TopicTag[]>([]);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    void (async () => {
      try {
        const tagList = await api<TopicTagsResponse>("/tags", { signal: controller.signal });
        setTags(tagList.data);

        if (mode === "create") {
          const response = await api<MyOrganizersResponse>("/me/organizers", {
            signal: controller.signal,
          });
          setOrganizers(response.data);
          const first = response.data[0];
          setForm((current) => ({
            ...current,
            organizer: current.organizer || (first ? `${first.type}:${first.id}` : ""),
          }));
          setState({ status: "ready" });
          return;
        }

        if (!Number.isInteger(eventId) || eventId <= 0) {
          setState({ status: "error", message: "Không tìm thấy sự kiện." });
          return;
        }

        const response = await api<{ data: ApiEvent }>(`/events/${eventId}`, {
          signal: controller.signal,
        });
        setEvent(response.data);

        if (response.data.status === "CANCELLED" || response.data.status === "ENDED") {
          setState({ status: "not-draft" });
          return;
        }

        setForm(formFromEvent(response.data));
        setTagIds(response.data.tags.map((tag) => tag.id));
        setState({ status: "ready" });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: "error", message: "Không tìm thấy sự kiện." });
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      }
    })();

    return () => controller.abort();
  }, [mode, eventId, reloadToken]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function validate(): FieldErrors {
    const next: FieldErrors = {};

    if (mode === "create" && !form.organizer) {
      next.organizer = "Chọn đơn vị tổ chức.";
    }
    if (!form.name.trim()) {
      next.name = "Nhập tên sự kiện.";
    } else if (form.name.trim().length > 191) {
      next.name = "Tên sự kiện quá dài.";
    }
    if (!form.location.trim()) {
      next.location = "Nhập địa điểm.";
    } else if (form.location.trim().length > 191) {
      next.location = "Địa điểm quá dài.";
    }
    if (!form.startTime) {
      next.startTime = "Chọn thời gian bắt đầu.";
    }
    if (!form.registrationDeadline) {
      next.registrationDeadline = "Chọn hạn đăng ký.";
    }

    const start = form.allDay
      ? fromVietnamInput(form.startTime ? `${form.startTime.slice(0, 10)}T00:00` : "")
      : fromVietnamInput(form.startTime);
    const end = form.allDay
      ? fromVietnamInput(
          (form.endTime || form.startTime)
            ? `${(form.endTime || form.startTime).slice(0, 10)}T23:59`
            : "",
        )
      : fromVietnamInput(form.endTime);
    const deadline = fromVietnamInput(form.registrationDeadline);

    if (start && end && new Date(end) <= new Date(start)) {
      next.endTime = "Thời gian kết thúc phải sau thời gian bắt đầu.";
    }
    if (start && deadline && new Date(deadline) > new Date(start)) {
      next.registrationDeadline = "Hạn đăng ký không được sau thời gian bắt đầu.";
    }

    // Empty means "no seat limit"; anything typed must be a positive integer.
    if (form.capacity.trim()) {
      const capacity = Number(form.capacity);
      if (!Number.isInteger(capacity) || capacity <= 0) {
        next.capacity = "Sức chứa phải là số nguyên lớn hơn 0, hoặc để trống.";
      } else if (
        mode === "edit" &&
        event &&
        (event.status === "PUBLISHED" || event.status === "ONGOING") &&
        capacity < event.registeredCount
      ) {
        next.capacity = `Sức chứa không thể nhỏ hơn ${event.registeredCount} sinh viên đã đăng ký.`;
      }
    }

    const points = Number(form.trainingPoints);
    if (!Number.isInteger(points) || points < 0) {
      next.trainingPoints = "Điểm rèn luyện phải là số nguyên không âm.";
    }

    if (form.coverUrl.trim()) {
      try {
        const url = new URL(form.coverUrl.trim());
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          throw new Error("unsupported protocol");
        }
      } catch {
        next.coverUrl = "Ảnh bìa phải là URL hợp lệ (http hoặc https).";
      }
    }

    return next;
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (submitting) {
      return;
    }

    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError(null);

  const speakerText = form.speakers
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");

    const startTimeValue = form.allDay
      ? fromVietnamInput(`${form.startTime.slice(0, 10)}T00:00`)
      : fromVietnamInput(form.startTime);
    const endTimeValue = form.allDay
      ? fromVietnamInput(`${(form.endTime || form.startTime).slice(0, 10)}T23:59`)
      : fromVietnamInput(form.endTime);

    const isClubOrganizer =
      mode === "create"
        ? form.organizer.startsWith("CLUB:")
        : event?.organizer.type === "CLUB";

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      coverUrl: form.coverUrl.trim() ? form.coverUrl.trim() : null,
      speaker: speakerText ? speakerText : null,
      location: form.location.trim(),
      startTime: startTimeValue,
      endTime: endTimeValue,
      registrationDeadline: fromVietnamInput(form.registrationDeadline),
      capacity: form.capacity.trim() ? Number(form.capacity) : null,
      trainingPoints: Number(form.trainingPoints),
      tagIds,
      ...(isClubOrganizer ? { visibility: form.visibility } : {}),
    };

    try {
      if (mode === "create") {
        const [type, idText] = form.organizer.split(":");
        await api<{ data: ApiEvent }>("/events", {
          method: "POST",
          body: {
            organizer: { type: type as "CLUB" | "DEPARTMENT", id: Number(idText) },
            ...payload,
          },
        });
        toast({ title: "Đã tạo sự kiện nháp", variant: "success" });
      } else {
        await api<{ data: ApiEvent }>(`/events/${eventId}`, {
          method: "PATCH",
          body: payload,
        });
        toast({ title: "Đã lưu thay đổi", variant: "success" });
      }

      navigate("/manage/events");
    } catch (error) {
      setFormError(messageForError(error));

      if (error instanceof ApiError && Array.isArray(error.details)) {
        const fromServer: FieldErrors = {};
        for (const detail of error.details as { path?: string; message?: string }[]) {
          const path = detail.path ?? "";
          const key = path.startsWith("organizer") ? "organizer" : path;
          if (key in emptyForm()) {
            fromServer[key as keyof FormState] = translateFieldMessage(detail.message);
          }
        }
        setErrors((current) => ({ ...current, ...fromServer }));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const backLink = (
    <Link
      to="/manage/events"
      className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" />
      Quản lý sự kiện
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6" aria-hidden="true">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-9 w-2/3" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Skeleton className="h-[32rem] w-full rounded-card" />
          <Skeleton className="h-80 w-full rounded-card" />
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 py-6">
        {backLink}
        <ErrorState message={state.message} onRetry={() => setReloadToken((n) => n + 1)} />
      </div>
    );
  }

  if (state.status === "not-draft" && event) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 py-6">
        {backLink}
        <EmptyState
          icon={<AlertIcon className="size-5" />}
          title="Không thể chỉnh sửa sự kiện này"
          description={`“${event.name}” đã kết thúc hoặc đã bị huỷ nên không thể chỉnh sửa.`}
          action={
            <Button asChild variant="secondary">
              <Link to="/manage/events">Về danh sách quản lý</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (mode === "create" && organizers.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 py-6">
        {backLink}
        <EmptyState
          icon={<CalendarIcon className="size-5" />}
          title="Bạn chưa được gán quản lý đơn vị nào"
          description="Cần là uỷ viên/chủ nhiệm CLB hoặc nhân sự khoa phụ trách trước khi tạo sự kiện."
          action={
            <Button asChild variant="secondary">
              <Link to="/manage/events">Về danh sách quản lý</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const organizerName =
    mode === "create"
      ? (organizers.find((item) => `${item.type}:${item.id}` === form.organizer)?.name ??
        "Chưa chọn")
      : (event?.organizer.name ?? "—");
  const selectedTags = tags.filter((tag) => tagIds.includes(tag.id));
  const isClubOrganizer =
    mode === "create"
      ? form.organizer.startsWith("CLUB:")
      : event?.organizer.type === "CLUB";
  const summary: { label: string; value: string }[] = [
    { label: "Đơn vị", value: organizerName },
    {
      label: "Phạm vi",
      value: isClubOrganizer && form.visibility === "CLUB_MEMBERS" ? "Nội bộ CLB" : "Công khai",
    },
    { label: "Bắt đầu", value: inputLabel(form.startTime, form.allDay, false) },
    { label: "Kết thúc", value: inputLabel(form.endTime || form.startTime, form.allDay, true) },
    { label: "Hạn đăng ký", value: inputLabel(form.registrationDeadline) },
    {
      label: "Sức chứa",
      value: form.capacity.trim() ? `${form.capacity} chỗ` : "Không giới hạn",
    },
    {
      label: school.labels.trainingPoints,
      value: `${form.trainingPoints.trim() || "0"} điểm`,
    },
    {
      label: "Chủ đề",
      value: selectedTags.length ? selectedTags.map((tag) => tag.name).join(", ") : "Chưa chọn",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl pb-16">
      {backLink}

      <div className="mt-2 border-b border-border pb-5">
        <PageHeader
          eyebrow="Ban tổ chức"
          title={mode === "create" ? "Tạo sự kiện" : "Sửa sự kiện"}
          description="Sự kiện mới được lưu ở trạng thái nháp; công bố khi đã sẵn sàng."
        >
          {mode === "edit" && event ? <EventStatusBadge status={event.status} /> : null}
        </PageHeader>
      </div>

      {mode === "edit" &&
      event &&
      (event.status === "PUBLISHED" || event.status === "ONGOING") ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-control border border-warning/30 bg-warning-soft px-3.5 py-3 text-sm text-warning"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <p>
            Sự kiện đang công bố ({event.registeredCount} sinh viên đã đăng ký). Thay đổi thời
            gian hoặc địa điểm sẽ tự động ghi nhận thông báo dời lịch; không thể giảm sức chứa thấp
            hơn {event.registeredCount}.
          </p>
        </div>
      ) : null}

      {formError ? (
        <p
          role="alert"
          className="mt-5 rounded-control bg-destructive-soft px-3 py-2.5 text-sm text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <form
        className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="space-y-6">
          <FormSection
            step="01"
            title="Thông tin sự kiện"
            description="Tên, đơn vị tổ chức và nội dung sinh viên sẽ đọc."
          >
            {mode === "create" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="organizer"
                  className="block text-sm font-medium text-foreground"
                >
                  Đơn vị tổ chức
                </label>
                <Select
                  value={form.organizer}
                  onValueChange={(value) => {
                    update("organizer", value);
                    if (!value.startsWith("CLUB:") && form.visibility === "CLUB_MEMBERS") {
                      update("visibility", "PUBLIC");
                    }
                  }}
                >
                  <SelectTrigger id="organizer" aria-label="Đơn vị tổ chức">
                    <SelectValue placeholder="Chọn CLB hoặc khoa" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizers.map((organizer) => (
                      <SelectItem
                        key={`${organizer.type}:${organizer.id}`}
                        value={`${organizer.type}:${organizer.id}`}
                      >
                        {organizer.name} · {organizer.type === "CLUB" ? "CLB" : "Khoa"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.organizer ? (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.organizer}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Đơn vị tổ chức</p>
                <p className="text-sm text-muted-foreground">
                  {event?.organizer.name} ·{" "}
                  {event?.organizer.type === "CLUB" ? "CLB" : "Khoa"}
                </p>
              </div>
            )}

            {(mode === "create"
              ? form.organizer.startsWith("CLUB:")
              : event?.organizer.type === "CLUB") ? (
              <div className="space-y-2 rounded-control border border-border bg-muted/40 p-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-foreground">Phạm vi hiển thị</p>
                  <p className="text-xs text-muted-foreground">
                    Nội bộ CLB chỉ hiển thị và cho phép thành viên chính thức của câu lạc bộ đăng
                    ký.
                  </p>
                </div>
                <RadioChips
                  ariaLabel="Phạm vi hiển thị sự kiện"
                  value={form.visibility}
                  onChange={(value) => {
                    const next = value as EventVisibility;
                    update("visibility", next);
                    if (mode === "create" && next === "CLUB_MEMBERS") {
                      update("trainingPoints", "0");
                    }
                  }}
                  items={[
                    { value: "PUBLIC", label: "Công khai" },
                    { value: "CLUB_MEMBERS", label: "Nội bộ CLB" },
                  ]}
                />
                {mode === "edit" &&
                event &&
                (event.status === "PUBLISHED" || event.status === "ONGOING") &&
                (event.visibility ?? "PUBLIC") === "CLUB_MEMBERS" &&
                form.visibility === "PUBLIC" ? (
                  <p className="text-xs text-warning">
                    Chú ý: Chuyển sang Công khai sẽ hiển thị sự kiện này cho toàn bộ sinh viên và
                    khách.
                  </p>
                ) : null}
                {mode === "edit" &&
                event &&
                (event.status === "PUBLISHED" || event.status === "ONGOING") &&
                (event.visibility ?? "PUBLIC") === "PUBLIC" &&
                form.visibility === "CLUB_MEMBERS" ? (
                  <p className="text-xs text-warning">
                    Chỉ có thể thu hẹp sang Nội bộ CLB khi chưa có sinh viên ngoài CLB giữ vé hoặc
                    chờ duyệt chỗ.
                  </p>
                ) : null}
              </div>
            ) : null}

            <TextField
              label="Tên sự kiện"
              name="name"
              value={form.name}
              error={errors.name}
              onChange={(input) => update("name", input.target.value)}
              placeholder="Workshop Git & GitHub"
            />

            <div className="space-y-1.5">
              <label htmlFor="description" className="block text-sm font-medium text-foreground">
                Mô tả (không bắt buộc)
              </label>
              <textarea
                id="description"
                name="description"
                rows={5}
                value={form.description}
                onChange={(input) => update("description", input.target.value)}
                className={cn(
                  "w-full rounded-control border border-input bg-card px-3 py-2.5 text-body text-foreground",
                  "placeholder:text-muted-foreground/70",
                  "focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
                )}
                placeholder="Nội dung, lịch trình, yêu cầu tham gia…"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-foreground">
                  Diễn giả (không bắt buộc)
                </label>
                <div className="space-y-2">
                  {form.speakers.map((speakerName, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        aria-label={`Diễn giả ${idx + 1}`}
                        value={speakerName}
                        onChange={(input) => {
                          const next = [...form.speakers];
                          next[idx] = input.target.value;
                          update("speakers", next);
                        }}
                        placeholder={idx === 0 ? "Nguyễn Văn A" : `Diễn giả ${idx + 1}`}
                      />
                      {form.speakers.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Xoá diễn giả ${idx + 1}`}
                          onClick={() =>
                            update(
                              "speakers",
                              form.speakers.filter((_, i) => i !== idx),
                            )
                          }
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <XIcon className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => update("speakers", [...form.speakers, ""])}
                >
                  + Thêm diễn giả
                </Button>
              </div>
              <CoverUpload
                value={form.coverUrl}
                error={errors.coverUrl}
                onChange={(url) => update("coverUrl", url)}
              />
            </div>

            <TextField
              label="Địa điểm"
              name="location"
              value={form.location}
              error={errors.location}
              onChange={(input) => update("location", input.target.value)}
              placeholder="Phòng B116"
            />
          </FormSection>

          <FormSection
            step="02"
            title="Thời gian"
            description="Giờ Việt Nam (GMT+7)."
          >
            <div className="flex items-center justify-between gap-3 rounded-control border border-border bg-muted/40 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium text-foreground">Sự kiện cả ngày</p>
                <p className="text-meta text-muted-foreground">
                  Tự đặt 00:00 – 23:59, hỗ trợ 1 ngày hoặc nhiều ngày liên tiếp.
                </p>
              </div>
              <Switch
                ariaLabel="Sự kiện cả ngày"
                checked={form.allDay}
                onChange={(checked) => {
                  setForm((current) => {
                    if (checked) {
                      const startDay = current.startTime.slice(0, 10);
                      const endDay = (current.endTime || current.startTime).slice(0, 10);
                      return {
                        ...current,
                        allDay: true,
                        startTime: startDay,
                        endTime: endDay,
                      };
                    }
                    const startDay = current.startTime.slice(0, 10);
                    const endDay = (current.endTime || current.startTime).slice(0, 10);
                    return {
                      ...current,
                      allDay: false,
                      startTime: startDay ? `${startDay}T08:00` : "",
                      endTime: endDay ? `${endDay}T17:00` : "",
                    };
                  });
                }}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label={form.allDay ? "Từ ngày" : "Bắt đầu"}
                name="startTime"
                type={form.allDay ? "date" : "datetime-local"}
                value={form.startTime}
                error={errors.startTime}
                onChange={(input) => update("startTime", input.target.value)}
              />
              <TextField
                label={form.allDay ? "Đến ngày" : "Kết thúc"}
                name="endTime"
                type={form.allDay ? "date" : "datetime-local"}
                hint={form.allDay ? "Chọn cùng ngày hoặc ngày sau." : "Để trống nếu chưa biết giờ kết thúc."}
                value={form.endTime}
                error={errors.endTime}
                onChange={(input) => update("endTime", input.target.value)}
              />
              <TextField
                label="Hạn đăng ký"
                name="registrationDeadline"
                type="datetime-local"
                value={form.registrationDeadline}
                error={errors.registrationDeadline}
                onChange={(input) => update("registrationDeadline", input.target.value)}
              />
            </div>
          </FormSection>

          <FormSection
            step="03"
            title="Chỗ ngồi & điểm"
            description="Sức chứa quyết định ai vào danh sách chờ; điểm cộng sau khi điểm danh."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Sức chứa"
                name="capacity"
                type="number"
                min={1}
                inputMode="numeric"
                hint="Để trống nếu không giới hạn số chỗ."
                value={form.capacity}
                error={errors.capacity}
                onChange={(input) => update("capacity", input.target.value)}
              />
              <TextField
                label={school.labels.trainingPoints}
                name="trainingPoints"
                type="number"
                min={0}
                inputMode="numeric"
                value={form.trainingPoints}
                error={errors.trainingPoints}
                onChange={(input) => update("trainingPoints", input.target.value)}
              />
            </div>
          </FormSection>

          <FormSection
            step="04"
            title="Chủ đề"
            description="Sinh viên theo dõi chủ đề sẽ nhận thông báo khi sự kiện được công bố."
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">
                Chủ đề (tối đa 3) · đã chọn {tagIds.length}/3
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {tags.map((tag) => {
                  const checked = tagIds.includes(tag.id);
                  const blocked = !checked && tagIds.length >= 3;
                  return (
                    <Check
                      key={tag.id}
                      ariaLabel={tag.name}
                      label={tag.name}
                      checked={checked}
                      disabled={blocked}
                      onChange={(next) =>
                        setTagIds((current) =>
                          next ? [...current, tag.id] : current.filter((id) => id !== tag.id),
                        )
                      }
                    />
                  );
                })}
              </div>
            </fieldset>
          </FormSection>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="border-t border-border pt-5">
            <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
              Tóm tắt
            </p>
            <h2 className="mt-1.5 text-lg font-semibold leading-snug tracking-tight text-foreground">
              {form.name.trim() || "Sự kiện chưa đặt tên"}
            </h2>

            <dl className="mt-4 divide-y divide-border border-y border-border text-meta">
              {summary.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 py-2">
                  <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                  <dd className="max-w-[62%] text-right font-medium text-foreground">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="mt-3 text-meta text-muted-foreground">
              {mode === "create"
                ? "Sự kiện được lưu ở trạng thái nháp. Công bố khi đã sẵn sàng."
                : "Chỉ sự kiện nháp mới sửa được; bản đã công bố giữ nguyên vé và đăng ký."}
            </p>

            <PrimaryCta
              type="submit"
              disabled={submitting}
              className="mt-4 min-h-11 w-full px-4 text-sm"
            >
              {submitting
                ? "Đang lưu…"
                : mode === "create"
                  ? "Tạo sự kiện nháp"
                  : "Lưu thay đổi"}
            </PrimaryCta>

            <Button asChild variant="secondary" className="mt-2 w-full">
              <Link to="/manage/events">Huỷ</Link>
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
}
