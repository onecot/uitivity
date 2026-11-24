import { useEffect, useRef, useState } from "react";
import { SearchIcon } from "@/components/icons.tsx";
import { cn } from "@/lib/utils.ts";

type SearchToggleProps = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Enter commits the term on pages that query the server. */
  onSubmit?: () => void;
  className?: string;
};

/**
 * One control, no extra box: the round icon grows into a field that keeps the
 * icon inside it. Clicking the icon again (or Escape) folds it away and clears
 * the term, so no hidden filter is ever left running.
 */
export function SearchToggle({
  label,
  placeholder,
  value,
  onChange,
  onSubmit,
  className,
}: SearchToggleProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  function close() {
    setOpen(false);
    onChange("");
  }

  return (
    <div
      role="search"
      className={cn(
        "flex h-9 items-center rounded-full bg-muted/70 transition-all duration-200",
        open ? "w-44 pr-2.5 sm:w-56" : "w-9",
        className,
      )}
    >
      <button
        type="button"
        aria-label={open ? "Đóng tìm kiếm" : label}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
      >
        <SearchIcon className="size-4" />
      </button>
      <input
        ref={inputRef}
        type="search"
        name="search"
        aria-label={label}
        aria-hidden={!open}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            close();
          }
          if (event.key === "Enter") {
            onSubmit?.();
          }
        }}
        tabIndex={open ? 0 : -1}
        className={cn(
          "min-w-0 flex-1 bg-transparent py-1 text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
          !open && "hidden",
        )}
      />
    </div>
  );
}
