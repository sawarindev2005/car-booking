import { BOOKING_STATUS } from '../utils/format'

export default function StatusBadge({ status }) {
  const s = BOOKING_STATUS[status] || { label: status, cls: 'bg-slate-200 text-slate-800' }
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>
}
