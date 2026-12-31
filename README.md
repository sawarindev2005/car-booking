# ระบบจองเช่ารถออนไลน์ (Car Rental Booking System)

React (Vite) + Tailwind · Spring Boot 3 (Java 21) · MySQL 8 · JWT · Docker Compose

## รันทั้งระบบ

```powershell
copy .env.example .env     # แล้วแก้ค่า password / JWT_SECRET ในไฟล์ .env
docker compose up --build
```

| บริการ | URL |
|---|---|
| เว็บไซต์ (frontend) | http://localhost:3000 |
| Backend API | http://localhost:8080 |
| MailHog (ดูอีเมลที่ระบบส่ง) | http://localhost:8025 |
| MySQL (ต่อด้วย DBeaver ฯลฯ) | localhost:3307 |

ตารางและข้อมูลตัวอย่างสร้างอัตโนมัติด้วย Flyway ตอน backend เริ่มทำงาน (ข้อมูลตัวอย่างไม่ถูกสร้างใน profile `prod`)

### รูปรถตัวอย่าง

รูปรถ 9 คันอยู่ที่ `seed-images/cars/` (จาก Wikimedia Commons ใบอนุญาต CC0/CC BY — เครดิตดูที่หน้า `/credits` ในเว็บ)
หลังรันระบบครั้งแรก (หรือหลัง `docker compose down -v`) ให้อัปโหลดเข้าระบบด้วย:

```powershell
./scripts/seed-images.ps1
```

รันซ้ำได้ ข้ามรถที่มีรูปอยู่แล้ว (ถ้าเปลี่ยนรหัสแอดมินแล้วให้ส่ง `-Password 'รหัสใหม่'`)

### บัญชีตัวอย่าง (เฉพาะโหมดเดโม)

สร้างจาก `db/seed` เมื่อไม่ได้ตั้ง profile — ถ้าตั้ง `SPRING_PROFILES_ACTIVE=prod` ใน `.env` จะได้แค่ตาราง ไม่มีบัญชีเหล่านี้

| บทบาท | อีเมล | รหัสผ่าน |
|---|---|---|
| ADMIN | admin@carbooking.com | Admin@1234 |
| USER | user1@example.com | User@1234 |
| USER | user2@example.com | User@1234 |

## รันตอนพัฒนา (ไม่ใช้ Docker สำหรับ backend/frontend)

```powershell
docker compose up -d mysql mailhog
cd backend ; ./mvnw spring-boot:run     # ต้องตั้ง env DB_*, JWT_SECRET (ดู .env.example)
cd frontend ; npm install ; npm run dev # http://localhost:5173 (proxy /api ไป :8080)
```

## รันเทสต์

```powershell
cd backend
./mvnw test    # 124 เทสต์ ใช้ Testcontainers (MySQL) จึงต้องเปิด Docker ไว้
```

ครอบคลุม: auth/JWT, การจอง (ซ้อนวัน, วันที่ไม่ถูกต้อง, จำนวนวันสูงสุด, โซนเวลา, ยกเลิก, concurrency, optimistic locking, สถานะ), รูปภาพ, ชำระเงิน/สลิป, อีเมล, รีวิว, รายงาน, profile prod ไม่มีบัญชีตัวอย่าง

## กฎธุรกิจสำคัญ

- จองซ้อนวันไม่ได้ (เช็คเฉพาะ PENDING/CONFIRMED/ACTIVE) — ล็อกแถวรถด้วย `SELECT ... FOR UPDATE` ใน transaction เดียวกับการสร้างการจอง
- ราคารวม = จำนวนวัน × ราคาต่อวัน คำนวณที่ backend เท่านั้น
- เช่าได้ครั้งละไม่เกิน 30 วัน จองล่วงหน้าได้ไม่เกิน 365 วัน และ "วันนี้" นับตามเวลาไทย (ตั้งค่าได้ ดู `.env.example`)
- สถานะ: PENDING → CONFIRMED → ACTIVE → COMPLETED (ยกเลิกได้จาก PENDING/CONFIRMED)
- รถสถานะ MAINTENANCE จองไม่ได้
- รีวิวได้เฉพาะการจองของตัวเองที่ COMPLETED และครั้งเดียวต่อการจอง
- แอดมินอนุมัติสลิป → การจองเป็น CONFIRMED อัตโนมัติ
- สลิปไม่เป็นสาธารณะ ดูได้เฉพาะเจ้าของ/แอดมินผ่าน `GET /api/payments/{id}/slip`

## API (ย่อ)

ทุก endpoint ยกเว้นที่ระบุว่า public ต้องส่ง `Authorization: Bearer <token>`

**Auth / ผู้ใช้**
- `POST /api/auth/register`, `POST /api/auth/login` (public)
- `GET /api/users/me`, `PUT /api/users/me`

**รถ (public)**
- `GET /api/cars` — กรอง `type, minPrice, maxPrice, seats, startDate, endDate, withPhoto, sort` + `page, size`
- `GET /api/cars/{id}`, `GET /api/cars/{id}/availability`, `GET /api/cars/{id}/reviews`

**การจอง / ชำระเงิน / รีวิว**
- `POST /api/bookings`, `GET /api/bookings/my`, `GET /api/bookings/{id}`, `PATCH /api/bookings/{id}/cancel`
- `POST /api/bookings/{id}/payment` (multipart ฟิลด์ `slip`), `GET /api/payments/{id}/slip`
- `POST /api/bookings/{id}/review`

**แอดมิน** (`/api/admin/**` เฉพาะ ADMIN)
- รถ: `POST/PUT/DELETE /api/admin/cars[/{id}]`, รูป: `POST /api/admin/cars/{id}/images` (ฟิลด์ `files`), `PUT .../images/{imageId}/primary`, `DELETE .../images/{imageId}`
- การจอง: `GET /api/admin/bookings`, `PATCH /api/admin/bookings/{id}/status`, `GET /api/admin/dashboard`
- ชำระเงิน: `GET /api/admin/payments`, `PATCH /api/admin/payments/{id}/approve|reject`
- รายงาน: `GET /api/admin/reports/revenue?year=`, `GET /api/admin/reports/popular-cars?limit=`
- ผู้ใช้: `GET /api/admin/users?keyword=`

ข้อผิดพลาดทุกกรณีตอบเป็น JSON รูปแบบเดียวกัน (`timestamp`, `status`, `error`, `message`, `path` และ `fieldErrors` เฉพาะกรณีข้อมูลที่ส่งมาไม่ผ่านการตรวจ)

## Security notes

โปรเจกต์นี้ทำเป็นผลงาน (portfolio) ส่วนนี้สรุปว่าป้องกันอะไรไว้แล้ว และถ้าขึ้นใช้งานจริงยังต้องทำอะไรเพิ่ม

### ป้องกันไว้แล้ว

| เรื่อง | วิธีที่ใช้ | อยู่ที่ |
|---|---|---|
| ยืนยันตัวตน | JWT (HMAC, secret ≥ 32 ตัวอักษรจาก env), BCrypt, ข้อความ error เดียวกันทั้งไม่พบอีเมลและรหัสผิด | `security/`, `AuthService` |
| สิทธิ์ | `/api/admin/**` เฉพาะ ADMIN; โหลดผู้ใช้จาก DB ทุก request ทำให้เปลี่ยน role หรือลบผู้ใช้แล้วมีผลทันที; role ไม่รับจาก client | `SecurityConfig`, `JwtAuthFilter` |
| IDOR | การจอง/สลิป/รีวิวของคนอื่นตอบ 404 (ไม่บอกว่ามีอยู่จริง) | `BookingService`, `PaymentService` |
| อัปโหลดไฟล์ | ตรวจชนิดจาก magic bytes, จำกัด 5MB, ตั้งชื่อเป็น UUID, กัน path traversal, สลิปไม่เป็นไฟล์สาธารณะ | `FileStorageService` |
| ราคา | คำนวณที่ backend เท่านั้น ไม่รับยอดเงินจาก client | `BookingService`, `PaymentService` |
| จองซ้อน | ล็อกแถวรถ `SELECT ... FOR UPDATE` ใน transaction เดียวกับการสร้างการจอง | `CarRepository.findByIdForUpdate` |
| แก้ข้อมูลพร้อมกัน | `@Version` (optimistic locking) บน booking/payment เช่น ลูกค้ายกเลิกขณะแอดมินอนุมัติสลิป ฝั่งที่บันทึกทีหลังได้ 409 แทนที่จะเขียนทับเงียบ ๆ | `Booking`, `Payment`, `V3__optimistic_locking.sql` |
| จองกันรถไว้นานเกิน | เช่าได้ครั้งละไม่เกิน 30 วัน และจองล่วงหน้าได้ไม่เกิน 365 วัน (ตั้งค่าได้ด้วย `BOOKING_MAX_*`) | `BookingPolicy` |
| "วันนี้" ตรงกับร้าน | ใช้ `Clock` โซน `Asia/Bangkok` (ตั้งได้ด้วย `APP_TIMEZONE`) แทน `LocalDate.now()` เพราะคอนเทนเนอร์มักเป็น UTC ช่วง 00:00–07:00 ของไทยจะได้วันของเมื่อวาน | `TimeConfig`, `BookingPolicy` |
| บัญชีตัวอย่าง | อยู่ใน `db/seed` ซึ่ง profile `prod` ไม่โหลด แอดมินรหัส `Admin@1234` จึงมีแค่ในโหมดเดโม | `application.yml`, `ProdProfileSeedTest` |
| Security headers | CSP (`script-src 'self'` ห้าม inline script), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` | `frontend/security-headers.conf` |
| Error | ข้อมูลซ้ำหรือชนกันตอบ 409 ไม่ใช่ 500 และไม่ส่งรายละเอียด SQL กลับไป | `GlobalExceptionHandler` |

### ข้อจำกัดที่รู้อยู่ (ถ้าจะใช้งานจริงควรทำเพิ่ม)

- **Rate limiting**: login/register ยังไม่จำกัดจำนวนครั้ง จึงยังเดารหัสแบบ brute-force ได้ ควรใส่ `limit_req` ที่ nginx หรือ Bucket4j ต่อ IP/อีเมล
- **ที่เก็บ token**: JWT อยู่ใน `localStorage` อายุ 24 ชม. (มี CSP ช่วยลดความเสี่ยง XSS แล้ว) ทางที่ปลอดภัยกว่าคือ cookie แบบ `HttpOnly` + `SameSite` คู่กับ refresh token อายุสั้น
- **เพิกถอน token**: logout แค่ลบ token ฝั่ง client ถ้าต้องการเตะผู้ใช้ออกทันที ให้เพิ่ม `tokenVersion` ใน user แล้วตรวจใน `JwtAuthFilter`
- **นโยบายรหัสผ่าน**: ตรวจแค่ความยาว 8–72 ตัว ยังไม่เช็กรหัสที่ใช้บ่อยหรือรหัสที่เคยรั่ว
- **Infra**: MySQL/MailHog เปิดพอร์ตออกเครื่องเพื่อสะดวกตอน dev, คอนเทนเนอร์รันเป็น root, การเชื่อมต่อ DB ไม่ใช้ TLS ถ้าขึ้นจริงควร bind ที่ `127.0.0.1` เอา MailHog ออก ใช้ user ที่ไม่ใช่ root และเปิด TLS
- **ไฟล์กับ transaction**: ถ้า DB rollback หลังเขียนหรือลบไฟล์ อาจเหลือไฟล์กำพร้าหรือไฟล์หายได้ ควรย้ายการลบไฟล์ไปไว้หลัง commit

## หมายเหตุ

- **Flyway**: ห้ามแก้ไฟล์ migration เดิม ให้เพิ่มไฟล์เวอร์ชันถัดไป (`V4__...sql`) ใหม่เสมอ — schema อยู่ `db/migration`, ข้อมูลเดโมอยู่ `db/seed` (เลขเวอร์ชันต้องไม่ซ้ำกันข้ามสองโฟลเดอร์)
- **ความลับ**: ค่าทั้งหมดอ่านจาก `.env` (ไม่ commit) — ห้ามใส่ secret ลงโค้ด
- **ไฟล์อัปโหลด** เก็บใน Docker volume `uploads_data` (รูปรถ `/uploads/cars/**` เป็น public, สลิปไม่เป็น public)
- **เลขบัญชีรับโอน**: ยังไม่ได้กำหนด ให้แก้ข้อความในหน้า `MyBookings` (ส่วนชำระเงิน) ให้ตรงกับบัญชีจริง
- **รูปรถบนหน้าแรก**: ใช้รูปตัดพื้นหลังใน `frontend/src/assets/cars/` จับคู่ตามยี่ห้อ/รุ่นใน `frontend/src/data/showroom.js` รถที่ไม่มีในรายการจะใช้รูปที่แอดมินอัปโหลด
- **อีเมล**: ส่งแบบ async ถ้าส่งไม่สำเร็จจะบันทึก log เท่านั้น ไม่กระทบการจอง
- **รายงาน**: รายได้นับจากการจอง COMPLETED จัดกลุ่มตามเดือนของวันคืนรถ; รถยอดนิยมนับการจองที่ไม่ถูกยกเลิก
- ล้างข้อมูลทั้งหมดรวมฐานข้อมูล: `docker compose down -v`
