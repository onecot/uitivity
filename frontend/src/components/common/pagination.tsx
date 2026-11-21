import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons.tsx";
import { Button } from "@/components/ui/button.tsx";

type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
};

/** Previous / next pagination that fits a 375px screen. */
export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  const lastPage = Math.max(totalPages, 1);

  return (
    <nav className="flex items-center justify-between gap-3" aria-label="Phân trang">
      <Button
        variant="secondary"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="px-4"
      >
        <ArrowLeftIcon />
        Trang trước
      </Button>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        Trang {page} / {lastPage}
      </p>

      <Button
        variant="secondary"
        onClick={() => onChange(page + 1)}
        disabled={page >= lastPage}
        className="px-4"
      >
        Trang sau
        <ArrowRightIcon />
      </Button>
    </nav>
  );
}
