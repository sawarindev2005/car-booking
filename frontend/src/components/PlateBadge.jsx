// แสดงทะเบียนรถหน้าตาเหมือนป้ายทะเบียนไทย: เลขทะเบียนบน จังหวัดล่าง
export default function PlateBadge({ plate, size = 'md' }) {
  const parts = (plate || '').trim().split(/\s+/)
  const province = parts.length > 2 ? parts.pop() : ''
  const main = parts.join(' ')
  const big = size === 'lg'
  return (
    <span
      className={`inline-flex w-fit flex-col items-center rounded-md border-2 border-ink bg-white leading-none text-ink ${big ? 'px-3 py-1.5' : 'px-2 py-1'}`}
      aria-label={`ทะเบียน ${plate}`}
    >
      <span className={`font-display font-semibold ${big ? 'text-lg' : 'text-sm'}`}>{main}</span>
      {province && <span className={`mt-0.5 ${big ? 'text-xs' : 'text-[10px]'}`}>{province}</span>}
    </span>
  )
}
