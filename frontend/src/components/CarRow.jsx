import { Link } from 'react-router-dom'
import CarImage from './CarImage'
import { showroomOf } from '../data/showroom'
import { CAR_TYPES, FUELS, TRANSMISSIONS, formatPrice } from '../utils/format'

// รถหนึ่งคันเป็นแถวกว้าง (หน้าแรก): ฉากสีเฉียงกับรูปรถด้านซ้าย ข้อมูลและราคาด้านขวา
export default function CarRow({ car }) {
  const show = showroomOf(car)
  const name = `${car.brand} ${car.model}`
  return (
    <Link to={`/cars/${car.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3.5 overflow-hidden bg-white pb-4.5 md:h-48 md:grid-cols-[44%_minmax(0,1fr)_auto] md:gap-x-8 md:pb-0">
      <span className="relative col-span-2 block h-52 overflow-hidden md:col-span-1 md:h-full md:overflow-visible">
        {show ? (
          <>
            <span aria-hidden="true" className="absolute inset-y-0 -left-15 right-0 max-md:-right-15 md:-skew-x-[11deg]" style={{ background: show.bg }} />
            <img src={show.image} alt={name} loading="lazy"
              className="absolute left-1/2 top-1/2 max-h-44 w-[84%] -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_12px_8px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:-translate-x-[45%] group-hover:scale-105 md:w-[62%]" />
          </>
        ) : (
          <CarImage url={car.primaryImageUrl} alt={name} className="h-full w-full" />
        )}
      </span>
      <div className="pl-4.5 md:pl-0">
        <h3 className="text-[1.375rem] font-bold leading-tight md:text-3xl">{name}</h3>
        <span className="mt-1 block font-display font-medium leading-normal text-muted">
          {CAR_TYPES[car.type]} ปี {car.year}<br />
          {car.seats} ที่นั่ง {TRANSMISSIONS[car.transmission]} {FUELS[car.fuelType]}
        </span>
      </div>
      <span className="pr-4.5 text-right font-display font-medium text-muted md:pr-8">
        <span className="block text-[2.125rem] font-bold italic leading-none tabular-nums text-ink md:text-5xl">{formatPrice(car.pricePerDay)}</span>
        ต่อวัน
      </span>
    </Link>
  )
}
