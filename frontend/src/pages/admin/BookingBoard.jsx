import { addDays, daysBetween, formatPrice, parseISO, todayISO } from '../../utils/format'
import { pendingStage } from './openBookings'

// วันที่สั้นบนการ์ด เช่น "18–20 ธ.ค." (ปีแสดงเฉพาะเมื่อไม่ใช่ปีนี้ ดูเต็มได้ในมุมมองตาราง)
const short = (iso, withYear) => parseISO(iso).toLocaleDateString('th-TH',
  { day: 'numeric', month: 'short', ...(withYear && { year: '2-digit' }) })
const dateRange = (b) => {
  const s = parseISO(b.startDate), e = parseISO(b.endDate)
  const otherYear = e.getFullYear() !== new Date().getFullYear()
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) return `${s.getDate()}–${short(b.endDate, otherYear)}`
  return `${short(b.startDate, otherYear)} – ${short(b.endDate, otherYear)}`
}

function Card({ b, highlight, children }) {
  return (
    <article className={`flex flex-col gap-1.5 rounded-sm border bg-white p-3.5 text-sm ${highlight || 'border-line'}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold">#{b.id} {b.userName}</p>
        <p className="price shrink-0">{formatPrice(b.totalPrice)}</p>
      </div>
      <p className="text-muted">{b.carName} · {dateRange(b)}</p>
      {children}
    </article>
  )
}

function Column({ id, title, count, countCls, tint = 'bg-paper', children }) {
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col gap-2.5 rounded-2xl p-3.5 ${tint}`}>
      <h3 id={id} className="flex items-center justify-between px-1 text-base">
        {title}<span className={`rounded-full px-2.5 text-sm ${countCls}`}>{count}</span>
      </h3>
      {children}
    </section>
  )
}

const Empty = ({ children }) => <p className="px-1 py-3 text-sm text-muted">{children}</p>

const relDay = (iso, today) => {
  const n = daysBetween(today, iso)
  return n === 0 ? 'วันนี้' : n === 1 ? 'พรุ่งนี้' : n < 0 ? `เลยกำหนด ${-n} วัน` : `อีก ${n} วัน`
}

/** บอร์ดการจอง 4 คอลัมน์ตามขั้นตอน: รอชำระ → รอส่งมอบ → กำลังใช้ → คืนแล้ว */
export default function BookingBoard({ open, completed, busyId, onSlip, onChange, onCancel }) {
  const today = todayISO()
  // ในคอลัมน์แรก ให้รายการที่แอดมินต้องทำ (สลิปรอตรวจ) ขึ้นก่อน
  const order = { WAITING: 0, REJECTED: 1 }
  const pending = [...open.PENDING].sort((a, b) => (order[a.paymentStatus] ?? 2) - (order[b.paymentStatus] ?? 2))
  const confirmed = [...open.CONFIRMED].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const active = [...open.ACTIVE].sort((a, b) => a.endDate.localeCompare(b.endDate))
  const busy = (b) => busyId === b.id

  return (
    <div className="grid items-start gap-3.5 md:grid-cols-2 xl:grid-cols-4">
      <Column id="col-pending" title="รอชำระ / ตรวจสลิป" count={pending.length} countCls="bg-brass text-ink" tint="bg-amber-50">
        {pending.length === 0 && <Empty>ไม่มีการจองรอชำระ</Empty>}
        {pending.map((b) => {
          const stage = pendingStage(b)
          const waiting = b.paymentStatus === 'WAITING'
          return (
            <Card key={b.id} b={b} highlight={waiting ? 'border-2 border-brass' : ''}>
              <span className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${stage.cls}`}>{stage.label}</span>
              <div className="mt-1 flex gap-2">
                {waiting && (
                  <button type="button" className="btn-accent flex-1 px-3 py-2" disabled={busy(b)}
                    onClick={() => onSlip(b)}>ตรวจสลิป</button>
                )}
                <button type="button" className="rounded-sm px-2 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                  disabled={busy(b)} onClick={() => onCancel(b)}>ยกเลิก</button>
              </div>
            </Card>
          )
        })}
      </Column>

      <Column id="col-confirmed" title="ยืนยันแล้ว · รอส่งมอบ" count={confirmed.length} countCls="bg-blue-100 text-blue-900">
        {confirmed.length === 0 && <Empty>ไม่มีรถรอส่งมอบ</Empty>}
        {confirmed.map((b) => {
          const due = b.startDate <= today
          return (
            <Card key={b.id} b={b} highlight={due ? 'border-2 border-blue-700' : ''}>
              <p className={`text-xs font-semibold ${due ? 'text-blue-800' : 'text-muted'}`}>รับรถ{relDay(b.startDate, today)}</p>
              {due ? (
                <button type="button" className="btn mt-1 bg-blue-700 py-2 text-white hover:bg-blue-800" disabled={busy(b)}
                  onClick={() => onChange(b, 'ACTIVE')}>บันทึกส่งมอบรถ</button>
              ) : (
                <div className="flex gap-2">
                  <button type="button" className="text-xs font-semibold text-forest hover:underline disabled:opacity-50" disabled={busy(b)}
                    onClick={() => onChange(b, 'ACTIVE')}>ส่งมอบก่อนกำหนด</button>
                  <button type="button" className="ml-auto text-xs font-semibold text-rose-800 hover:underline disabled:opacity-50" disabled={busy(b)}
                    onClick={() => onCancel(b)}>ยกเลิก</button>
                </div>
              )}
            </Card>
          )
        })}
      </Column>

      <Column id="col-active" title="กำลังใช้งาน" count={active.length} countCls="bg-mist text-forest-dark">
        {active.length === 0 && <Empty>ไม่มีรถที่กำลังเช่า</Empty>}
        {active.map((b) => {
          const due = b.endDate <= addDays(today, 1)
          return (
            <Card key={b.id} b={b}>
              <p className={`text-xs font-semibold ${due ? 'text-amber-800' : 'text-muted'}`}>คืน{relDay(b.endDate, today)}</p>
              <button type="button" className="btn-outline mt-1 py-2" disabled={busy(b)}
                onClick={() => onChange(b, 'COMPLETED')}>รับคืนรถ</button>
            </Card>
          )
        })}
      </Column>

      <Column id="col-done" title="คืนรถแล้ว" count={completed.totalElements} countCls="bg-white text-muted">
        {completed.content.length === 0 && <Empty>ยังไม่มีการคืนรถ</Empty>}
        {completed.content.map((b) => (
          <Card key={b.id} b={b}>
            <p className="text-xs text-muted">{b.reviewed ? 'ลูกค้ารีวิวแล้ว' : 'ยังไม่รีวิว'}</p>
          </Card>
        ))}
      </Column>
    </div>
  )
}

