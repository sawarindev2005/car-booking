-- V1: สร้างตารางทั้งหมด (Flyway จะรันไฟล์นี้ครั้งเดียว แล้วจำไว้ว่ารันแล้ว — อย่าแก้ไฟล์เก่า ให้สร้าง V3, V4 ... แทน)

CREATE TABLE users (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    phone         VARCHAR(20),
    role          VARCHAR(10)  NOT NULL DEFAULT 'USER',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT ck_users_role CHECK (role IN ('USER', 'ADMIN'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE cars (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    brand         VARCHAR(50)    NOT NULL,
    model         VARCHAR(50)    NOT NULL,
    year          SMALLINT       NOT NULL,
    plate_number  VARCHAR(20)    NOT NULL,
    type          VARCHAR(20)    NOT NULL,
    seats         TINYINT        NOT NULL,
    transmission  VARCHAR(10)    NOT NULL,
    fuel_type     VARCHAR(10)    NOT NULL,
    price_per_day DECIMAL(10, 2) NOT NULL,
    description   TEXT,
    status        VARCHAR(15)    NOT NULL DEFAULT 'AVAILABLE',
    created_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_cars_plate UNIQUE (plate_number),
    CONSTRAINT ck_cars_type CHECK (type IN ('SEDAN', 'SUV', 'HATCHBACK', 'PICKUP', 'VAN')),
    CONSTRAINT ck_cars_transmission CHECK (transmission IN ('AUTO', 'MANUAL')),
    CONSTRAINT ck_cars_fuel CHECK (fuel_type IN ('GASOLINE', 'DIESEL', 'HYBRID', 'EV')),
    CONSTRAINT ck_cars_status CHECK (status IN ('AVAILABLE', 'MAINTENANCE')),
    CONSTRAINT ck_cars_price CHECK (price_per_day > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_cars_type_price ON cars (type, price_per_day);
CREATE INDEX idx_cars_status ON cars (status);

CREATE TABLE car_images (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    car_id     BIGINT       NOT NULL,
    image_url  VARCHAR(255) NOT NULL,
    is_primary BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_car_images_car FOREIGN KEY (car_id) REFERENCES cars (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_car_images_car ON car_images (car_id);

CREATE TABLE bookings (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT         NOT NULL,
    car_id      BIGINT         NOT NULL,
    start_date  DATE           NOT NULL,
    end_date    DATE           NOT NULL,
    total_price DECIMAL(12, 2) NOT NULL,
    status      VARCHAR(15)    NOT NULL DEFAULT 'PENDING',
    created_at  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_bookings_car FOREIGN KEY (car_id) REFERENCES cars (id),
    CONSTRAINT ck_bookings_status CHECK (status IN ('PENDING', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT ck_bookings_dates CHECK (end_date > start_date)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ใช้เช็ก overlap ของรถคันเดียวกัน และ filter ตามสถานะ/ผู้ใช้
CREATE INDEX idx_bookings_car_dates ON bookings (car_id, start_date, end_date);
CREATE INDEX idx_bookings_user ON bookings (user_id);
CREATE INDEX idx_bookings_status ON bookings (status);

CREATE TABLE payments (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT         NOT NULL,
    amount     DECIMAL(12, 2) NOT NULL,
    slip_url   VARCHAR(255),
    status     VARCHAR(10)    NOT NULL DEFAULT 'WAITING',
    created_at DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings (id),
    CONSTRAINT ck_payments_status CHECK (status IN ('WAITING', 'APPROVED', 'REJECTED'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_payments_booking ON payments (booking_id);
CREATE INDEX idx_payments_status ON payments (status);

CREATE TABLE reviews (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT   NOT NULL,
    car_id     BIGINT   NOT NULL,
    booking_id BIGINT   NOT NULL,
    rating     TINYINT  NOT NULL,
    comment    TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_reviews_booking UNIQUE (booking_id),  -- 1 booking รีวิวได้ 1 ครั้ง
    CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_reviews_car FOREIGN KEY (car_id) REFERENCES cars (id),
    CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id) REFERENCES bookings (id),
    CONSTRAINT ck_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_reviews_car ON reviews (car_id);
