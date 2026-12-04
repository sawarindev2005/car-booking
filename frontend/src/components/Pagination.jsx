export default function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null
  return (
    <nav className="mt-6 flex items-center justify-center gap-3" aria-label="เปลี่ยนหน้า">
      <button type="button" className="btn-outline" disabled={page <= 0} onClick={() => onPage(page - 1)}>ก่อนหน้า</button>
      <span className="text-sm text-muted">หน้า {page + 1} จาก {totalPages}</span>
      <button type="button" className="btn-outline" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>ถัดไป</button>
    </nav>
  )
}
