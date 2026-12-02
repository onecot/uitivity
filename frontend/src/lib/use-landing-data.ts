import { useEffect, useState } from "react";
import { api } from "@/lib/api.ts";
import type {
  ApiEvent,
  ClubListResponse,
  ListEventsResponse,
  TopicTag,
  TopicTagsResponse,
  UnitListResponse,
} from "@/types/api.ts";

export type Faculty = { id: number; name: string; logoUrl: string | null };

export type LandingData = {
  events: ApiEvent[];
  topics: TopicTag[];
  faculties: Faculty[];
  eventTotal: number;
  clubTotal: number;
  loading: boolean;
  failed: boolean;
};

/**
 * The landing page reads four public endpoints, sorted soonest first. Real data
 * only: no hard-coded events.
 */
export function useLandingData(): LandingData {
  const [data, setData] = useState<LandingData>({
    events: [],
    topics: [],
    faculties: [],
    eventTotal: 0,
    clubTotal: 0,
    loading: true,
    failed: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.allSettled([
      api<ListEventsResponse>("/events?timeframe=upcoming&limit=5&sort=asc", { signal }),
      api<TopicTagsResponse>("/tags", { signal }),
      api<UnitListResponse>("/departments", { signal }),
      api<ClubListResponse>("/clubs?limit=1", { signal }),
    ]).then(([eventsRes, topicsRes, departmentsRes, clubsRes]) => {
      if (signal.aborted) {
        return;
      }

      const eventsOk = eventsRes.status === "fulfilled";
      const events = eventsOk ? eventsRes.value : null;
      const topics = topicsRes.status === "fulfilled" ? topicsRes.value.data : [];
      const departments =
        departmentsRes.status === "fulfilled" ? departmentsRes.value.data : [];
      const clubsTotal = clubsRes.status === "fulfilled" ? clubsRes.value.meta.total : 0;

      setData({
        events: events
          ? [...events.data].sort(
              (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
            )
          : [],
        topics,
        faculties: departments
          .filter((unit) => unit.name.startsWith("Khoa "))
          .map((unit) => ({ id: unit.id, name: unit.name, logoUrl: unit.logoUrl ?? null })),
        eventTotal: events ? events.meta.total : 0,
        clubTotal: clubsTotal,
        loading: false,
        failed: !eventsOk,
      });
    });

    return () => controller.abort();
  }, []);

  return data;
}

/** "03/12" for the editorial date blocks. */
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

