export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Đang tải"
      className={`inline-block size-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900 ${className}`}
    />
  )
}

export function PageSpinner() {
  return (
    <div className="flex justify-center py-16">
      <Spinner />
    </div>
  )
}
