import { AlertIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
  className?: string;
};

/** Friendly Vietnamese error block; the message is already user-facing copy. */
export function ErrorState({ message, onRetry, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-border bg-card px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-destructive-soft text-destructive">
        <AlertIcon className="size-5" />
      </span>
      <p className="mt-4 max-w-sm text-sm text-foreground">{message}</p>
      {onRetry ? (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Thử lại
        </Button>
      ) : null}
    </div>
  );
}
