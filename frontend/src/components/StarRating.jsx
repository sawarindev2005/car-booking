// แสดงดาว (ทศนิยมปัดเป็นครึ่ง/เต็มด้วยความกว้าง) หรือใช้เป็นช่องให้คะแนนเมื่อส่ง onChange
export function Stars({ value = 0, size = 'text-base' }) {
  const pct = Math.max(0, Math.min(5, value)) * 20
  return (
    <span className={`relative inline-block leading-none ${size}`} role="img" aria-label={`คะแนน ${value} จาก 5`}>
      <span className="text-line" aria-hidden="true">★★★★★</span>
      <span className="absolute left-0 top-0 overflow-hidden whitespace-nowrap text-brass-dark" style={{ width: `${pct}%` }} aria-hidden="true">★★★★★</span>
    </span>
  )
}

export function StarInput({ value, onChange, id }) {
  return (
    <div role="radiogroup" aria-label="ให้คะแนน" id={id} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} ดาว`}
          onClick={() => onChange(n)}
          className={`text-3xl leading-none transition-colors ${n <= value ? 'text-brass-dark' : 'text-line hover:text-brass'}`}>
          ★
        </button>
      ))}
    </div>
  )
}

export function RatingSummary({ average, count }) {
  if (!count) return <span className="text-sm text-muted">ยังไม่มีรีวิว</span>
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Stars value={average} />
      <span className="font-medium">{average.toFixed(1)}</span>
      <span className="text-muted">({count} รีวิว)</span>
    </span>
  )
}
