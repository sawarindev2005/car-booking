import { useState } from 'react'
import { addDays, formatDate, lastEndISO, lastStartISO, MAX_RENTAL_DAYS, parseISO, todayISO, toISO } from '../utils/format'

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

/**
 * ปฏิทินวันว่าง + เลือกช่วงวัน
 * booked = [{startDate, endDate}] — วันที่ "ถูกจอง" คือ startDate ถึงก่อน endDate
 * (วัน endDate เป็นวันคืนรถ คนอื่นรับต่อได้ จึงยังเลือกเป็นวันคืนรถของเราได้)
 */
export default function AvailabilityCalendar({ booked, start, end, onChange }) {
  const today = todayISO()
  const [month, setMonth] = useState(() => {
    const d = start ? parseISO(start) : new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })

  const occupied = (iso) => booked.some((b) => b.startDate <= iso && iso < b.endDate)
  const rangeFree = (s, e) => {
    for (let d = s; d < e; d = addDays(d, 1)) if (occupied(d)) return false
    return true
  }
  const selectingEnd = !!start && !end

  const lastStart = lastStartISO()
  const canPick = (iso) => {
    if (iso < today) return false
    if (!selectingEnd || iso <= start) {               // เลือกวันรับรถ (หรือคลิกวันก่อนหน้า = เริ่มเลือกใหม่)
      return iso <= lastStart && !occupied(iso)
    }
    if (iso > lastEndISO(start)) return false          // เช่าได้ไม่เกิน MAX_RENTAL_DAYS วัน
    return rangeFree(start, iso)                       // เลือกวันคืนรถ: ช่วงต้องว่างตลอด
  }

  const pick = (iso) => {
    if (!canPick(iso)) return
    if (selectingEnd && iso > start) onChange(start, iso)
    else onChange(iso, '')
  }

  const year = month.getFullYear()
  const m = month.getMonth()
  const firstWeekday = new Date(year, m, 1).getDay()
  const daysInMonth = new Date(year, m + 1, 0).getDate()
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => toISO(new Date(year, m, i + 1)))]
  const atCurrentMonth = year === new Date().getFullYear() && m === new Date().getMonth()
  const title = month.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="btn-outline px-3 py-1.5" disabled={atCurrentMonth}
          onClick={() => setMonth(new Date(year, m - 1, 1))} aria-label="เดือนก่อนหน้า">‹</button>
        <p className="font-display font-semibold" aria-live="polite">{title}</p>
        <button type="button" className="btn-outline px-3 py-1.5"
          onClick={() => setMonth(new Date(year, m + 1, 1))} aria-label="เดือนถัดไป">›</button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {WEEKDAYS.map((w) => <div key={w} className="py-1">{w}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((iso, i) => {
          if (!iso) return <div key={`e${i}`} />
          const past = iso < today
          const isOcc = !past && occupied(iso)
          const isStart = iso === start
          const isEnd = iso === end
          const inRange = start && end && iso > start && iso < end
          const pickable = canPick(iso)
          let cls = 'h-10 rounded-sm text-sm transition-colors '
          if (isStart || isEnd) cls += 'bg-forest font-semibold text-white '
          else if (inRange) cls += 'bg-mist text-forest-dark '
          else if (isOcc) cls += 'bg-rose-50 text-rose-800 [background-image:repeating-linear-gradient(135deg,transparent_0_4px,rgba(190,18,60,.12)_4px_6px)] '
          else if (past) cls += 'text-muted/40 '
          else cls += 'hover:bg-mist '
          if (!pickable) cls += 'cursor-not-allowed '
          return (
            <button
              key={iso}
              type="button"
              disabled={!pickable}
              onClick={() => pick(iso)}
              aria-pressed={isStart || isEnd}
              aria-label={`${formatDate(iso)}${isOcc ? ' ไม่ว่าง' : ''}${isStart ? ' วันรับรถ' : ''}${isEnd ? ' วันคืนรถ' : ''}`}
              className={cls}
            >
              {parseISO(iso).getDate()}
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-sm bg-forest" />วันที่เลือก</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-sm border border-rose-300 bg-rose-50" />ไม่ว่าง</span>
      </div>
      <p className="mt-2 text-sm text-muted" aria-live="polite">
        {!start ? 'เลือกวันรับรถ' : !end ? `เลือกวันคืนรถ (เช่าได้ไม่เกิน ${MAX_RENTAL_DAYS} วัน)` : 'เลือกวันใหม่ได้โดยคลิกที่ปฏิทิน'}
      </p>
    </div>
  )
}
