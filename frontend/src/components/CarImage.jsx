// รูปรถ; ถ้ายังไม่มีรูปจะแสดงภาพแทน (ไอคอนรถ) พื้นสีเขียวอ่อน
export default function CarImage({ url, alt, className = '' }) {
  if (url) {
    return <img src={url} alt={alt} loading="lazy" className={`object-cover ${className}`} />
  }
  return (
    <div className={`flex items-center justify-center bg-road-tint text-road/50 ${className}`} role="img" aria-label={`${alt} (ยังไม่มีรูป)`}>
      <svg viewBox="0 0 64 32" className="h-1/3 max-h-16 w-auto" fill="currentColor" aria-hidden="true">
        <path d="M8 22v-5c0-2 1-3 3-3.5l6-6.5c1-1 2-1.500 3.500-1.500h14c1.500 0 2.800.7 3.700 1.800L45 14h6c3 0 5 2 5 5v3h-4.100a6 6 0 0 0-11.800 0H24.900a6 6 0 0 0-11.800 0H8Zm14-9.500L18 15h10v-5h-3.500c-.9 0-1.700.5-2.500 1.500Zm9 2.500h12l-3.200-4H31v4Z" />
        <circle cx="19" cy="23" r="4" />
        <circle cx="45" cy="23" r="4" />
      </svg>
    </div>
  )
}
