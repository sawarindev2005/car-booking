-- ข้อมูลตัวอย่างสำหรับดูหน้าแอดมิน (dev/demo เท่านั้น) — รันผ่าน scripts/seed-demo-data.ps1
-- เพิ่มผู้ใช้ demo 3 คน + การจอง 40 รายการ (ทุกสถานะ) + การชำระเงิน + รีวิว
-- รหัสผ่านผู้ใช้ demo = User@1234 (เหมือน user1/user2)

SET NAMES utf8mb4;

INSERT INTO users (name, email, password_hash, phone, role, created_at)
SELECT n, e, (SELECT password_hash FROM users WHERE email = 'user1@example.com'), p, 'USER', c
FROM (
  SELECT 'วิชัย มั่นคง' n, 'demo1@example.com' e, '0833333333' p, '2026-01-02 10:00:00' c UNION ALL
  SELECT 'นิภา สุขใจ',   'demo2@example.com', '0844444444', '2026-02-05 11:30:00' UNION ALL
  SELECT 'ธนากร พิทักษ์', 'demo3@example.com', '0855555555', '2026-03-20 09:15:00'
) t;

SET @u1 = (SELECT id FROM users WHERE email = 'user1@example.com');
SET @u2 = (SELECT id FROM users WHERE email = 'user2@example.com');
SET @d1 = (SELECT id FROM users WHERE email = 'demo1@example.com');
SET @d2 = (SELECT id FROM users WHERE email = 'demo2@example.com');
SET @d3 = (SELECT id FROM users WHERE email = 'demo3@example.com');
SET @slip = (SELECT slip_url FROM payments WHERE slip_url IS NOT NULL ORDER BY id LIMIT 1);

-- car = ลำดับรถใน seed (1=Yaris ... 9=Swift), pay: A=อนุมัติ W=รอตรวจ R=ปฏิเสธ NULL=ยังไม่ส่งสลิป
CREATE TEMPORARY TABLE tmp_demo (
  car INT, usr BIGINT, s DATE, e DATE, st VARCHAR(15), pay CHAR(1), rating INT, cmt VARCHAR(200)
);

INSERT INTO tmp_demo VALUES
 -- COMPLETED ตลอดปี 2026 (ใช้ดูกราฟรายได้/รถยอดนิยม)
 (2,@u1,'2026-01-05','2026-01-08','COMPLETED','A',5,'รถสะอาด ขับนุ่ม ประทับใจมาก'),
 (4,@d1,'2026-01-20','2026-01-24','COMPLETED','A',4,'ที่นั่งกว้าง เหมาะกับครอบครัว'),
 (1,@u2,'2026-02-10','2026-02-12','COMPLETED','A',5,'ประหยัดน้ำมันมาก'),
 (7,@d2,'2026-02-14','2026-02-17','COMPLETED','A',5,'หรูสมราคา บริการดี'),
 (3,@d1,'2026-03-03','2026-03-06','COMPLETED','A',5,'ไฮบริดเงียบมาก'),
 (5,@u1,'2026-03-15','2026-03-18','COMPLETED','A',4,'ขับสนุก แต่พื้นที่เก็บของน้อยไปนิด'),
 (6,@d3,'2026-04-10','2026-04-15','COMPLETED','A',4,'กระบะแรง ขึ้นเขาสบาย'),
 (8,@u2,'2026-04-20','2026-04-22','COMPLETED','A',5,'รถไฟฟ้าขับดีกว่าที่คิด'),
 (2,@d2,'2026-05-02','2026-05-04','COMPLETED','A',4,NULL),
 (4,@u1,'2026-05-10','2026-05-15','COMPLETED','A',5,'ไปเที่ยวกันทั้งบ้าน สบายมาก'),
 (7,@d3,'2026-06-05','2026-06-08','COMPLETED','A',5,'ใช้รับแขก VIP ลูกค้าชม'),
 (1,@d1,'2026-06-20','2026-06-23','COMPLETED','A',3,'รถโอเค แต่แอร์ไม่ค่อยเย็น'),
 (5,@u2,'2026-07-01','2026-07-05','COMPLETED','A',5,'ประทับใจ จะกลับมาเช่าอีก'),
 (3,@d2,'2026-07-12','2026-07-14','COMPLETED','A',4,NULL),
 (8,@d1,'2026-07-25','2026-07-28','COMPLETED','A',5,'ชาร์จง่าย วิ่งได้ไกล'),
 (4,@u2,'2026-08-09','2026-08-12','COMPLETED','A',4,'ดี'),
 (6,@u1,'2026-08-18','2026-08-20','COMPLETED','A',5,'บรรทุกของย้ายบ้านได้สบาย'),
 (2,@d3,'2026-09-05','2026-09-07','COMPLETED','A',4,NULL),
 (7,@u1,'2026-09-15','2026-09-18','COMPLETED','A',5,'ดีเยี่ยม'),
 (3,@u2,'2026-10-10','2026-10-14','COMPLETED','A',5,'รถใหม่ สะอาด'),
 (1,@d2,'2026-10-20','2026-10-22','COMPLETED','A',4,NULL),
 (5,@d3,'2026-10-25','2026-10-27','COMPLETED','A',3,'รับรถช้าไปหน่อย'),
 (4,@d1,'2026-11-05','2026-11-09','COMPLETED','A',5,'คุ้มค่า'),
 (8,@d3,'2026-11-14','2026-11-17','COMPLETED','A',4,NULL),
 (6,@u2,'2026-11-22','2026-11-24','COMPLETED','A',4,'ใช้งานได้ดี'),
 (2,@u1,'2026-12-01','2026-12-04','COMPLETED','A',5,'ใช้บริการเป็นประจำ ไม่เคยผิดหวัง'),
 (7,@d2,'2026-12-05','2026-12-08','COMPLETED','A',5,NULL),
 -- ACTIVE (กำลังใช้งานอยู่ ณ วันที่ 14 ธ.ค. 2026)
 (3,@d3,'2026-12-12','2026-12-16','ACTIVE','A',NULL,NULL),
 (5,@d1,'2026-12-13','2026-12-15','ACTIVE','A',NULL,NULL),
 -- CONFIRMED (อนุมัติสลิปแล้ว รอรับรถ)
 (1,@u1,'2026-12-20','2026-12-23','CONFIRMED','A',NULL,NULL),
 (4,@d2,'2026-12-26','2026-12-30','CONFIRMED','A',NULL,NULL),
 (7,@u2,'2027-01-02','2027-01-05','CONFIRMED','A',NULL,NULL),
 -- PENDING (รอตรวจสลิป / ยังไม่ส่งสลิป / สลิปถูกปฏิเสธ)
 (2,@d3,'2026-12-18','2026-12-20','PENDING','W',NULL,NULL),
 (6,@d1,'2026-12-22','2026-12-25','PENDING','W',NULL,NULL),
 (3,@u2,'2026-12-28','2026-12-31','PENDING',NULL,NULL,NULL),
 (8,@d2,'2026-12-18','2026-12-20','PENDING','R',NULL,NULL),
 -- CANCELLED
 (5,@u2,'2026-12-05','2026-12-08','CANCELLED',NULL,NULL,NULL),
 (1,@d3,'2026-11-27','2026-11-29','CANCELLED','R',NULL,NULL),
 (9,@u1,'2026-12-10','2026-12-12','CANCELLED',NULL,NULL,NULL);

INSERT INTO bookings (user_id, car_id, start_date, end_date, total_price, status, created_at)
SELECT t.usr, c.id, t.s, t.e, DATEDIFF(t.e, t.s) * c.price_per_day, t.st,
       TIMESTAMP(DATE_SUB(t.s, INTERVAL 5 DAY), '14:00:00')
FROM tmp_demo t JOIN cars c ON c.id = (SELECT MIN(id) FROM cars) + t.car - 1;

INSERT INTO payments (booking_id, amount, slip_url, status, created_at)
SELECT b.id, b.total_price, @slip,
       CASE t.pay WHEN 'A' THEN 'APPROVED' WHEN 'W' THEN 'WAITING' ELSE 'REJECTED' END,
       TIMESTAMP(DATE_SUB(b.start_date, INTERVAL 4 DAY), '10:30:00')
FROM tmp_demo t
JOIN bookings b ON b.user_id = t.usr AND b.start_date = t.s AND b.end_date = t.e
WHERE t.pay IS NOT NULL;

INSERT INTO reviews (user_id, car_id, booking_id, rating, comment, created_at)
SELECT b.user_id, b.car_id, b.id, t.rating, t.cmt, TIMESTAMP(DATE_ADD(b.end_date, INTERVAL 1 DAY), '18:00:00')
FROM tmp_demo t
JOIN bookings b ON b.user_id = t.usr AND b.start_date = t.s AND b.end_date = t.e
WHERE t.rating IS NOT NULL;

DROP TEMPORARY TABLE tmp_demo;
