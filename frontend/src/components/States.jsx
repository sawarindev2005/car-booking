// สถานะ loading / error / empty ที่ใช้ซ้ำทุกหน้า
export function Loading({ label = 'กำลังโหลด...' }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-muted">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-line border-t-forest" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="panel mx-auto max-w-lg p-6 text-center">
      <p className="font-display text-lg font-semibold">โหลดข้อมูลไม่สำเร็จ</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-4">ลองอีกครั้ง</button>
      )}
    </div>
  )
}

export function EmptyState({ title, hint, children }) {
  return (
    <div className="panel mx-auto max-w-lg border-dashed p-8 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function Alert({ kind = 'error', children }) {
  const cls = kind === 'success' ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
    : kind === 'info' ? 'border-sky-300 bg-sky-50 text-sky-900'
    : 'border-rose-300 bg-rose-50 text-rose-900'
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-sm border px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  )
}
