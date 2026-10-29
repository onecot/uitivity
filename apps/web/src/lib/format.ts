const dateTimeFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso))
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))

export const formatTimeRange = (startIso: string, endIso: string) => {
  const start = new Date(startIso)
  const end = new Date(endIso)
  const sameDay = start.toDateString() === end.toDateString()
  const time = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' })
  return sameDay
    ? `${formatDate(startIso)} · ${time.format(start)}–${time.format(end)}`
    : `${formatDateTime(startIso)} → ${formatDateTime(endIso)}`
}
