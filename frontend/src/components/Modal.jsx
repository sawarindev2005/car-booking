import { useEffect, useId, useRef } from 'react'

// กล่องโต้ตอบ: ปิดด้วย Esc หรือคลิกฉากหลัง, ล็อกการเลื่อนหน้าด้านหลัง, คืนโฟกัสเมื่อปิด
export default function Modal({ title, onClose, children, wide = false }) {
  const titleId = useId()
  const ref = useRef(null)

  useEffect(() => {
    const previous = document.activeElement
    ref.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previous?.focus?.()
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`panel my-4 w-full ${wide ? 'max-w-3xl' : 'max-w-md'} p-5 outline-none`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl">{title}</h2>
          <button type="button" onClick={onClose} className="btn-outline px-3 py-1" aria-label="ปิด">ปิด</button>
        </div>
        {children}
      </div>
    </div>
  )
}
