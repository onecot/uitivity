import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ErrorState } from "@/components/common/error-state.tsx";
import { Logo } from "@/components/common/logo.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { BellIcon, CheckIcon, TagIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { coverTint } from "@/lib/cover-tint.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import { cn } from "@/lib/utils.ts";
import type {
  ClubListResponse,
  Follows,
  FollowsResponse,
  TopicTag,
  TopicTagsResponse,
  UnitListResponse,
} from "@/types/api.ts";

/** One followable row: tags, clubs and departments share the same shape. */
type UnitRow = { id: number; name: string; logoUrl: string | null; meta: string };

type LoadState =
  | { status: "loading" }
  | { status: "ready"; tags: TopicTag[]; clubs: UnitRow[]; departments: UnitRow[] }
  | { status: "error"; message: string };

/**
 * Every follow lives here. The event list only filters by topic, so a chip can
 * never be mistaken for a follow button.
 */
export default function TopicsPage() {
  useDocumentTitle("Chủ đề quan tâm");
  const { toast } = useToast();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [follows, setFollows] = useState<Follows>({ tags: [], clubs: [], departments: [] });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    void (async () => {
      try {
        const [tags, clubs, departments, mine] = await Promise.all([
          api<TopicTagsResponse>("/tags", { signal: controller.signal }),
          api<ClubListResponse>("/clubs?limit=100", { signal: controller.signal }),
          api<UnitListResponse>("/departments", { signal: controller.signal }),
          api<FollowsResponse>("/me/follows", { signal: controller.signal }),
        ]);

        setFollows(mine.data);
        setState({
          status: "ready",
          tags: tags.data,
          clubs: clubs.data.map((club) => ({
            id: club.id,
            name: club.name,
            logoUrl: club.logoUrl,
            meta: `${club.memberCount} thành viên`,
          })),
          departments: departments.data.map((department) => ({
            id: department.id,
            name: department.name,
            logoUrl: department.logoUrl ?? null,
            meta: "Khoa",
          })),
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setState({ status: "error", message: messageForError(error) });
      }
    })();

    return () => controller.abort();
  }, [reloadToken]);

  async function toggle(kind: "tag" | "club" | "department", id: number, following: boolean) {
    const key = `${kind}-${id}`;
    if (busyKey) {
      return;
    }
    setBusyKey(key);

    try {
      const path =
        kind === "tag" ? `/me/tags/${id}` : `/me/units/${kind === "club" ? "club" : "department"}/${id}`;
      await api<void>(path, { method: following ? "DELETE" : "PUT" });

      setFollows((current) => {
        if (kind === "tag") {
          return {
            ...current,
            tags: following
              ? current.tags.filter((tag) => tag.id !== id)
              : [...current.tags, { id, name: "", slug: "" }],
          };
        }
        const listKey = kind === "club" ? "clubs" : "departments";
        return {
          ...current,
          [listKey]: following
            ? current[listKey].filter((unit) => unit.id !== id)
            : [...current[listKey], { id, name: "" }],
        };
      });

      toast({
        title: following ? "Đã bỏ theo dõi" : "Đã theo dõi",
        description: following ? "Bạn sẽ không nhận thông báo cho mục này nữa." : undefined,
        variant: "success",
      });
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setBusyKey(null);
    }
  }

  const followedTagIds = new Set(follows.tags.map((tag) => tag.id));
  const followedClubIds = new Set(follows.clubs.map((club) => club.id));
  const followedDepartmentIds = new Set(follows.departments.map((department) => department.id));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cộng đồng"
        title="Chủ đề quan tâm"
        description="Theo dõi chủ đề, câu lạc bộ hoặc khoa để không bỏ lỡ sự kiện phù hợp."
      />

      <div className="flex items-start gap-2.5 rounded-card border border-border bg-card px-4 py-3 text-meta text-muted-foreground">
        <BellIcon className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          Thông báo về mục bạn theo dõi hiện trong chuông ở góc phải header. Chọn nhắc trước bao lâu
          tại{" "}
          <Link
            to="/settings/notifications"
            className="font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            cài đặt nhắc lịch
          </Link>
          .
        </p>
      </div>

      {state.status === "loading" ? (
        <div className="space-y-5" aria-hidden="true">
          {[0, 1, 2].map((panel) => (
            <div key={panel} className="overflow-hidden rounded-card border border-border bg-card">
              <div className="space-y-2 border-b border-border px-4 py-3">
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-5 w-32" />
              </div>
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReloadToken((token) => token + 1)} />
      ) : null}

      {state.status === "ready" ? (
        <div className="space-y-5">
          <Panel
            id="topics-tags"
            index="01"
            title="Chủ đề"
            total={state.tags.length}
            following={followedTagIds.size}
          >
            {state.tags.length === 0 ? (
              <PanelEmpty text="Quản trị viên chưa tạo chủ đề. Hãy quay lại sau." />
            ) : (
              <ul className="divide-y divide-border">
                {state.tags.map((tag) => (
                  <FollowRow
                    key={tag.id}
                    name={tag.name}
                    meta={`${tag.eventCount} sự kiện`}
                    mark={
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-muted text-muted-foreground">
                        <TagIcon className="size-4" />
                      </span>
                    }
                    following={followedTagIds.has(tag.id)}
                    busy={busyKey === `tag-${tag.id}`}
                    onToggle={() => void toggle("tag", tag.id, followedTagIds.has(tag.id))}
                  />
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            id="topics-clubs"
            index="02"
            title="Câu lạc bộ"
            total={state.clubs.length}
            following={followedClubIds.size}
          >
            {state.clubs.length === 0 ? (
              <PanelEmpty text="Chưa có câu lạc bộ nào đang hoạt động." />
            ) : (
              <ul className="divide-y divide-border">
                {state.clubs.map((club) => (
                  <FollowRow
                    key={club.id}
                    name={club.name}
                    meta={club.meta}
                    mark={<UnitMark name={club.name} logoUrl={club.logoUrl} />}
                    following={followedClubIds.has(club.id)}
                    busy={busyKey === `club-${club.id}`}
                    onToggle={() => void toggle("club", club.id, followedClubIds.has(club.id))}
                  />
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            id="topics-departments"
            index="03"
            title="Khoa & đơn vị"
            total={state.departments.length}
            following={followedDepartmentIds.size}
          >
            {state.departments.length === 0 ? (
              <PanelEmpty text="Chưa có khoa nào." />
            ) : (
              <ul className="divide-y divide-border">
                {state.departments.map((department) => (
                  <FollowRow
                    key={department.id}
                    name={department.name}
                    meta={department.meta}
                    mark={
                      <UnitMark name={department.name} logoUrl={department.logoUrl} tile />
                    }
                    following={followedDepartmentIds.has(department.id)}
                    busy={busyKey === `department-${department.id}`}
                    onToggle={() =>
                      void toggle(
                        "department",
                        department.id,
                        followedDepartmentIds.has(department.id),
                      )
                    }
                  />
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

function Panel({
  id,
  index,
  title,
  total,
  following,
  children,
}: {
  id: string;
  index: string;
  title: string;
  total: number;
  following: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="overflow-hidden rounded-card border border-border bg-card"
    >
      <header className="flex items-end justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="text-caption font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {index}
          </p>
          <h2 id={id} className="mt-0.5 text-lg font-semibold tracking-tight text-foreground">
            {title}
          </h2>
        </div>
        <p className="shrink-0 text-meta text-muted-foreground">
          Đang theo dõi{" "}
          <span className="font-medium tabular-nums text-foreground">
            {following}/{total}
          </span>
        </p>
      </header>
      {children}
    </section>
  );
}

function PanelEmpty({ text }: { text: string }) {
  return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{text}</p>;
}

function UnitMark({
  name,
  logoUrl,
  tile = false,
}: {
  name: string;
  logoUrl: string | null;
  tile?: boolean;
}) {
  if (logoUrl) {
    return <Logo src={logoUrl} tile={tile} className="size-9" />;
  }

  const tint = coverTint(name);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-control text-sm font-semibold",
        tint.bg,
        tint.text,
      )}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function FollowRow({
  name,
  meta,
  mark,
  following,
  busy,
  onToggle,
}: {
  name: string;
  meta: string;
  mark: ReactNode;
  following: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      {mark}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        <p className="truncate text-meta text-muted-foreground">{meta}</p>
      </div>
      <Button
        variant={following ? "ghost" : "secondary"}
        size="sm"
        onClick={onToggle}
        disabled={busy}
        aria-pressed={following}
        aria-label={`${following ? "Bỏ theo dõi" : "Theo dõi"} ${name}`}
        className="shrink-0"
      >
        {following ? <CheckIcon className="size-3.5" /> : null}
        {following ? "Đang theo dõi" : "Theo dõi"}
      </Button>
    </li>
  );
}
