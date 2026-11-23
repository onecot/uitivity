import { useEffect, useState } from "react";
import { EmptyState } from "@/components/common/empty-state.tsx";
import { ErrorState } from "@/components/common/error-state.tsx";
import { PageHeader } from "@/components/common/page-header.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { TagIcon, UsersIcon } from "@/components/icons.tsx";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { api } from "@/lib/api.ts";
import { messageForError } from "@/lib/error-messages.ts";
import type {
  ClubListResponse,
  FollowedUnit,
  Follows,
  FollowsResponse,
  TopicTag,
  TopicTagsResponse,
  UnitListResponse,
} from "@/types/api.ts";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; tags: TopicTag[]; clubs: FollowedUnit[]; departments: FollowedUnit[] }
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
          clubs: clubs.data.map((club) => ({ id: club.id, name: club.name, logoUrl: club.logoUrl })),
          departments: departments.data,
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
        title="Chủ đề quan tâm"
        description="Theo dõi chủ đề, câu lạc bộ hoặc khoa để nhận thông báo khi có sự kiện mới. Thông báo hiện trong chuông ở góc phải header."
      />

      {state.status === "loading" ? (
        <div className="space-y-2" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-card" />
          ))}
        </div>
      ) : null}

      {state.status === "error" ? (
        <ErrorState message={state.message} onRetry={() => setReloadToken((token) => token + 1)} />
      ) : null}

      {state.status === "ready" ? (
        <>
          <section aria-labelledby="topics-tags" className="space-y-2">
            <h2 id="topics-tags" className="text-sm font-semibold text-foreground">
              Chủ đề
            </h2>
            {state.tags.length === 0 ? (
              <EmptyState
                icon={<TagIcon className="size-5" />}
                title="Chưa có chủ đề nào"
                description="Quản trị viên chưa tạo chủ đề. Hãy quay lại sau."
              />
            ) : (
              <ul className="divide-y divide-border rounded-card border border-border bg-card">
                {state.tags.map((tag) => (
                  <li key={tag.id} className="flex items-center justify-between gap-3 p-3 sm:px-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{tag.name}</p>
                      <p className="text-meta text-muted-foreground">{tag.eventCount} sự kiện</p>
                    </div>
                    <FollowButton
                      following={followedTagIds.has(tag.id)}
                      busy={busyKey === `tag-${tag.id}`}
                      onClick={() => void toggle("tag", tag.id, followedTagIds.has(tag.id))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="topics-clubs" className="space-y-2">
            <h2 id="topics-clubs" className="text-sm font-semibold text-foreground">
              Câu lạc bộ
            </h2>
            <UnitList
              units={state.clubs}
              followedIds={followedClubIds}
              busyKey={busyKey}
              kind="club"
              onToggle={toggle}
              emptyLabel="Chưa có câu lạc bộ nào đang hoạt động."
            />
          </section>

          <section aria-labelledby="topics-departments" className="space-y-2">
            <h2 id="topics-departments" className="text-sm font-semibold text-foreground">
              Khoa &amp; đơn vị
            </h2>
            <UnitList
              units={state.departments}
              followedIds={followedDepartmentIds}
              busyKey={busyKey}
              kind="department"
              onToggle={toggle}
              emptyLabel="Chưa có khoa nào."
            />
          </section>
        </>
      ) : null}
    </div>
  );
}

function FollowButton({
  following,
  busy,
  onClick,
}: {
  following: boolean;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant={following ? "ghost" : "secondary"}
      size="sm"
      onClick={onClick}
      disabled={busy}
      aria-pressed={following}
    >
      {following ? "Đang theo dõi" : "Theo dõi"}
    </Button>
  );
}

function UnitList({
  units,
  followedIds,
  busyKey,
  kind,
  onToggle,
  emptyLabel,
}: {
  units: FollowedUnit[];
  followedIds: Set<number>;
  busyKey: string | null;
  kind: "club" | "department";
  onToggle: (kind: "club" | "department", id: number, following: boolean) => Promise<void>;
  emptyLabel: string;
}) {
  if (units.length === 0) {
    return (
      <EmptyState
        icon={<UsersIcon className="size-5" />}
        title="Danh sách trống"
        description={emptyLabel}
      />
    );
  }

  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-card">
      {units.map((unit) => (
        <li key={unit.id} className="flex items-center justify-between gap-3 p-3 sm:px-4">
          <span className="flex min-w-0 items-center gap-2">
            {unit.logoUrl ? (
              <img
                src={unit.logoUrl}
                alt=""
                loading="lazy"
                className="size-8 shrink-0 rounded-control object-contain"
              />
            ) : null}
            <span className="min-w-0 truncate text-sm font-medium text-foreground">
              {unit.name}
            </span>
          </span>
          <FollowButton
            following={followedIds.has(unit.id)}
            busy={busyKey === `${kind}-${unit.id}`}
            onClick={() => void onToggle(kind, unit.id, followedIds.has(unit.id))}
          />
        </li>
      ))}
    </ul>
  );
}
