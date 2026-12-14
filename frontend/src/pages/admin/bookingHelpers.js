import { addDays, daysBetween, parseISO, todayISO } from '../../utils/format'

export const firstName = (name = '') => name.split(' ')[0]

const short = (iso, withYear) =>
  parseISO(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', ...(withYear && { year: '2-digit' }) })

/** ช่วงวันสั้น ๆ เช่น "18–20 ธ.ค." หรือ "30 ธ.ค. – 2 ม.ค. 70" */
export function dateRange(b) {
  const s = parseISO(b.startDate), e = parseISO(b.endDate)
  const otherYear = e.getFullYear() !== new Date().getFullYear()
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) return `${s.getDate()}–${short(b.endDate, otherYear)}`
  return `${short(b.startDate, otherYear)} – ${short(b.endDate, otherYear)}`
}

/** วันที่แบบเทียบกับวันนี้: วันนี้ / พรุ่งนี้ / เลยมา 2 วัน / 28 ธ.ค. */
export function relativeDay(iso) {
  const diff = daysBetween(todayISO(), iso)
  if (diff === 0) return { text: 'วันนี้', urgent: true }
  if (diff === 1) return { text: 'พรุ่งนี้', urgent: true }
  if (diff < 0) return { text: `เลยมา ${-diff} วัน`, urgent: true }
  return { text: short(iso, false), urgent: false }
}

/**
 * ป้ายสถานะที่บอก "ต้องทำอะไรต่อ" (ละเอียดกว่าสถานะการจอง)
 * tone ใช้กำหนดสี และ task บอกว่าเป็นงานของแอดมินหรือไม่
 */
export function stageOf(b) {
  const today = todayISO()
  switch (b.status) {
    case 'PENDING':
      if (b.paymentStatus === 'WAITING') return { label: 'รอตรวจสลิป', cls: 'bg-amber-100 text-amber-900', task: 'SLIP' }
      if (b.paymentStatus === 'REJECTED') return { label: 'สลิปไม่ผ่าน · รอส่งใหม่', cls: 'bg-rose-100 text-rose-900' }
      return { label: 'รอลูกค้าชำระ', cls: 'bg-slate-100 text-slate-700' }
    case 'CONFIRMED':
      if (b.startDate <= today) return { label: 'ถึงวันส่งมอบ', cls: 'bg-blue-700 text-white', task: 'PICKUP' }
      return { label: 'ยืนยันแล้ว', cls: 'bg-blue-100 text-blue-900' }
    case 'ACTIVE':
      if (b.endDate <= addDays(today, 1)) {
        return { label: b.endDate < today ? 'เลยกำหนดคืน' : b.endDate === today ? 'คืนวันนี้' : 'คืนพรุ่งนี้', cls: 'bg-forest text-white', task: 'RETURN' }
      }
      return { label: 'กำลังใช้งาน', cls: 'bg-mist text-forest-dark' }
    case 'COMPLETED':
      return { label: 'คืนรถแล้ว', cls: 'bg-slate-200 text-slate-800' }
    default:
      return { label: 'ยกเลิก', cls: 'bg-rose-100 text-rose-900' }
  }
}
