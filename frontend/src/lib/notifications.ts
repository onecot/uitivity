import { formatDateTime } from "./format.ts";
import type { EventChange } from "../types/api.ts";

/**
 * Vietnamese sentences for the notification panel, kept pure so a plain Node
 * script can check them without a browser.
 */

export function reminderLeadLabel(startsInMs: number): string {
  const minutes = Math.max(0, Math.round(startsInMs / 60_000));
  if (minutes < 60) {
    return `Bắt đầu sau ${Math.max(1, minutes)} phút`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `Bắt đầu sau ${hours} giờ`;
  }
  return `Bắt đầu sau ${Math.round(hours / 24)} ngày`;
}

/** One line for the banner on the event page and the change notification. */
export function changeSummary(change: EventChange): string {
  if (change.type === "CANCELLED") {
    return "Ban tổ chức đã huỷ sự kiện này.";
  }

  const from = change.oldStart ? formatDateTime(change.oldStart) : null;
  const to = change.newStart ? formatDateTime(change.newStart) : null;
  const moved =
    from && to
      ? `Sự kiện đã được dời từ ${from} sang ${to}.`
      : "Sự kiện đã được dời lịch.";
  const place =
    change.newLocation && change.oldLocation !== change.newLocation
      ? ` Địa điểm mới: ${change.newLocation}.`
      : "";
  return moved + place;
}

/** Screen readers hear a sentence, not a bare number. */
export function unreadLabel(count: number): string {
  if (count <= 0) {
    return "Không có thông báo mới";
  }
  return `${count} thông báo mới`;
}
