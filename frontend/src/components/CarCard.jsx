import { Link } from 'react-router-dom'
import CarImage from './CarImage'
import PlateBadge from './PlateBadge'
import { RatingSummary } from './StarRating'
import { CAR_TYPES, FUELS, TRANSMISSIONS, formatPrice } from '../utils/format'

// search = query string ที่จะแนบไปหน้ารายละเอียด (เช่น ?startDate=..&endDate=..) เพื่อไม่ให้วันที่หาย
export default function CarCard({ car, search = '' }) {
  return (
    <Link
      to={`/cars/${car.id}${search}`}
      className="panel group flex flex-col overflow-hidden transition-colors hover:border-road"
    >
      <CarImage url={car.primaryImageUrl} alt={`${car.brand} ${car.model}`} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg leading-tight group-hover:text-road">{car.brand} {car.model}</h3>
            <p className="text-sm text-muted">{CAR_TYPES[car.type]} ปี {car.year}</p>
          </div>
          <PlateBadge plate={car.plateNumber} />
        </div>
        <RatingSummary average={car.averageRating} count={car.reviewCount} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <li>{car.seats} ที่นั่ง</li>
          <li>{TRANSMISSIONS[car.transmission]}</li>
          <li>{FUELS[car.fuelType]}</li>
        </ul>
        <p className="mt-auto flex items-baseline gap-1 border-t border-line pt-3">
          <span className="font-display text-xl font-semibold">{formatPrice(car.pricePerDay)}</span>
          <span className="text-sm text-muted">ต่อวัน</span>
        </p>
      </div>
    </Link>
  )
}
