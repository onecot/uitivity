import { cn } from "@/lib/utils.ts";
import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  /** Small uppercase line above the title, used to name the section. */
  eyebrow?: string;
  description?: string;
  /** Extra block under the description, such as a status badge. */
  children?: ReactNode;
  className?: string;
};

/**
 * Screen title block. Every page starts with it so the heading size, colour
 * and spacing are changed in one place.
 */
export function PageHeader({ title, eyebrow, description, children, className }: PageHeaderProps) {
  return (
    <div className={cn("min-w-0", className)}>
      {eyebrow ? (
        <p className="mb-1 text-caption font-semibold uppercase tracking-[0.18em] text-primary">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {title}
      </h1>
      {description ? (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      ) : null}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}
