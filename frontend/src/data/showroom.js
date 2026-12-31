// รูปรถตัดพื้นหลัง + สีฉากหลังที่เข้ากับสีรถ (ใช้ในหน้าแรกและการ์ดรถ)
// จับคู่ด้วย "ยี่ห้อ รุ่น" — รถที่ไม่มีในนี้ (เช่น แอดมินเพิ่มทีหลัง) จะใช้รูปที่อัปโหลดตามปกติ
// เพิ่มรถใหม่: วางไฟล์ .webp พื้นหลังโปร่งใสใน assets/cars/ แล้วเพิ่มหนึ่งบรรทัดด้านล่าง
const files = import.meta.glob('../assets/cars/*.webp', { eager: true, query: '?url', import: 'default' })

// bg = สีฉากหลัง, ink = สีตัวอักษรบนฉากหลัง, faces = ทิศที่หน้ารถหันไป (ใช้เลือกว่าจะซูมด้านไหน)
const CARS = {
  'toyota yaris': { file: 'toyota-yaris', bg: '#c3c9cc', ink: '#16191b', faces: 'right' },
  'honda city': { file: 'honda-city', bg: '#2f6f8f', ink: '#ffffff', faces: 'left' },
  'toyota camry': { file: 'toyota-camry', bg: '#d5d3c8', ink: '#16191b', faces: 'left' },
  'honda cr-v': { file: 'honda-cr-v', bg: '#3b5167', ink: '#ffffff', faces: 'right' },
  'mazda cx-5': { file: 'mazda-cx-5', bg: '#b0121d', ink: '#ffffff', faces: 'right' },
  'toyota hilux revo': { file: 'toyota-hilux-revo', bg: '#f0a07f', ink: '#2b130b', faces: 'left' },
  'toyota alphard': { file: 'toyota-alphard', bg: '#80624d', ink: '#ffffff', faces: 'right' },
  'tesla model 3': { file: 'tesla-model-3', bg: '#8e1322', ink: '#ffffff', faces: 'right' },
  'suzuki swift': { file: 'suzuki-swift', bg: '#b9a06a', ink: '#16191b', faces: 'right' },
}

export function showroomOf(car) {
  const c = CARS[`${car.brand} ${car.model}`.trim().toLowerCase()]
  return c ? { ...c, image: files[`../assets/cars/${c.file}.webp`] } : null
}
