import { useEffect, useState } from "react";
import { API_SLOW_EVENT } from "@/lib/api.ts";

/**
 * Shown while a request crosses the slow threshold (a sleeping Render
 * instance). The API wrapper emits the event; pages place this where their
 * skeleton is.
 */
export function SlowServerNotice() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      setActive(Boolean(detail?.active));
    };
    window.addEventListener(API_SLOW_EVENT, handler);
    return () => window.removeEventListener(API_SLOW_EVENT, handler);
  }, []);

  if (!active) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-control border border-border bg-card px-3 py-2.5 text-sm text-muted-foreground"
    >
      <span className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-muted border-t-primary" />
      Đang khởi động máy chủ, vui lòng chờ vài giây…
    </div>
  );
}
