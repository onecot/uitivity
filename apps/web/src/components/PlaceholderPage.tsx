export function PlaceholderPage({ title, note }: { title: string; note?: string }) {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-sm text-slate-500">
        {note ?? 'Trang này đang chờ wireframe và component từ phần thiết kế UI.'}
      </div>
    </section>
  )
}
