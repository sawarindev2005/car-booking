-- V2: ข้อมูลตัวอย่างสำหรับ dev/demo (รหัสผ่านเป็น bcrypt hash — ระบุรหัสจริงไว้ใน README)
-- ก่อนขึ้น production ควรลบ/เปลี่ยนบัญชีเหล่านี้

INSERT INTO users (name, email, password_hash, phone, role) VALUES
 ('ผู้ดูแลระบบ', 'admin@carbooking.com', '$2a$10$HyLQwPq5J4lQV7O9EYQABej5JgZ7tyHC.4y5DcYh36vmnNKdDLO/q', '0800000000', 'ADMIN'),
 ('สมชาย ใจดี',   'user1@example.com',    '$2a$10$a4hKLY2/xWsOS6JvpjSE3e4/q5isqK7LId5WM2DZ5MdR00XNSPxXC', '0811111111', 'USER'),
 ('สมหญิง รักดี', 'user2@example.com',    '$2a$10$a4hKLY2/xWsOS6JvpjSE3e4/q5isqK7LId5WM2DZ5MdR00XNSPxXC', '0822222222', 'USER');

INSERT INTO cars (brand, model, year, plate_number, type, seats, transmission, fuel_type, price_per_day, description, status) VALUES
 ('Toyota', 'Yaris',     2022, 'กก 1111 กรุงเทพ', 'HATCHBACK', 5, 'AUTO',   'GASOLINE', 800.00,  'รถเล็กประหยัดน้ำมัน เหมาะกับขับในเมือง', 'AVAILABLE'),
 ('Honda',  'City',      2023, 'ขข 2222 กรุงเทพ', 'SEDAN',     5, 'AUTO',   'GASOLINE', 1000.00, 'ซีดานนั่งสบาย ห้องโดยสารกว้าง',          'AVAILABLE'),
 ('Toyota', 'Camry',     2022, 'คค 3333 กรุงเทพ', 'SEDAN',     5, 'AUTO',   'HYBRID',   1800.00, 'ซีดานหรู ไฮบริด ประหยัดและเงียบ',         'AVAILABLE'),
 ('Honda',  'CR-V',      2023, 'งง 4444 กรุงเทพ', 'SUV',       7, 'AUTO',   'DIESEL',   2000.00, 'SUV 7 ที่นั่ง เหมาะกับครอบครัว',          'AVAILABLE'),
 ('Mazda',  'CX-5',      2022, 'จจ 5555 กรุงเทพ', 'SUV',       5, 'AUTO',   'GASOLINE', 1700.00, 'SUV สปอร์ต ขับสนุก',                      'AVAILABLE'),
 ('Toyota', 'Hilux Revo',2021, 'ฉฉ 6666 กรุงเทพ', 'PICKUP',    5, 'MANUAL', 'DIESEL',   1500.00, 'กระบะแรง บรรทุกของได้เยอะ',               'AVAILABLE'),
 ('Toyota', 'Alphard',   2022, 'ชช 7777 กรุงเทพ', 'VAN',       7, 'AUTO',   'GASOLINE', 3500.00, 'รถตู้หรู เหมาะกับกลุ่มใหญ่/VIP',         'AVAILABLE'),
 ('Tesla',  'Model 3',   2023, 'ซซ 8888 กรุงเทพ', 'SEDAN',     5, 'AUTO',   'EV',       2500.00, 'รถไฟฟ้า 100% ชาร์จได้ที่สถานีทั่วไป',     'AVAILABLE'),
 ('Suzuki', 'Swift',     2020, 'ญญ 9999 กรุงเทพ', 'HATCHBACK', 5, 'MANUAL', 'GASOLINE', 700.00,  'ฮาร์ชแบ็กราคาประหยัด (อยู่ระหว่างซ่อมบำรุง)', 'MAINTENANCE');
