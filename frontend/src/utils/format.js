// ---------- ราคา / วันที่ ----------
export const formatPrice = (n) =>
  new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n ?? 0)

const pad = (n) => String(n).padStart(2, '0')

// Date → 'YYYY-MM-DD' ตามเวลาท้องถิ่น (ไม่ใช้ toISOString เพราะจะเพี้ยนเป็น UTC)
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseISO = (iso) => new Date(`${iso}T00:00:00`)
export const todayISO = () => toISO(new Date())
export const addDays = (iso, n) => {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
export const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000)

// กติกาวันจอง — ต้องตรงกับ app.booking.* ของ backend (backend ตรวจซ้ำเสมอ ส่วนนี้แค่ไม่ให้เลือกวันที่จะโดนปฏิเสธ)
export const MAX_RENTAL_DAYS = 30
export const MAX_ADVANCE_DAYS = 365
export const lastStartISO = () => addDays(todayISO(), MAX_ADVANCE_DAYS)
export const lastEndISO = (start) => addDays(start, MAX_RENTAL_DAYS)

// แสดงเป็นปี พ.ศ. แบบไทย เช่น 10 ธ.ค. 2569
export const formatDate = (iso) =>
  iso ? parseISO(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'

// ---------- ป้ายชื่อภาษาไทยของ enum ----------
export const CAR_TYPES = { SEDAN: 'ซีดาน', SUV: 'SUV', HATCHBACK: 'แฮทช์แบ็ก', PICKUP: 'กระบะ', VAN: 'รถตู้' }
export const TRANSMISSIONS = { AUTO: 'เกียร์ออโต้', MANUAL: 'เกียร์ธรรมดา' }
export const FUELS = { GASOLINE: 'เบนซิน', DIESEL: 'ดีเซล', HYBRID: 'ไฮบริด', EV: 'ไฟฟ้า' }
export const BOOKING_STATUS = {
  PENDING: { label: 'รอยืนยัน', cls: 'bg-amber-100 text-amber-900' },
  CONFIRMED: { label: 'ยืนยันแล้ว', cls: 'bg-blue-100 text-blue-900' },
  ACTIVE: { label: 'กำลังใช้งาน', cls: 'bg-mist text-forest-dark' },
  COMPLETED: { label: 'คืนรถแล้ว', cls: 'bg-slate-200 text-slate-800' },
  CANCELLED: { label: 'ยกเลิก', cls: 'bg-rose-100 text-rose-900' },
}

export const PAYMENT_STATUS = {
  WAITING: { label: 'รอตรวจสลิป', cls: 'bg-amber-100 text-amber-900' },
  APPROVED: { label: 'ชำระเงินแล้ว', cls: 'bg-emerald-100 text-emerald-900' },
  REJECTED: { label: 'สลิปไม่ผ่าน', cls: 'bg-rose-100 text-rose-900' },
}
export const CAR_STATUS = {
  AVAILABLE: { label: 'พร้อมให้เช่า', cls: 'bg-emerald-100 text-emerald-900' },
  MAINTENANCE: { label: 'ซ่อมบำรุง', cls: 'bg-slate-200 text-slate-800' },
}
export const MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

// ตรวจไฟล์ภาพก่อนอัปโหลด (backend ตรวจซ้ำอีกชั้น) — คืนข้อความ error หรือ '' ถ้าผ่าน
export function validateImageFile(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return `${file.name}: รองรับเฉพาะ jpg, png, webp`
  if (file.size > 5 * 1024 * 1024) return `${file.name}: ขนาดเกิน 5MB`
  return ''
}
