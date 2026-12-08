# คู่มืออ่านโครงสร้าง Backend (Spring Boot)

เอกสารนี้เขียนไว้ให้ **อ่านเพื่อทำความเข้าใจโค้ด** สำหรับคนที่คุ้นกับ Express.js + MySQL แล้วมาเริ่มเรียน Java/Spring Boot
ตัวอย่างโค้ดทุกอันในนี้ดึงมาจากไฟล์จริงในโปรเจกต์ เปิดไฟล์ตามไปอ่านคู่กันได้เลย

> ถ้าอยากรู้แค่วิธีรันระบบและรายการ API ดูที่ [README.md ของโปรเจกต์](../README.md)

---

## 1. ภาพรวม: request หนึ่งอันเดินทางยังไง

ใน Express เรามักเขียน route แล้วใส่ logic + query DB ไว้ที่เดียวกัน แต่ Spring Boot นิยมแยกเป็น "ชั้น" (layer) แต่ละชั้นทำหน้าที่เดียว

```
Frontend (React)
   │  POST /api/bookings  { "carId": 8, "startDate": "...", "endDate": "..." }
   ▼
[ security ]    JwtAuthFilter อ่าน token → รู้ว่าใครเรียก      (เหมือน auth middleware)
   ▼
[ controller ]  รับ request, แปลง JSON เป็น DTO, ตรวจ @Valid    (เหมือน route handler)
   ▼
[ service ]     กฎธุรกิจทั้งหมด (เช็กวันซ้อน, คิดราคา, ...)      (logic หลักอยู่ที่นี่)
   ▼
[ repository ]  คุยกับฐานข้อมูล (select / insert / update)      (เหมือน query ใน knex/sequelize)
   ▼
[ entity ]      คลาสที่ "แทนแถวในตาราง" (Booking = ตาราง bookings)
   ▼
MySQL
```

ขาตอบกลับ: service ได้ผลลัพธ์ → แปลงเป็น **DTO ตอบกลับ** → controller ส่ง JSON ให้ frontend
ถ้าตรงไหนโยน exception → `GlobalExceptionHandler` จับแล้วแปลงเป็น JSON error รูปแบบเดียวกันทั้งระบบ

**กฎจำง่าย ๆ:** controller ไม่แตะ database โดยตรง (ในโปรเจกต์นี้ไม่มี controller ไหน import repository เลย), service ไม่รู้เรื่อง HTTP

---

## 2. แผนผังโฟลเดอร์

```
backend/
├── pom.xml                      รายการ dependency (เหมือน package.json)
├── mvnw / mvnw.cmd              Maven Wrapper — สั่ง build/test โดยไม่ต้องติดตั้ง Maven เอง
├── Dockerfile                   สูตร build image ของ backend (2 stage: build แล้วรันด้วย JRE เล็ก)
└── src/
    ├── main/
    │   ├── java/com/example/carbooking/
    │   │   ├── CarBookingApplication.java   จุดเริ่มโปรแกรม (เหมือน app.listen)
    │   │   ├── controller/   รับ-ส่ง HTTP
    │   │   ├── dto/          รูปแบบข้อมูลที่รับเข้า/ส่งออกทาง API
    │   │   ├── entity/       คลาสที่แทนตารางในฐานข้อมูล
    │   │   ├── repository/   คุยกับฐานข้อมูล
    │   │   ├── service/      กฎธุรกิจ
    │   │   ├── security/     JWT และตัวระบุตัวตนผู้ใช้
    │   │   ├── exception/    exception + ตัวจัดการ error
    │   │   └── config/       ตั้งค่า Spring (security, CORS, async, ไฟล์)
    │   └── resources/
    │       ├── application.yml              ค่าตั้งต้น (อ่านจาก environment variable)
    │       └── db/migration/                สคริปต์สร้างตาราง/ข้อมูลตัวอย่าง (Flyway)
    └── test/java/com/example/carbooking/    เทสต์
```

ชื่อ `com.example.carbooking` คือ **package** (เหมือนโฟลเดอร์ซ้อนกันเพื่อกันชื่อชนกัน) ไม่ต้องคิดมาก แค่รู้ว่าโค้ดทั้งหมดอยู่ใต้ชื่อนี้

---

## 3. แต่ละโฟลเดอร์ทำหน้าที่อะไร

### 3.1 `controller/` — ประตูหน้าบ้าน

หน้าที่: **รับ HTTP request → ส่งต่อให้ service → ส่งผลลัพธ์กลับ** เท่านั้น ไม่มีกฎธุรกิจ

```java
@RestController                       // บอก Spring ว่าคลาสนี้รับ HTTP และตอบเป็น JSON
@RequestMapping("/api/bookings")      // prefix ของทุก endpoint ในคลาสนี้
public class BookingController {
    private final BookingService bookingService;   // ขอ service มาใช้ (ดูหัวข้อ Dependency Injection)

    @PostMapping                      // POST /api/bookings
    @ResponseStatus(HttpStatus.CREATED)           // ตอบ 201
    public BookingResponse create(@AuthenticationPrincipal AuthUser user,   // ผู้ที่ล็อกอินอยู่ (มาจาก JWT)
                                  @Valid @RequestBody BookingRequest req) { // JSON body → DTO + ตรวจข้อมูล
        return bookingService.create(user.id(), req);
    }

    @PatchMapping("/{id}/cancel")     // PATCH /api/bookings/5/cancel
    public BookingResponse cancel(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) { ... }
}
```

| annotation | ความหมาย | เทียบ Express |
|---|---|---|
| `@GetMapping("/x")`, `@PostMapping` ... | ผูก method กับ HTTP verb + path | `router.get('/x', ...)` |
| `@PathVariable Long id` | ค่าใน path `/{id}` | `req.params.id` |
| `@RequestParam` | query string `?page=1` | `req.query.page` |
| `@RequestBody` | JSON body → object | `req.body` |
| `@Valid` | สั่งให้ตรวจ validation ของ DTO | middleware ตรวจ body (เช่น joi) |
| `@AuthenticationPrincipal` | ผู้ใช้ที่ล็อกอิน | `req.user` |

ไฟล์ในโฟลเดอร์: `Auth`, `Car`, `Booking`, `User`, `Payment`, `Review` + ชุด `Admin*` (Car, Booking, Payment, Report) ที่ path ขึ้นต้น `/api/admin/**` ซึ่งเฉพาะ ADMIN เข้าได้

### 3.2 `dto/` — "ใบสั่งซื้อ" และ "ใบเสร็จ" ของ API

**DTO = Data Transfer Object** คือคลาสเล็ก ๆ ที่ใช้ *เฉพาะการรับ-ส่งข้อมูลผ่าน API* ไม่ได้เป็นตารางและไม่มี logic

แบ่งเป็น 2 แบบ ดูจากชื่อ:

| แบบ | ทิศทาง | ตัวอย่าง |
|---|---|---|
| `XxxRequest` | frontend → backend | `BookingRequest`, `LoginRequest`, `CarRequest` |
| `XxxResponse` | backend → frontend | `BookingResponse`, `CarResponse`, `UserResponse` |

```java
// ตัวที่รับเข้า: มีแค่ 3 ฟิลด์ที่ client "ควรเป็นคนบอก"
public record BookingRequest(@NotNull Long carId, @NotNull LocalDate startDate, @NotNull LocalDate endDate) {}
//                                 ↑ ไม่มี totalPrice! — ราคาคำนวณที่ backend เท่านั้น กันคนแอบส่งราคาถูกมา
```

**ทำไมไม่ส่ง Entity ตรง ๆ แล้วใช้ DTO แทน?**

1. **ความปลอดภัย** — `User` entity มี `passwordHash`; ถ้าส่ง entity ออกไปตรง ๆ จะหลุดไปด้วย แต่ `UserResponse` เลือกใส่เฉพาะที่ควรโชว์
2. **กันคนยัดข้อมูลที่ไม่ควรแก้** — ถ้ารับ entity เข้ามา คนส่ง `"status": "CONFIRMED"` หรือ `"totalPrice": 1` มาเองได้ (เรียกว่า mass assignment) DTO รับเฉพาะฟิลด์ที่เราอนุญาต
3. **รูปแบบ API ไม่ผูกกับโครงสร้างตาราง** — เปลี่ยนตารางได้โดย API ไม่เปลี่ยน และ response รวมข้อมูลจากหลายตารางได้ (เช่น `BookingResponse` รวมชื่อรถ ชื่อผู้จอง สถานะสลิป ในก้อนเดียว)
4. **กัน error จาก lazy loading** ของ JPA เวลา serialize entity ที่ผูกกันเป็นวง

**`record` คืออะไร:** ชนิดคลาสของ Java ที่ประกาศฟิลด์ในวงเล็บเดียว ได้ constructor/getter ให้เอง และแก้ค่าไม่ได้ (immutable) เหมาะกับ DTO มาก
เรียกอ่านค่าด้วย `req.carId()` (ไม่ใช่ `getCarId()`)

**Bean Validation** — ใส่ annotation บนฟิลด์ แล้วตรวจให้อัตโนมัติเมื่อ controller มี `@Valid`:

```java
public record CarRequest(
        @NotBlank @Size(max = 50) String brand,     // ห้ามว่าง ยาวไม่เกิน 50
        @NotNull @Min(1990) @Max(2100) Integer year,
        @NotNull @DecimalMin("0.01") BigDecimal pricePerDay, ...
```

ถ้าไม่ผ่านจะตอบ 400 พร้อมบอกว่าฟิลด์ไหนผิด (ดู `exception/`)

DTO ที่มีเมธอด `from(...)` (เช่น `BookingResponse.from(booking, payment, reviewed)`) คือจุดที่ **แปลง Entity → DTO** อยู่ที่เดียว แก้รูปแบบ response ที่นี่ที่เดียว

อีกอย่างที่อยู่ในโฟลเดอร์นี้: `BookingEmailEvent` (ไม่ได้รับ-ส่งทาง HTTP แต่เป็นก้อนข้อมูลที่ส่งจาก `BookingService` ไปให้ `EmailService` — ดูหัวข้อ 5.4), `PageResponse` (กรอบสำหรับข้อมูลแบบแบ่งหน้า), `ErrorResponse` (รูปแบบ error)

### 3.3 `entity/` — ตารางในฐานข้อมูล แต่เป็นคลาส Java

**Entity = คลาสที่ "แทนหนึ่งแถว" ของตาราง** Spring Data JPA/Hibernate (ORM ตัวหนึ่ง คล้าย Sequelize/TypeORM) แปลงไปมาระหว่างคลาสกับตารางให้

```java
@Entity                         // คลาสนี้คือตาราง
@Table(name = "bookings")       // ชื่อตารางจริง
public class Booking {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)   // primary key, auto increment
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)      // หลาย booking → 1 user
    @JoinColumn(name = "user_id")                              // คอลัมน์ foreign key
    private User user;

    @Column(name = "start_date", nullable = false)             // ชื่อคอลัมน์ (snake_case ใน DB)
    private LocalDate startDate;                               // ชื่อฟิลด์ (camelCase ใน Java)

    @Enumerated(EnumType.STRING)                               // เก็บ enum เป็นข้อความ 'PENDING' ไม่ใช่เลข
    private BookingStatus status = BookingStatus.PENDING;
```

- ความสัมพันธ์: `@ManyToOne`, `@OneToMany` แทน foreign key
- `FetchType.LAZY` = ยังไม่ดึง `user` จนกว่าจะเรียกใช้จริง (ประหยัด query) — เป็นต้นเหตุของปัญหา N+1 ที่แก้ด้วย `@EntityGraph` ใน repository
- Entity **ไม่ควรออกไปถึง frontend** ให้แปลงเป็น DTO ก่อนเสมอ

**Enum** ที่อยู่ในโฟลเดอร์นี้ (`BookingStatus`, `CarStatus`, `CarType`, `Role`, ...) คือชุดค่าคงที่ เช่น `PENDING, CONFIRMED, ACTIVE, COMPLETED, CANCELLED`
และ enum เขียน logic ได้ด้วย เช่นกฎ "สถานะไหนไปต่อสถานะไหนได้" อยู่ใน `BookingStatus.canTransitionTo(...)`:

```java
case PENDING -> next == CONFIRMED || next == CANCELLED;   // ห้ามข้ามขั้น
case ACTIVE  -> next == COMPLETED;
```

### 3.4 `repository/` — ตัวคุยกับฐานข้อมูล

เขียนแค่ **interface** แล้ว Spring สร้างโค้ดจริงให้เอง ไม่ต้องเขียน SQL สำหรับงานพื้นฐาน

```java
public interface BookingRepository extends JpaRepository<Booking, Long> {
    // extends JpaRepository → ได้ findById, findAll, save, delete, count ... ฟรี

    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);
    // ↑ Spring อ่าน "ชื่อเมธอด" แล้วสร้าง SQL เอง: WHERE user_id = ? ORDER BY created_at DESC

    @Query("select count(b) from Booking b where b.car.id = :carId and b.status in :statuses "
         + "and b.startDate < :end and b.endDate > :start")
    long countOverlapping(...);
    // ↑ ถ้าชื่อเมธอดไม่พอ ก็เขียน query เอง (เป็น JPQL: ใช้ชื่อคลาส/ฟิลด์ Java ไม่ใช่ชื่อตาราง/คอลัมน์)
}
```

- `@EntityGraph(attributePaths = {"car", "user"})` = บอกให้ดึง car และ user มาใน query เดียว (JOIN) ป้องกันปัญหา N+1 (ดึงรายการ 100 อันแล้วยิง query เพิ่ม 200 ครั้ง)
- `CarSpecifications` = ชุดตัวสร้างเงื่อนไข WHERE ที่ **ต่อกันได้** ใช้กับหน้าค้นหารถ: ผู้ใช้เลือกกรองอะไรก็ต่อเงื่อนไขนั้น (ประเภท, ราคา, ที่นั่ง, รถว่างตามวัน) คล้ายการต่อ `.where()` ใน knex
- เมธอดแบบ `@Lock(PESSIMISTIC_WRITE)` ใน `CarRepository.findByIdForUpdate` คือ `SELECT ... FOR UPDATE` (ล็อกแถว) — เหตุผลอยู่ในหัวข้อ 5.1

### 3.5 `service/` — สมองของระบบ (กฎธุรกิจ)

**ที่นี่คือที่ที่ logic จริงอยู่** อ่านโฟลเดอร์นี้โฟลเดอร์เดียวก็เข้าใจว่าระบบทำอะไรได้

| ไฟล์ | ทำอะไร |
|---|---|
| `BookingService` | สร้าง/ยกเลิกการจอง, เช็กวันซ้อน, คิดราคา, เปลี่ยนสถานะ |
| `CarService` | ค้นหา/กรองรถ, เพิ่ม-แก้-ลบรถ, ดึงคะแนนรีวิวมาแนบ |
| `CarImageService` | เพิ่ม/ลบรูปรถ, ตั้งรูปหลัก (สูงสุด 10 รูป) |
| `PaymentService` | รับสลิป, แอดมินอนุมัติ/ปฏิเสธ (อนุมัติ → การจองเป็น CONFIRMED) |
| `ReviewService` | รีวิว (เฉพาะการจองของตัวเองที่เสร็จแล้ว และครั้งเดียว) |
| `ReportService` / `DashboardService` | สรุปรายได้รายเดือน, รถยอดนิยม, ตัวเลขหน้าแรกแอดมิน |
| `AuthService` / `UserService` | สมัคร/ล็อกอิน, โปรไฟล์ |
| `FileStorageService` | เก็บไฟล์อัปโหลดลงดิสก์ (ตรวจชนิดไฟล์จากไบต์แรก ไม่เชื่อนามสกุล) |
| `EmailService` | ส่งอีเมลแจ้งผู้จอง |

```java
@Service                    // บอก Spring ว่าเป็น service (สร้าง instance ให้เอง 1 ตัว)
public class BookingService {
    @Transactional          // ทั้งเมธอดคือ transaction เดียว: สำเร็จ = commit ทั้งหมด, error = rollback ทั้งหมด
    public BookingResponse create(Long userId, BookingRequest req) { ... }

    @Transactional(readOnly = true)   // อ่านอย่างเดียว (เร็วกว่าและปลอดภัยกว่า)
    public List<BookingResponse> myBookings(Long userId) { ... }
```

**`@Transactional`** สำคัญมาก: ถ้าในเมธอดมีหลายขั้น (เช็ก → บันทึก → ...) แล้วขั้นหลังพัง ขั้นก่อนหน้าจะถูกย้อนกลับให้ทั้งหมด

### 3.6 `security/` — ใครเป็นใคร

- `JwtService` — สร้าง token ตอนล็อกอิน และตรวจ token ตอนเรียก API (ใช้ secret จาก env ต้องยาว ≥ 32 ตัวอักษร ไม่งั้นแอปไม่ยอมสตาร์ท)
- `JwtAuthFilter` — **filter ที่ทำงานก่อนทุก request** (เหมือน auth middleware): อ่าน `Authorization: Bearer <token>` → ถอด user id → โหลดผู้ใช้จาก DB → บอก Spring ว่า "คนนี้ล็อกอินอยู่ role นี้" โหลดจาก DB ทุกครั้งเพื่อให้ role ที่เปลี่ยนมีผลทันที
- `AuthUser` — ก้อนข้อมูลผู้ใช้ที่ล็อกอิน (id, email, role) ที่ controller รับด้วย `@AuthenticationPrincipal`

token ที่ไม่ถูกต้อง = ปล่อยผ่านเหมือนไม่ได้ล็อกอิน แล้วด่านถัดไป (`SecurityConfig`) จะตอบ 401 เอง

### 3.7 `exception/` — จัดการ error ให้เป็นระเบียบ

เวลา business rule ไม่ผ่าน เราไม่ return error code เอง แต่ **โยน exception** ที่มี HTTP status ติดมา:

```java
throw new ConflictException("รถคันนี้ถูกจองแล้วในช่วงวันที่เลือก");   // → 409
throw new NotFoundException("ไม่พบการจอง");                          // → 404
```

| exception | HTTP | ใช้เมื่อ |
|---|---|---|
| `BadRequestException` | 400 | ข้อมูลที่ส่งมาไม่ถูกต้อง |
| `UnauthorizedException` | 401 | ยังไม่ล็อกอิน / รหัสผ่านผิด |
| `ForbiddenException` | 403 | ล็อกอินแล้วแต่ไม่มีสิทธิ์ (ตอนนี้ยังไม่มี service ไหนโยน เพราะการกั้นสิทธิ์ ADMIN ทำที่ `SecurityConfig` ส่วนการเข้าถึงข้อมูลของคนอื่นตอบ 404 แทน เพื่อไม่เปิดเผยว่ามีข้อมูลนั้นอยู่) |
| `NotFoundException` | 404 | ไม่พบข้อมูล |
| `ConflictException` | 409 | ขัดกับสถานะปัจจุบัน (จองซ้อน, เปลี่ยนสถานะข้ามขั้น) |

ทั้งหมดสืบทอดจาก `ApiException` (มี status ติดตัว)

`GlobalExceptionHandler` (`@RestControllerAdvice`) **ดักทุก exception แล้วแปลงเป็น JSON รูปแบบเดียว** (เหมือน error middleware ท้ายสุดของ Express):

```json
{ "timestamp": "...", "status": 409, "error": "Conflict",
  "message": "รถคันนี้ถูกจองแล้วในช่วงวันที่เลือก", "path": "/api/bookings",
  "fieldErrors": { "carId": "..." } }      // fieldErrors มีเฉพาะกรณี validation ไม่ผ่าน
```

ข้อดี: frontend เขียนตัวจัดการ error ครั้งเดียวใช้ได้ทุกหน้า และ error ที่เราไม่คาดคิด (500) จะไม่เผย stack trace ออกไป

### 3.8 `config/` — การตั้งค่าของ Spring

| ไฟล์ | ทำอะไร |
|---|---|
| `SecurityConfig` | **กำหนดว่า URL ไหนใครเข้าได้**: `/api/auth/**` ทุกคน, `GET /api/cars/**` ทุกคน, `/api/admin/**` เฉพาะ ADMIN, ที่เหลือต้องล็อกอิน + ตั้ง CORS, ปิด session (stateless), เข้ารหัสรหัสผ่านด้วย BCrypt |
| `WebConfig` | เสิร์ฟรูปรถที่ `/uploads/cars/**` เป็นไฟล์สาธารณะ (สลิปโอนเงินไม่อยู่ตรงนี้) |
| `AsyncConfig` | เปิดใช้ `@Async` (สำหรับส่งอีเมลเบื้องหลัง) |

### 3.9 `resources/`

- **`application.yml`** — ค่าตั้งต้นทั้งหมด (พอร์ต, DB, JWT, อีเมล, ขนาดไฟล์) **ค่าลับอ่านจาก environment variable** เช่น `${DB_PASSWORD}` ไม่ hardcode ในโค้ด (ค่าจริงอยู่ในไฟล์ `.env` ที่ root ซึ่งไม่ถูก commit)
- **`db/migration/`** — สคริปต์ SQL ที่ **Flyway** รันให้อัตโนมัติตอนแอปเริ่ม เรียงตามเลขเวอร์ชัน
  - `V1__init_schema.sql` สร้างตารางทั้ง 6 + index
  - `V2__seed_data.sql` ข้อมูลตัวอย่าง (แอดมิน, ผู้ใช้, รถ)
  - ⚠️ **ห้ามแก้ไฟล์เก่าที่รันไปแล้ว** (Flyway จะฟ้อง checksum ไม่ตรง) ถ้าจะเปลี่ยน schema ให้เพิ่มไฟล์ใหม่ เช่น `V3__add_xxx.sql`
  - `ddl-auto: validate` ใน application.yml แปลว่า Hibernate **ไม่สร้าง/แก้ตารางเอง** แค่ตรวจว่า entity ตรงกับตาราง ถ้าไม่ตรงแอปจะไม่ยอมสตาร์ท

### 3.10 `test/` — เทสต์

- `IntegrationTestBase` สตาร์ท **MySQL จริงใน Docker ด้วย Testcontainers** (ต้องเปิด Docker ไว้) แล้วให้ Flyway สร้างตารางให้ ทดสอบกับฐานข้อมูลจริง ไม่ใช่ของปลอม
- `ApiTestBase` ตัวช่วยยิง API ใน test (MockMvc)
- ไฟล์ที่น่าอ่านที่สุดคือ `BookingServiceIntegrationTest` — มี test กฎธุรกิจครบ (จองซ้อน, วันที่ผิด, ยกเลิก, สถานะ, **จองพร้อมกัน 8 thread**) อ่านแล้วเข้าใจกฎของระบบไวกว่าอ่านโค้ดหลัก

---

## 4. คำศัพท์ Spring ที่เจอบ่อย

**Dependency Injection (DI)** — คลาสไม่ `new` สิ่งที่ตัวเองต้องใช้ แต่ประกาศใน constructor แล้ว Spring หามาใส่ให้

```java
public BookingController(BookingService bookingService) {   // Spring ใส่ BookingService ให้เอง
    this.bookingService = bookingService;
}
```

คลาสที่ติด `@Service`, `@Component`, `@RestController`, `@Configuration` ฯลฯ เรียกว่า **bean** ที่ Spring สร้างและดูแลให้ (เริ่มต้นมี instance เดียวใช้ทั้งแอป) ข้อดีคือสลับของปลอมตอนเทสต์ได้ง่าย (เช่น mock ตัวส่งอีเมล)

**`Optional`** — กล่องที่อาจว่าง แทนการ return `null`:
`repo.findById(id).orElseThrow(() -> new NotFoundException("..."))` อ่านว่า "ถ้าหาไม่เจอให้โยน 404"

**`@Value("${app.jwt.secret}")`** — ดึงค่าจาก application.yml (ซึ่งมาจาก env อีกที)

**Stream / lambda** — `list.stream().map(...).toList()` คล้าย `array.map(...)` ใน JS และ `x -> x.getId()` คือ arrow function

---

## 5. ตัวอย่างลงลึก: "จองรถ" ทำงานยังไงตั้งแต่ต้นจนจบ

ไฟล์หลักคือ `service/BookingService.java` เมธอด `create`:

```java
@Transactional
public BookingResponse create(Long userId, BookingRequest req) {
    validateDates(req.startDate(), req.endDate());                        // ① วันที่ถูกต้องไหม
    Car car = carRepository.findByIdForUpdate(req.carId())                // ② ล็อกแถวรถ
            .orElseThrow(() -> new NotFoundException("ไม่พบรถที่ระบุ"));
    if (car.getStatus() != CarStatus.AVAILABLE) throw new ConflictException(...);   // ③ ซ่อมบำรุงอยู่ไหม
    if (bookingRepository.countOverlapping(car.getId(), BookingStatus.BLOCKING,
            req.startDate(), req.endDate()) > 0)
        throw new ConflictException("รถคันนี้ถูกจองแล้วในช่วงวันที่เลือก");            // ④ จองซ้อนไหม
    ...
    booking.setTotalPrice(calculateTotal(car.getPricePerDay(), start, end));          // ⑤ คิดราคาที่ backend
    bookingRepository.save(booking);                                                  // ⑥ บันทึก
    events.publishEvent(BookingEmailEvent.of(CREATED, booking));                      // ⑦ ประกาศ "มีการจองใหม่"
    return toResponse(booking);                                                       // ⑧ แปลงเป็น DTO ตอบกลับ
}
```

### 5.1 ทำไมต้องล็อกแถวรถ (② ) — ปัญหา race condition

สมมติ A กับ B กดจองรถคันเดียวกันวันเดียวกัน **พร้อมกันพอดี** ถ้าไม่ล็อก ทั้งคู่เช็กข้อ ④ แล้ว "ยังว่าง" ทั้งคู่ → บันทึกซ้อนกันได้
`findByIdForUpdate` ใช้ `SELECT ... FOR UPDATE` ทำให้คนที่สองต้อง **รอคิว** จนคนแรกจบ transaction แล้วค่อยเช็ก ④ ซึ่งจะเห็น booking ของคนแรก และถูกปฏิเสธด้วย 409
(พิสูจน์ด้วย test ที่ยิง 8 thread พร้อมกัน — ถ้าเอาการล็อกออก จะจองสำเร็จทั้ง 8 ครั้ง)

### 5.2 กฎ "ซ้อนวัน" (④)

booking เดิม `[start, end)` กับของใหม่ ทับกันก็ต่อเมื่อ `เดิม.start < ใหม่.end AND เดิม.end > ใหม่.start`
นับเฉพาะสถานะที่ "กินวัน": PENDING, CONFIRMED, ACTIVE (`BookingStatus.BLOCKING`) — การจองที่ยกเลิกหรือคืนรถแล้วไม่ขวาง
วันคืน = วันที่รถกลับ จึงจองต่อจากเดิมได้ในวันเดียวกัน (10→12 แล้ว 12→14 ไม่ซ้อน)

### 5.3 สถานะการจองเปลี่ยนที่เดียว

ทุกทางที่ทำให้สถานะเปลี่ยน (ผู้ใช้ยกเลิก, แอดมินกดเปลี่ยน, แอดมินอนุมัติสลิป) ต้องผ่าน `BookingService.applyStatus(...)`:

1. เช็กว่าเปลี่ยนจากสถานะนี้ไปสถานะนั้นได้ไหม (`canTransitionTo`)
2. บันทึกสถานะ
3. จัดการผลข้างเคียง (ยกเลิก → สลิปที่รออยู่ถูกปฏิเสธ, ส่งอีเมล)

เหตุผล: กฎอยู่ที่เดียว ไม่มีทางลัดที่ลืมเช็ก

### 5.4 อีเมลส่งยังไงโดยไม่ทำให้การจองพัง (⑦)

`BookingService` ไม่เรียก `EmailService` ตรง ๆ แต่ **ประกาศ event** แล้ว `EmailService` ที่ติดตาม event นั้นค่อยทำงาน:

```java
@Async                                                       // ② ส่งเบื้องหลัง ผู้ใช้ไม่ต้องรอ
@TransactionalEventListener(phase = AFTER_COMMIT, ...)       // ① รอจน transaction commit สำเร็จก่อน
public void onBookingEvent(BookingEmailEvent e) { try { ...ส่ง... } catch (Exception ex) { log.error(...); } }
```

ผล: ถ้าบันทึกการจองล้มเหลว (rollback) จะไม่มีอีเมลหลุดออกไป และถ้าส่งเมลไม่สำเร็จก็แค่เขียน log การจองยังอยู่ครบ

### 5.5 ทำไมใน `toResponses` ถึงดึงข้อมูลเป็นก้อน

`BookingService.toResponses` ดึงสลิปและรีวิวของ booking ทุกใบ **ใน query เดียว** แล้วค่อยจับคู่ในหน่วยความจำ แทนที่จะวนยิง query ทีละใบ (ถ้ามี 100 booking จะเหลือ 3 query แทนที่จะเป็น 300)

---

## 6. เทียบ Express ↔ Spring Boot

| Express.js | โปรเจกต์นี้ |
|---|---|
| `app.listen(8080)` | `CarBookingApplication` (`@SpringBootApplication`) |
| `router.get/post(...)` | `controller/` ด้วย `@GetMapping` ฯลฯ |
| `req.body` / `req.params` / `req.query` | `@RequestBody` / `@PathVariable` / `@RequestParam` |
| middleware ตรวจ body (joi/zod) | `@Valid` + annotation ใน `dto/` |
| auth middleware ใส่ `req.user` | `JwtAuthFilter` + `@AuthenticationPrincipal` |
| middleware ตรวจ role | `SecurityConfig` (`.hasRole("ADMIN")`) |
| error middleware ท้ายสุด | `GlobalExceptionHandler` |
| `.env` + `process.env.X` | `.env` → docker-compose → `application.yml` (`${X}`) |
| knex / sequelize query | `repository/` (interface + `@Query`) |
| model ของ sequelize | `entity/` |
| `knex migrate` | Flyway (`db/migration/V*.sql`) |
| `package.json` / `npm install` | `pom.xml` / Maven |
| jest + supertest | JUnit + MockMvc + Testcontainers |

---

## 7. อยากเพิ่ม endpoint ใหม่ ต้องแตะอะไรบ้าง

สมมติจะเพิ่ม "ดูรายละเอียดการจองรายใบ" `GET /api/bookings/{id}`:

1. **dto/** — ถ้ารูปข้อมูลตอบกลับใหม่ ให้สร้าง `XxxResponse` (ใช้ `BookingResponse` ซ้ำได้ก็ไม่ต้องสร้าง)
2. **repository/** — ถ้าต้อง query ใหม่ ให้เพิ่มเมธอดใน interface (ชื่อเมธอด หรือ `@Query`)
3. **service/** — เขียน logic + เช็กสิทธิ์ (เช่น ต้องเป็นของตัวเอง) และโยน exception ที่เหมาะสม
4. **controller/** — เพิ่มเมธอดที่ `@GetMapping("/{id}")` เรียก service
5. **config/SecurityConfig** — ดูว่า path นี้ต้องเปิดให้ใครบ้าง (ค่าเริ่มต้น `anyRequest().authenticated()` คือต้องล็อกอิน)
6. **test/** — เขียนเทสต์ทั้งกรณีผ่านและกรณีไม่ผ่าน
7. ถ้าต้องเพิ่มคอลัมน์/ตาราง → เพิ่ม `V3__....sql` **และ** แก้ entity ให้ตรง

---

## 8. คำสั่งที่ใช้บ่อย

```powershell
cd backend
./mvnw test                  # รันเทสต์ทั้งหมด (ต้องเปิด Docker Desktop ไว้)
./mvnw -q test -Dtest=BookingServiceIntegrationTest   # รันเฉพาะคลาสเดียว
./mvnw spring-boot:run       # รัน backend ตรง ๆ (ต้องมี env DB_*, JWT_SECRET ครบ — ดู .env.example)
./mvnw package -DskipTests   # build เป็นไฟล์ .jar ใน target/
```

---

## 9. แนะนำลำดับการอ่าน

1. `CarBookingApplication.java` — จุดเริ่ม (สั้นมาก)
2. `controller/CarController.java` → `service/CarService.java` → `repository/CarRepository.java` → `entity/Car.java` และ `dto/CarResponse.java` — เส้นทางที่ง่ายที่สุด (แค่ดึงข้อมูล) ได้เห็นครบทุกชั้น
3. `controller/BookingController.java` → `service/BookingService.java` — เส้นทางที่มี business rule เต็มรูปแบบ (อ่านหัวข้อ 5 ประกอบ)
4. `entity/BookingStatus.java` — กฎสถานะ
5. `security/JwtAuthFilter.java` + `config/SecurityConfig.java` — ระบบล็อกอิน/สิทธิ์
6. `exception/GlobalExceptionHandler.java` — การจัดการ error
7. `src/test/.../BookingServiceIntegrationTest.java` — อ่านชื่อ test ทีละอัน เหมือนอ่านรายการกฎของระบบ

ถ้ามีส่วนไหนในโค้ดที่อ่านแล้วงง โดยเฉพาะ annotation แปลก ๆ ให้ค้นชื่อ annotation นั้นพร้อมคำว่า "Spring" ได้เลย เกือบทุกตัวมีคำอธิบายสั้น ๆ ในเอกสารทางการและบทความภาษาไทย
