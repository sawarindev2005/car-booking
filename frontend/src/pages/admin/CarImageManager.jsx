import { useRef, useState } from 'react'
import { adminApi } from '../../api/admin'
import { Alert } from '../../components/States'
import { getErrorMessage } from '../../utils/errors'
import { validateImageFile } from '../../utils/format'

// จัดการรูปของรถ: อัปโหลดหลายรูป, ตั้งรูปหลัก, ลบ — onChange ส่ง car ที่อัปเดตแล้วกลับไปให้หน้าแม่
export default function CarImageManager({ car, onChange }) {
  const input = useRef(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const run = async (label, fn) => {
    setBusy(label)
    setError('')
    try {
      onChange(await fn())
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const onPick = (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const bad = files.map(validateImageFile).find(Boolean)
    if (bad) return setError(bad)
    if (car.images.length + files.length > 10) return setError('แต่ละคันมีรูปได้ไม่เกิน 10 รูป')
    run('upload', () => adminApi.cars.addImages(car.id, files))
  }

  return (
    <section aria-labelledby="img-title" className="mt-6 border-t border-line pt-4">
      <h3 id="img-title" className="text-lg">รูปภาพรถ ({car.images.length}/10)</h3>
      <p className="text-sm text-muted">jpg, png หรือ webp ไม่เกิน 5MB ต่อรูป เลือกได้หลายไฟล์พร้อมกัน</p>

      {error && <div className="mt-3"><Alert>{error}</Alert></div>}

      {car.images.length === 0 ? (
        <p className="mt-3 rounded-sm border border-dashed border-line p-4 text-center text-sm text-muted">ยังไม่มีรูป</p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {car.images.map((img) => (
            <li key={img.id} className={`overflow-hidden rounded-sm border-2 ${img.primary ? 'border-forest' : 'border-line'}`}>
              <img src={img.imageUrl} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <div className="flex flex-wrap items-center gap-1 p-2">
                {img.primary ? (
                  <span className="rounded bg-forest px-2 py-0.5 text-xs font-semibold text-white">รูปหลัก</span>
                ) : (
                  <button type="button" className="btn-outline px-2 py-1 text-xs" disabled={!!busy}
                    onClick={() => run('primary', () => adminApi.cars.setPrimary(car.id, img.id))}>ตั้งเป็นรูปหลัก</button>
                )}
                <button type="button" className="btn-danger px-2 py-1 text-xs" disabled={!!busy}
                  onClick={() => run('delete', () => adminApi.cars.removeImage(car.id, img.id))}>ลบ</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onPick} />
      <button type="button" className="btn-primary mt-3" disabled={!!busy} onClick={() => input.current?.click()}>
        {busy === 'upload' ? 'กำลังอัปโหลด...' : 'เพิ่มรูปภาพ'}
      </button>
    </section>
  )
}
