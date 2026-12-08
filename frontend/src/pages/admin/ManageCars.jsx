import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin'
import Badge from '../../components/Badge'
import CarImage from '../../components/CarImage'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import PlateBadge from '../../components/PlateBadge'
import { Alert, EmptyState, ErrorState, Loading } from '../../components/States'
import { CAR_STATUS, CAR_TYPES, formatPrice } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { usePageTitle } from '../../utils/usePageTitle'
import CarFormModal from './CarFormModal'

export default function ManageCars() {
  usePageTitle('จัดการรถ | ผู้ดูแลระบบ')
  const [filters, setFilters] = useState({ keyword: '', status: '' })
  const [applied, setApplied] = useState({ keyword: '', status: '' })
  const [page, setPage] = useState(0)
  const [data, setData] = useState(null)
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [editing, setEditing] = useState(undefined)   // undefined=ปิด, null=เพิ่มใหม่, object=แก้ไข
  const [deleting, setDeleting] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let ignore = false
    setState('loading')
    adminApi.cars.list({ ...(applied.keyword && { keyword: applied.keyword }), ...(applied.status && { status: applied.status }), page, size: 10 })
      .then((d) => { if (!ignore) { setData(d); setState('done') } })
      .catch((e) => { if (!ignore) { setError(getErrorMessage(e)); setState('error') } })
    return () => { ignore = true }
  }, [applied, page, reload])

  const search = (e) => { e.preventDefault(); setPage(0); setApplied(filters) }

  const confirmDelete = async () => {
    setBusy(true)
    setDeleteError('')
    try {
      await adminApi.cars.remove(deleting.id)
      setDeleting(null)
      setReload((n) => n + 1)
    } catch (e) {
      setDeleteError(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <form onSubmit={search} className="flex flex-wrap items-end gap-2" role="search">
          <div>
            <label htmlFor="q" className="label">ค้นหา</label>
            <input id="q" className="input w-56" placeholder="ยี่ห้อ รุ่น หรือทะเบียน" value={filters.keyword} onChange={(e) => setFilters({ ...filters, keyword: e.target.value })} />
          </div>
          <div>
            <label htmlFor="s" className="label">สถานะ</label>
            <select id="s" className="input" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">ทั้งหมด</option>
              <option value="AVAILABLE">พร้อมให้เช่า</option>
              <option value="MAINTENANCE">ซ่อมบำรุง</option>
            </select>
          </div>
          <button type="submit" className="btn-outline">ค้นหา</button>
        </form>
        <button type="button" className="btn-primary" onClick={() => setEditing(null)}>เพิ่มรถ</button>
      </div>

      {state === 'loading' && <Loading />}
      {state === 'error' && <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />}
      {state === 'done' && data.content.length === 0 && (
        <EmptyState title="ไม่พบรถ" hint="ลองเปลี่ยนคำค้นหา หรือเพิ่มรถคันแรกของคุณ">
          <button type="button" className="btn-primary" onClick={() => setEditing(null)}>เพิ่มรถ</button>
        </EmptyState>
      )}
      {state === 'done' && data.content.length > 0 && (
        <>
          <div className="panel relative overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <caption className="sr-only">รายการรถ</caption>
              <thead className="border-b border-line bg-paper text-muted">
                <tr>
                  <th scope="col" className="p-3 font-medium">รถ</th>
                  <th scope="col" className="p-3 font-medium">ทะเบียน</th>
                  <th scope="col" className="p-3 font-medium">ประเภท</th>
                  <th scope="col" className="p-3 text-right font-medium">ราคา/วัน</th>
                  <th scope="col" className="p-3 font-medium">สถานะ</th>
                  <th scope="col" className="p-3 font-medium"><span className="sr-only">จัดการ</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.content.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <CarImage url={c.primaryImageUrl} alt={`${c.brand} ${c.model}`} className="h-12 w-16 shrink-0 rounded" />
                        <div><p className="font-medium">{c.brand} {c.model}</p><p className="text-xs text-muted">ปี {c.year} · {c.images.length} รูป</p></div>
                      </div>
                    </td>
                    <td className="p-3"><PlateBadge plate={c.plateNumber} /></td>
                    <td className="p-3">{CAR_TYPES[c.type]}</td>
                    <td className="p-3 text-right font-medium">{formatPrice(c.pricePerDay)}</td>
                    <td className="p-3"><Badge map={CAR_STATUS} value={c.status} /></td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" className="btn-outline px-3 py-1.5" onClick={() => setEditing(c)}>แก้ไข</button>
                        <button type="button" className="btn-danger px-3 py-1.5" onClick={() => { setDeleteError(''); setDeleting(c) }}>ลบ</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} onPage={setPage} />
        </>
      )}

      {editing !== undefined && (
        <CarFormModal
          car={editing}
          onClose={() => { setEditing(undefined); setReload((n) => n + 1) }}
          onSaved={(saved, opts) => { if (!opts?.keepOpen) setEditing(undefined); setReload((n) => n + 1) }}
        />
      )}

      {deleting && (
        <Modal title="ลบรถคันนี้?" onClose={() => setDeleting(null)}>
          <p>ลบ <strong>{deleting.brand} {deleting.model}</strong> ({deleting.plateNumber}) พร้อมรูปภาพทั้งหมดอย่างถาวร ย้อนกลับไม่ได้</p>
          <p className="mt-2 text-sm text-muted">ถ้ารถมีประวัติการจอง ระบบจะไม่ให้ลบ ให้เปลี่ยนสถานะเป็นซ่อมบำรุงแทน</p>
          {deleteError && <div className="mt-3"><Alert>{deleteError}</Alert></div>}
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-primary bg-rose-700 hover:bg-rose-800" onClick={confirmDelete} disabled={busy}>{busy ? 'กำลังลบ...' : 'ลบรถ'}</button>
            <button type="button" className="btn-outline" onClick={() => setDeleting(null)}>ไม่ลบ</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
