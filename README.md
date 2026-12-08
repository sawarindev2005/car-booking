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

ตารางและข้อมูลตัวอย่างสร้างอัตโนมัติด้วย Flyway ตอน backend เริ่มทำงาน

### รูปรถตัวอย่าง

รูปรถ 9 คันอยู่ที่ `seed-images/cars/` (จาก Wikimedia Commons ใบอนุญาต CC0/CC BY — เครดิตดูที่หน้า `/credits` ในเว็บ)
หลังรันระบบครั้งแรก (หรือหลัง `docker compose down -v`) ให้อัปโหลดเข้าระบบด้วย:

```powershell
./scripts/seed-images.ps1
```

รันซ้ำได้ ข้ามรถที่มีรูปอยู่แล้ว (ถ้าเปลี่ยนรหัสแอดมินแล้วให้ส่ง `-Password 'รหัสใหม่'`)

### บัญชีตัวอย่าง (เฉพาะ dev — ต้องเปลี่ยนก่อนใช้งานจริง)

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
./mvnw test    # 101 เทสต์ ใช้ Testcontainers (MySQL) จึงต้องเปิด Docker ไว้
```

ครอบคลุม: auth/JWT, การจอง (ซ้อนวัน, วันที่ไม่ถูกต้อง, ยกเลิก, concurrency, สถานะ), รูปภาพ, ชำระเงิน/สลิป, อีเมล, รีวิว, รายงาน

## กฎธุรกิจสำคัญ

- จองซ้อนวันไม่ได้ (เช็คเฉพาะ PENDING/CONFIRMED/ACTIVE) — ล็อกแถวรถด้วย `SELECT ... FOR UPDATE` ใน transaction เดียวกับการสร้างการจอง
- ราคารวม = จำนวนวัน × ราคาต่อวัน คำนวณที่ backend เท่านั้น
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
- `GET /api/cars` — กรอง `type, minPrice, maxPrice, seats, startDate, endDate, sort` + `page, size`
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

## หมายเหตุ

- **Flyway**: ห้ามแก้ไฟล์ migration เดิม ให้เพิ่มไฟล์ `V3__...sql` ใหม่เสมอ
- **ความลับ**: ค่าทั้งหมดอ่านจาก `.env` (ไม่ commit) — ห้ามใส่ secret ลงโค้ด
- **ไฟล์อัปโหลด** เก็บใน Docker volume `uploads_data` (รูปรถ `/uploads/cars/**` เป็น public, สลิปไม่เป็น public)
- **เลขบัญชีรับโอน**: ยังไม่ได้กำหนด ให้แก้ข้อความในหน้า `MyBookings` (ส่วนชำระเงิน) ให้ตรงกับบัญชีจริง
- **อีเมล**: ส่งแบบ async ถ้าส่งไม่สำเร็จจะบันทึก log เท่านั้น ไม่กระทบการจอง
- **รายงาน**: รายได้นับจากการจอง COMPLETED จัดกลุ่มตามเดือนของวันคืนรถ; รถยอดนิยมนับการจองที่ไม่ถูกยกเลิก
- ล้างข้อมูลทั้งหมดรวมฐานข้อมูล: `docker compose down -v`
