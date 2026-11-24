import { useEffect, useState } from "react";
import { api } from "@/lib/api.ts";
import type {
  ApiEvent,
  ClubListResponse,
  ClubSummary,
  ListEventsResponse,
  TopicTag,
  TopicTagsResponse,
  UnitListResponse,
} from "@/types/api.ts";

export type Faculty = { id: number; name: string; logoUrl: string | null };

export type LabData = {
  events: ApiEvent[];
  topics: TopicTag[];
  faculties: Faculty[];
  clubs: ClubSummary[];
  eventTotal: number;
  clubTotal: number;
  loading: boolean;
  failed: boolean;
};

/**
 * One fetch for the three landing prototypes. Real data only: no hard-coded
 * events, so whichever direction wins can be rebuilt on the same source.
 */
export function useLabData(): LabData {
  const [data, setData] = useState<LabData>({
    events: [],
    topics: [],
    faculties: [],
    clubs: [],
    eventTotal: 0,
    clubTotal: 0,
    loading: true,
    failed: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.all([
      api<ListEventsResponse>("/events?timeframe=upcoming&limit=8", { signal }),
      api<TopicTagsResponse>("/tags", { signal }),
      api<UnitListResponse>("/departments", { signal }),
      api<ClubListResponse>("/clubs?limit=8", { signal }),
    ])
      .then(([events, topics, departments, clubs]) => {
        setData({
          events: [...events.data].sort(
            (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
          ),
          topics: topics.data,
          faculties: departments.data
            .filter((unit) => unit.name.startsWith("Khoa "))
            .map((unit) => ({ id: unit.id, name: unit.name, logoUrl: unit.logoUrl ?? null })),
          clubs: clubs.data,
          eventTotal: events.meta.total,
          clubTotal: clubs.meta.total,
          loading: false,
          failed: false,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setData((current) => ({ ...current, loading: false, failed: true }));
      });

    return () => controller.abort();
  }, []);

  return data;
}

/** "05/12" for the editorial date blocks. */
export function dayMonth(iso: string): string {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  }).formatToParts(new Date(iso));
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  return `${day}/${month}`;
}

export function monthLabel(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}
