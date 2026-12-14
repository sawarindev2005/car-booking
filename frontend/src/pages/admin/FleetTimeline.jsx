import { addDays, daysBetween, formatDate, parseISO } from '../../utils/format'
import { firstName } from './openBookings'

const DAYS = 14

// สีแถบตามสถานะ: ใช้ทั้งสีและข้อความกำกับ (ไม่พึ่งสีอย่างเดียว)
function barStyle(b) {
  if (b.status === 'ACTIVE') return { cls: 'bg-forest text-white', label: 'กำลังใช้' }
  if (b.status === 'CONFIRMED') return { cls: 'bg-blue-700 text-white', label: 'ยืนยันแล้ว' }
  if (b.paymentStatus === 'WAITING') return { cls: 'bg-brass text-ink', label: 'รอตรวจสลิป' }
  if (b.paymentStatus === 'REJECTED') return { cls: 'border-2 border-rose-700 bg-white text-rose-800', label: 'สลิปไม่ผ่าน' }
  return { cls: 'border-2 border-dashed border-slate-400 bg-white text-slate-700', label: 'รอชำระ' }
}

const LEGEND = [
  ['bg-forest', 'กำลังใช้งาน'],
  ['bg-blue-700', 'ยืนยันแล้ว'],
  ['bg-brass', 'รอตรวจสลิป'],
  ['border-2 border-rose-700 bg-white', 'สลิปไม่ผ่าน'],
  ['border-2 border-dashed border-slate-400 bg-white', 'รอชำระ'],
  ['bg-[repeating-linear-gradient(135deg,#eef2f1_0_6px,#d9e2e0_6px_12px)]', 'ซ่อมบำรุง'],
]

/** ตารางรถ 14 วันนับจาก start: แถว = รถ, แถบ = การจองที่ยังไม่จบ */
export default function FleetTimeline({ cars, bookings, start }) {
  const days = Array.from({ length: DAYS }, (_, i) => addDays(start, i))
  const end = days[DAYS - 1]
  const grid = { gridTemplateColumns: `9.5rem repeat(${DAYS}, minmax(0, 1fr))` }

  const byCar = {}
  for (const b of bookings) {
    if (b.startDate > end || b.endDate < start) continue
    ;(byCar[b.carId] ||= []).push(b)
  }

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="คำอธิบายสี">
        {LEGEND.map(([cls, label]) => (
          <li key={label} className="inline-flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-[3px] ${cls}`} aria-hidden="true" />{label}
          </li>
        ))}
      </ul>
      <div className="overflow-x-auto rounded-sm border border-line bg-white">
        <div className="min-w-[56rem]" role="table" aria-label={`ตารางรถ ${formatDate(start)} ถึง ${formatDate(end)}`}>
          <div role="row" className="grid items-center border-b border-line bg-paper text-center text-xs text-muted" style={grid}>
            <div role="columnheader" className="px-4 py-2.5 text-left font-semibold">รถ</div>
            {days.map((d, i) => {
              const date = parseISO(d)
              const weekend = date.getDay() === 0 || date.getDay() === 6
              return (
                <div key={d} role="columnheader"
                  className={`mx-0.5 rounded-md py-1 ${i === 0 ? 'bg-ink font-semibold text-white' : weekend ? 'text-amber-800' : ''}`}>
                  {date.toLocaleDateString('th-TH', { weekday: 'narrow' })} {date.getDate()}
                </div>
              )
            })}
          </div>

          {cars.map((car) => {
            const list = byCar[car.id] || []
            return (
              <div key={car.id} role="row" className="grid min-h-12 items-center border-b border-line last:border-b-0" style={grid}>
                <div role="rowheader" className="truncate px-4 text-sm font-semibold" title={car.plateNumber}>
                  <span className={car.status === 'MAINTENANCE' ? 'text-muted' : ''}>{car.brand} {car.model}</span>
                </div>
                <div role="cell" className="contents">
                  {car.status === 'MAINTENANCE' ? (
                    <div className="mx-0.5 flex h-8 items-center rounded-lg bg-[repeating-linear-gradient(135deg,#eef2f1_0_8px,#d9e2e0_8px_16px)] px-3 text-xs font-semibold text-slate-700"
                      style={{ gridColumn: `2 / ${DAYS + 2}`, gridRow: 1 }}>ซ่อมบำรุง</div>
                  ) : list.length === 0 ? (
                    <div className="px-2 text-xs text-muted" style={{ gridColumn: `2 / ${DAYS + 2}`, gridRow: 1 }}>ว่างตลอด 2 สัปดาห์</div>
                  ) : list.map((b) => {
                    const from = Math.max(0, daysBetween(start, b.startDate))
                    const to = Math.min(DAYS - 1, daysBetween(start, b.endDate))
                    const cutLeft = b.startDate < start
                    const cutRight = b.endDate > end
                    const s = barStyle(b)
                    const text = `#${b.id} ${firstName(b.userName)} · ${s.label}`
                    return (
                      <div key={b.id} title={`${text} · ${formatDate(b.startDate)} – ${formatDate(b.endDate)}`}
                        className={`flex h-8 items-center overflow-hidden whitespace-nowrap px-2.5 text-xs font-semibold ${s.cls} ${
                          cutLeft ? 'rounded-r-lg' : cutRight ? 'rounded-l-lg' : 'rounded-lg'} ${cutLeft ? '' : 'ml-0.5'} ${cutRight ? '' : 'mr-0.5'}`}
                        style={{ gridColumn: `${from + 2} / ${to + 3}`, gridRow: 1 }}>
                        {cutLeft && '← '}{text}{cutRight && ' →'}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
