import { Link } from 'react-router-dom'
import CarImage from './CarImage'
import PlateBadge from './PlateBadge'
import { RatingSummary } from './StarRating'
import { CAR_TYPES, FUELS, TRANSMISSIONS, formatPrice } from '../utils/format'

const chip = 'rounded-full bg-paper px-2.5 py-1 text-xs text-muted'

// search = query string ที่จะแนบไปหน้ารายละเอียด (เช่น ?startDate=..&endDate=..) เพื่อไม่ให้วันที่หาย
export default function CarCard({ car, search = '' }) {
  return (
    <Link
      to={`/cars/${car.id}${search}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition-shadow hover:shadow-[0_12px_32px_-16px_rgba(15,107,107,0.45)]"
    >
      <CarImage url={car.primaryImageUrl} alt={`${car.brand} ${car.model}`} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg leading-tight">{car.brand} {car.model}</h3>
            <p className="mt-1 text-sm text-muted">{CAR_TYPES[car.type]} ปี {car.year}</p>
          </div>
          <PlateBadge plate={car.plateNumber} />
        </div>
        <RatingSummary average={car.averageRating} count={car.reviewCount} />
        <ul className="flex flex-wrap gap-2">
          <li className={chip}>{car.seats} ที่นั่ง</li>
          <li className={chip}>{TRANSMISSIONS[car.transmission]}</li>
          <li className={chip}>{FUELS[car.fuelType]}</li>
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          <p>
            <span className="price text-xl">{formatPrice(car.pricePerDay)}</span>
            <span className="block text-xs text-muted">ต่อวัน</span>
          </p>
          <span className="rounded-sm bg-forest px-4 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-forest-dark">เลือกคันนี้</span>
        </div>
      </div>
    </Link>
  )
}
