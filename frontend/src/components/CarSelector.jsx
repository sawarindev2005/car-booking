import CarImage from './CarImage'
import { showroomOf } from '../data/showroom'

/**
 * แถบเลือกรถแบบเฉียง: คันที่เลือกขยายให้เห็นทั้งคัน คันอื่นซูมหน้ารถ
 * บนมือถือ (ดู .car-select ใน index.css) คันที่เลือกเต็มความกว้าง คันอื่นเป็นปุ่มเรียงข้างล่างพร้อมชื่อรุ่น
 */
export default function CarSelector({ cars, activeId, onSelect }) {
  return (
    <div className="car-select" role="group" aria-label="เลือกรถที่จะดู" style={{ '--others': Math.max(cars.length - 1, 1) }}>
      {cars.map((car) => {
        const show = showroomOf(car)
        const name = `${car.brand} ${car.model}`
        return (
          <button
            key={car.id}
            type="button"
            aria-pressed={car.id === activeId}
            aria-label={name}
            onClick={() => onSelect(car.id)}
            className="car-select-panel"
            data-faces={show?.faces}
            style={show ? { background: show.bg, color: show.ink } : undefined}
          >
            <span className="car-select-stage">
              {show
                ? <img src={show.image} alt="" className="car-select-car" />
                : <CarImage url={car.primaryImageUrl} alt="" className="h-full w-full" />}
            </span>
            <span className={`car-select-name ${show ? '' : 'bg-ink text-white'}`} aria-hidden="true">{car.model}</span>
          </button>
        )
      })}
    </div>
  )
}
