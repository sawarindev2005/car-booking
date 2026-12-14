import { useEffect, useRef, useState } from 'react'
import { adminApi } from '../../api/admin'
import Badge from '../../components/Badge'
import SlipViewer from '../../components/SlipViewer'
import { Alert } from '../../components/States'
import { CAR_TYPES, PAYMENT_STATUS, formatDate, formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { dateRange, relativeDay, stageOf } from './bookingHelpers'

// ปุ่มเปลี่ยนสถานะที่ทำได้ในแต่ละสถานะ (ตรงกับ flow ใน backend: ห้ามข้ามขั้น)
const NEXT = {
  PENDING: ['CONFIRMED', 'ยืนยันการจอง (ไม่รอสลิป)'],
  CONFIRMED: ['ACTIVE', 'ส่งมอบรถแล้ว'],
  ACTIVE: ['COMPLETED', 'รับคืนรถแล้ว'],
}
const CANCELLABLE = ['PENDING', 'CONFIRMED']

const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-')

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

/**
 * แผงรายละเอียดการจอง + ปุ่มจัดการตามสถานะ (ใช้ทั้งหน้าการจองและตารางรถ)
 * onDone(kind) = ทำรายการสำเร็จ ให้หน้าแม่โหลดข้อมูลใหม่
 * shortcuts = เปิดปุ่มลัด A/R/J/K (เฉพาะตอนแผงนี้เป็นแผงหลักของหน้า)
 */
export default function BookingPanel({ booking: b, onDone, onPrev, onNext, position, shortcuts = false, headingLevel = 2 }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const Heading = `h${headingLevel}`
  const busyRef = useRef(false)

  useEffect(() => { setError(''); setConfirmCancel(false) }, [b.id])

  const slipWaiting = b.status === 'PENDING' && b.paymentStatus === 'WAITING'

  const run = async (kind) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(kind)
    setError('')
    try {
      if (kind === 'approve') await adminApi.payments.approve(b.paymentId)
      else if (kind === 'reject') await adminApi.payments.reject(b.paymentId)
      else await adminApi.bookings.setStatus(b.id, kind)
      setConfirmCancel(false)
      await onDone?.(kind)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      busyRef.current = false
      setBusy('')
    }
  }

  // ปุ่มลัด: ไม่ทำงานขณะพิมพ์ในช่องกรอก หรือกดร่วมกับปุ่ม Ctrl/Alt/Meta
  const runRef = useRef(run)
  runRef.current = run
  useEffect(() => {
    if (!shortcuts) return undefined
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      const k = e.key.toLowerCase()
      if (k === 'j' && onNext) { e.preventDefault(); onNext() }
      else if (k === 'k' && onPrev) { e.preventDefault(); onPrev() }
      else if (k === 'a' && slipWaiting) { e.preventDefault(); runRef.current('approve') }
      else if (k === 'r' && slipWaiting) { e.preventDefault(); runRef.current('reject') }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shortcuts, onNext, onPrev, slipWaiting])

  const stage = stageOf(b)
  const pickup = relativeDay(b.startDate)
  const next = NEXT[b.status]

  return (
    <div className="flex flex-col gap-4">
      {(onPrev || onNext || position) && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted" aria-live="polite">{position}</span>
          <div className="flex gap-1.5">
            <button type="button" className="btn-outline px-3 py-1" aria-label="รายการก่อนหน้า" disabled={!onPrev} onClick={onPrev}>‹</button>
            <button type="button" className="btn-outline px-3 py-1" aria-label="รายการถัดไป" disabled={!onNext} onClick={onNext}>›</button>
          </div>
        </div>
      )}

      <div>
        <Heading className="text-xl">#{b.id} {b.userName}</Heading>
        <p className="text-sm text-muted">{b.carName} · {b.plateNumber}{b.carType && ` · ${CAR_TYPES[b.carType] ?? b.carType}`}</p>
        <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${stage.cls}`}>{stage.label}</span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="ยอดรวม"><span className="font-display text-lg font-semibold">{formatPrice(b.totalPrice)}</span></Field>
        <Field label="ช่วงเช่า">{dateRange(b)} <span className="text-muted">({b.days} วัน)</span></Field>
        <Field label="รับรถ">{b.status === 'PENDING' || b.status === 'CONFIRMED'
          ? <>{pickup.urgent && <><span className="font-semibold text-amber-800">{pickup.text}</span> · </>}{formatDate(b.startDate)}</>
          : formatDate(b.startDate)}</Field>
        <Field label="คืนรถ">{formatDate(b.endDate)}</Field>
        <Field label="โทร">{b.userPhone ? <a className="font-medium text-forest hover:underline" href={`tel:${b.userPhone}`}>{b.userPhone}</a> : '-'}</Field>
        <Field label="อีเมล"><span className="break-all">{b.userEmail}</span></Field>
        <Field label="จองเมื่อ">{fmtTime(b.createdAt)}</Field>
        {b.paymentAt && <Field label="ส่งสลิปเมื่อ">{fmtTime(b.paymentAt)}</Field>}
      </dl>

      {b.paymentId ? (
        <section aria-label="สลิปโอนเงิน" className="rounded-xl border border-line p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold">สลิปล่าสุด</span>
            <Badge map={PAYMENT_STATUS} value={b.paymentStatus} />
          </div>
          <SlipViewer key={b.paymentId} paymentId={b.paymentId} compact />
        </section>
      ) : b.status === 'PENDING' && (
        <p className="rounded-xl bg-paper px-3 py-2.5 text-sm text-muted">ลูกค้ายังไม่ได้ส่งสลิป</p>
      )}

      {error && <Alert>{error}</Alert>}

      {slipWaiting && (
        <div className="flex gap-2">
          <button type="button" className="btn-danger flex-1 py-3" disabled={!!busy} onClick={() => run('reject')}>
            {busy === 'reject' ? 'กำลังปฏิเสธ...' : 'ปฏิเสธสลิป'}
          </button>
          <button type="button" className="btn-primary flex-[2] py-3" disabled={!!busy} onClick={() => run('approve')}>
            {busy === 'approve' ? 'กำลังอนุมัติ...' : onNext ? 'อนุมัติ แล้วไปรายการถัดไป' : 'อนุมัติและยืนยันการจอง'}
          </button>
        </div>
      )}

      {(next && !slipWaiting) || CANCELLABLE.includes(b.status) ? (
        <div className="flex flex-wrap gap-2">
          {next && !slipWaiting && (
            <button type="button" className="btn-primary flex-1 py-2.5" disabled={!!busy} onClick={() => run(next[0])}>
              {busy === next[0] ? 'กำลังบันทึก...' : next[1]}
            </button>
          )}
          {CANCELLABLE.includes(b.status) && !confirmCancel && (
            <button type="button" className="btn-outline py-2.5 text-rose-800" disabled={!!busy} onClick={() => setConfirmCancel(true)}>
              ยกเลิกการจอง
            </button>
          )}
        </div>
      ) : null}

      {confirmCancel && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
          <p>ยกเลิกการจอง #{b.id}? ระบบจะส่งอีเมลแจ้งลูกค้า และย้อนกลับไม่ได้</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn-primary bg-rose-700 py-2 hover:bg-rose-800" disabled={!!busy} onClick={() => run('CANCELLED')}>
              {busy === 'CANCELLED' ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิก'}
            </button>
            <button type="button" className="btn-outline py-2" onClick={() => setConfirmCancel(false)}>ไม่ยกเลิก</button>
          </div>
        </div>
      )}

      {shortcuts && (
        <p className="text-xs text-muted">
          ปุ่มลัด: <kbd className="font-semibold">J</kbd>/<kbd className="font-semibold">K</kbd> เลื่อนรายการ
          {slipWaiting && <> · <kbd className="font-semibold">A</kbd> อนุมัติ · <kbd className="font-semibold">R</kbd> ปฏิเสธ</>}
        </p>
      )}
    </div>
  )
}
