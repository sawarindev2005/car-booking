-- V3: คอลัมน์ version สำหรับ optimistic locking (@Version)
-- กันกรณีสองคนแก้แถวเดียวกันพร้อมกัน เช่น ลูกค้ากดยกเลิกขณะแอดมินกดอนุมัติสลิป
-- คนที่บันทึกทีหลังจะได้ 409 แทนที่จะเขียนทับผลของอีกฝั่งแบบเงียบ ๆ
ALTER TABLE bookings ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
