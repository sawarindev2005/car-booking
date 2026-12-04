import { useState } from 'react'
import { adminApi } from '../../api/admin'
import Modal from '../../components/Modal'
import { Alert } from '../../components/States'
import { CAR_TYPES, FUELS, TRANSMISSIONS } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import CarImageManager from './CarImageManager'

const EMPTY = { brand: '', model: '', year: new Date().getFullYear(), plateNumber: '', type: 'SEDAN', seats: 5,
  transmission: 'AUTO', fuelType: 'GASOLINE', pricePerDay: '', description: '', status: 'AVAILABLE' }

// เพิ่ม/แก้ไขรถ — ตอนแก้ไขจะมีส่วนจัดการรูปด้วย (รถที่เพิ่งสร้างต้องมี id ก่อนถึงอัปโหลดรูปได้)
export default function CarFormModal({ car, onClose, onSaved }) {
  const [current, setCurrent] = useState(car)   // car ล่าสุดจาก server (รวมรูป)
  const [form, setForm] = useState(car ? { ...EMPTY, ...car, description: car.description || '' } : EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const validate = () => {
    if (!form.brand.trim() || !form.model.trim()) return 'กรุณากรอกยี่ห้อและรุ่น'
    if (!form.plateNumber.trim()) return 'กรุณากรอกทะเบียน'
    if (!(Number(form.year) >= 1990 && Number(form.year) <= 2100)) return 'ปีรถไม่ถูกต้อง'
    if (!(Number(form.seats) >= 1 && Number(form.seats) <= 20)) return 'จำนวนที่นั่งต้องอยู่ระหว่าง 1-20'
    if (!(Number(form.pricePerDay) > 0)) return 'ราคาต่อวันต้องมากกว่า 0'
    return ''
  }

  const submit = async (e) => {
    e.preventDefault()
    const v = validate()
    if (v) return setError(v)
    setSaving(true)
    setError('')
    const body = { brand: form.brand.trim(), model: form.model.trim(), year: Number(form.year), plateNumber: form.plateNumber.trim(),
      type: form.type, seats: Number(form.seats), transmission: form.transmission, fuelType: form.fuelType,
      pricePerDay: Number(form.pricePerDay), description: form.description.trim() || null, status: form.status }
    try {
      if (current) {
        const saved = await adminApi.cars.update(current.id, body)
        setCurrent(saved)
        onSaved(saved)
        onClose()
      } else {
        const saved = await adminApi.cars.create(body)
        setCurrent(saved)       // เปลี่ยนเป็นโหมดแก้ไขต่อเลย เพื่อให้เพิ่มรูปได้
        onSaved(saved, { keepOpen: true })
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const select = (id, label, key, options) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} className="input" value={form[key]} onChange={set(key)}>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </div>
  )

  return (
    <Modal title={car ? `แก้ไขรถ: ${car.brand} ${car.model}` : current ? 'เพิ่มรูปให้รถที่สร้างแล้ว' : 'เพิ่มรถใหม่'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="c-brand" className="label">ยี่ห้อ</label><input id="c-brand" className="input" value={form.brand} onChange={set('brand')} /></div>
        <div><label htmlFor="c-model" className="label">รุ่น</label><input id="c-model" className="input" value={form.model} onChange={set('model')} /></div>
        <div><label htmlFor="c-year" className="label">ปี (ค.ศ.)</label><input id="c-year" type="number" className="input" value={form.year} onChange={set('year')} /></div>
        <div><label htmlFor="c-plate" className="label">ทะเบียน (เช่น กก 1234 กรุงเทพ)</label><input id="c-plate" className="input" value={form.plateNumber} onChange={set('plateNumber')} /></div>
        {select('c-type', 'ประเภท', 'type', CAR_TYPES)}
        <div><label htmlFor="c-seats" className="label">จำนวนที่นั่ง</label><input id="c-seats" type="number" className="input" value={form.seats} onChange={set('seats')} /></div>
        {select('c-trans', 'เกียร์', 'transmission', TRANSMISSIONS)}
        {select('c-fuel', 'เชื้อเพลิง', 'fuelType', FUELS)}
        <div><label htmlFor="c-price" className="label">ราคาต่อวัน (บาท)</label><input id="c-price" type="number" min="0" step="0.01" className="input" value={form.pricePerDay} onChange={set('pricePerDay')} /></div>
        {select('c-status', 'สถานะ', 'status', { AVAILABLE: 'พร้อมให้เช่า', MAINTENANCE: 'ซ่อมบำรุง (ปิดรับจอง)' })}
        <div className="sm:col-span-2"><label htmlFor="c-desc" className="label">รายละเอียด</label><textarea id="c-desc" rows="3" className="input" value={form.description} onChange={set('description')} /></div>

        {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'กำลังบันทึก...' : current ? 'บันทึกการแก้ไข' : 'บันทึกและเพิ่มรูป'}</button>
          <button type="button" className="btn-outline" onClick={onClose}>{current && !car ? 'เสร็จสิ้น' : 'ยกเลิก'}</button>
        </div>
      </form>

      {current && (
        <CarImageManager car={current} onChange={(updated) => { setCurrent(updated); onSaved(updated, { keepOpen: true }) }} />
      )}
    </Modal>
  )
}
