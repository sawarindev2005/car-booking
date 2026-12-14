-- รถทดลอง 60 คัน + การจองสุ่มแบบกำหนดผลได้ ไว้ลองดูว่าระบบรับรถจำนวนมากได้ไหม (dev/demo เท่านั้น)
-- รันผ่าน scripts/seed-demo-fleet.ps1  ·  ลบออกด้วย scripts/seed-demo-fleet.ps1 -Remove

SET NAMES utf8mb4;

CREATE TEMPORARY TABLE nums (n INT PRIMARY KEY);
INSERT INTO nums (n)
WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 60) SELECT n FROM seq;

-- ทะเบียนรูปแบบ "ทด 0001 กรุงเทพ" ใช้เป็นตัวระบุว่าเป็นรถทดลอง
INSERT INTO cars (brand, model, year, plate_number, type, seats, transmission, fuel_type, price_per_day, description, status)
SELECT
  ELT(1 + MOD(n, 8), 'Toyota', 'Honda', 'Mazda', 'Nissan', 'Mitsubishi', 'Isuzu', 'MG', 'BYD'),
  CONCAT(ELT(1 + MOD(n, 6), 'Vios', 'Civic', 'CX-3', 'Almera', 'Pajero', 'D-Max'), ' ', 100 + n),
  2018 + MOD(n, 7),
  CONCAT('ทด ', LPAD(n, 4, '0'), ' กรุงเทพ'),
  ELT(1 + MOD(n, 5), 'SEDAN', 'SUV', 'HATCHBACK', 'PICKUP', 'VAN'),
  ELT(1 + MOD(n, 4), 4, 5, 5, 7),
  IF(MOD(n, 3) = 0, 'MANUAL', 'AUTO'),
  ELT(1 + MOD(n, 4), 'GASOLINE', 'DIESEL', 'HYBRID', 'EV'),
  700 + MOD(n * 137, 28) * 100,
  'รถทดลองสำหรับทดสอบจำนวนรถมาก',
  IF(MOD(n, 15) = 0, 'MAINTENANCE', 'AVAILABLE')
FROM nums;

SET @u1 = (SELECT id FROM users WHERE email = 'user1@example.com');
SET @u2 = (SELECT id FROM users WHERE email = 'user2@example.com');
SET @d1 = (SELECT id FROM users WHERE email = 'demo1@example.com');
SET @d2 = (SELECT id FROM users WHERE email = 'demo2@example.com');
SET @d3 = (SELECT id FROM users WHERE email = 'demo3@example.com');
SET @slip = (SELECT slip_url FROM payments WHERE slip_url IS NOT NULL ORDER BY id LIMIT 1);

-- ช่องการจอง 3 ช่องต่อรถ แต่ละช่องกินเวลา 3 วัน ห่างกัน 5 วัน (กันไม่ให้ซ้อนกันเอง) เริ่มราว -3..+20 วันจากวันนี้
-- เลือกเฉพาะบางช่อง (MOD) ให้บางคันว่างและบางคันคิวแน่น สถานะสุ่มแบบกำหนดผลได้
CREATE TEMPORARY TABLE tmp_fleet AS
SELECT c.id AS car_id, c.price_per_day,
       ELT(1 + MOD(c.id + s.slot, 5), @u1, @u2, @d1, @d2, @d3) AS user_id,
       DATE_ADD(CURDATE(), INTERVAL (-3 + (s.slot - 1) * 8 + MOD(c.id, 4)) DAY) AS start_date,
       3 AS days,
       CASE
         WHEN (-3 + (s.slot - 1) * 8 + MOD(c.id, 4)) < -1 THEN 'ACTIVE'
         WHEN MOD(c.id + s.slot, 4) = 0 THEN 'PENDING'
         ELSE 'CONFIRMED'
       END AS status,
       MOD(c.id * 7 + s.slot, 6) AS pay_kind
FROM cars c
JOIN (SELECT 1 AS slot UNION ALL SELECT 2 UNION ALL SELECT 3) s
WHERE c.plate_number LIKE 'ทด %' AND c.status = 'AVAILABLE' AND MOD(c.id * 5 + s.slot * 3, 7) < 4;

INSERT INTO bookings (user_id, car_id, start_date, end_date, total_price, status, created_at)
SELECT user_id, car_id, start_date, DATE_ADD(start_date, INTERVAL days DAY), days * price_per_day, status,
       TIMESTAMP(DATE_SUB(start_date, INTERVAL 5 DAY), '10:00:00')
FROM tmp_fleet;

-- สลิป: PENDING → รอตรวจ/ปฏิเสธ/ยังไม่ส่ง, CONFIRMED/ACTIVE → อนุมัติแล้ว
INSERT INTO payments (booking_id, amount, slip_url, status, created_at)
SELECT b.id, b.total_price, @slip,
       IF(b.status = 'PENDING', IF(t.pay_kind IN (0, 1, 2), 'WAITING', 'REJECTED'), 'APPROVED'),
       TIMESTAMP(DATE_SUB(b.start_date, INTERVAL 4 DAY), '11:00:00')
FROM tmp_fleet t
JOIN bookings b ON b.car_id = t.car_id AND b.user_id = t.user_id AND b.start_date = t.start_date
WHERE NOT (b.status = 'PENDING' AND t.pay_kind = 5);

DROP TEMPORARY TABLE tmp_fleet;
DROP TEMPORARY TABLE nums;
