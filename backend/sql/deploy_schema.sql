-- =====================================================================
--  TIỆM GIẶT SẤY - SCHEMA ĐẦY ĐỦ (gộp schema.sql + migration bước 2 đến 13)
--  Dùng cho database MỚI (TiDB Cloud / MySQL 8). Chạy file này trước, rồi tới deploy_seed.sql.
--  Không cần chạy lại các file migration_step*.sql cũ.
--
--  Ghi chú TiDB: chú thích /*T![auto_id_cache] AUTO_ID_CACHE=1 */ giúp id tăng liên tục 1, 2, 3...
--  như MySQL (mặc định TiDB nhảy cóc theo khối). MySQL / MariaDB coi đó là chú thích và bỏ qua.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS laundry_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE laundry_db;
SET NAMES utf8mb4;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS promotions;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
SET FOREIGN_KEY_CHECKS = 1;

-- vai trò
CREATE TABLE roles (
    id          TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        ENUM('ADMIN', 'EMPLOYEE', 'CUSTOMER') NOT NULL,
    description VARCHAR(255) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_roles_name (name)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- tài khoản đăng nhập (admin, nhân viên, khách)
CREATE TABLE users (
    id                     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    full_name              VARCHAR(255) NOT NULL,
    email                  VARCHAR(191) NOT NULL,
    password_hash          VARCHAR(255) NULL,                      -- NULL với tài khoản Google
    auth_provider          ENUM('LOCAL', 'GOOGLE') NOT NULL DEFAULT 'LOCAL',
    provider_id            VARCHAR(191) NULL,                      -- "sub" của Google
    role_id                TINYINT UNSIGNED NOT NULL,
    status                 ENUM('PENDING', 'ACTIVE', 'BANNED') NOT NULL DEFAULT 'ACTIVE',
    is_verified            BOOLEAN NOT NULL DEFAULT FALSE,
    otp_register           VARCHAR(64) NULL,                       -- mã băm SHA-256, không lưu mã gốc
    otp_register_expires   DATETIME NULL,
    otp_register_attempts  TINYINT UNSIGNED NOT NULL DEFAULT 0,
    otp_reset              VARCHAR(64) NULL,
    otp_reset_expires      DATETIME NULL,
    otp_reset_attempts     TINYINT UNSIGNED NOT NULL DEFAULT 0,
    refresh_token_hash     VARCHAR(255) NULL,
    created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email),
    UNIQUE KEY uk_users_provider (auth_provider, provider_id),
    KEY idx_users_role (role_id),
    KEY idx_users_status (status),
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- hồ sơ khách hàng (1-1 với users)
CREATE TABLE customers (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id     BIGINT UNSIGNED NOT NULL,
    phone       VARCHAR(20) NULL,
    address     VARCHAR(500) NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_customers_user (user_id),
    KEY idx_customers_created (created_at),
    CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- hồ sơ nhân viên (1-1 với users; cả ADMIN và EMPLOYEE đều có một dòng)
CREATE TABLE employees (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id     BIGINT UNSIGNED NOT NULL,
    phone       VARCHAR(20) NULL,
    address     VARCHAR(500) NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_employees_user (user_id),
    CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- danh mục dịch vụ
CREATE TABLE services (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name         VARCHAR(255) NOT NULL,
    price        DECIMAL(12, 2) NOT NULL,
    unit         VARCHAR(50) NOT NULL DEFAULT 'gói',
    description  TEXT NULL,
    image_url    VARCHAR(500) NULL,
    status       ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_services_status (status),
    CONSTRAINT chk_services_price CHECK (price > 0)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- khuyến mãi
CREATE TABLE promotions (
    id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code              VARCHAR(50) NOT NULL,
    title             VARCHAR(200) NULL,
    subtitle          VARCHAR(200) NULL,
    description       TEXT NULL,
    type              ENUM('PROMOTION', 'EVENT') NOT NULL DEFAULT 'PROMOTION',
    discount_percent  DECIMAL(5, 2) NOT NULL,
    start_date        DATETIME NOT NULL,
    end_date          DATETIME NOT NULL,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_promotions_code (code),
    KEY idx_promotions_period (start_date, end_date),
    CONSTRAINT chk_promotions_discount CHECK (discount_percent > 0 AND discount_percent <= 100),
    CONSTRAINT chk_promotions_period CHECK (end_date >= start_date)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- đơn hàng
--   total_amount     = subtotal_amount - discount_amount + shipping_fee  (thanh toán trước / VNPay)
--   surcharge_amount = overweight_kg x phí mỗi ký vượt                  (thu tiền mặt khi trả đồ)
CREATE TABLE orders (
    id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id        BIGINT UNSIGNED NOT NULL,
    employee_id        BIGINT UNSIGNED NULL,
    promotion_id       BIGINT UNSIGNED NULL,
    address            VARCHAR(500) NOT NULL,
    note               TEXT NULL,
    delivery_method    ENUM('PICKUP', 'DROP_OFF') NOT NULL DEFAULT 'PICKUP',
    status             ENUM('PENDING', 'PROCESSING', 'WASHING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    ordered_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    pickup_at          DATETIME NULL,
    delivery_at        DATETIME NULL,
    subtotal_amount    DECIMAL(12, 2) NOT NULL DEFAULT 0,
    discount_amount    DECIMAL(12, 2) NOT NULL DEFAULT 0,
    shipping_fee       DECIMAL(12, 2) NOT NULL DEFAULT 0,
    total_amount       DECIMAL(12, 2) NOT NULL DEFAULT 0,
    payment_status     ENUM('UNPAID', 'PAID') NOT NULL DEFAULT 'UNPAID',
    paid_at            DATETIME NULL,
    overweight_kg      INT UNSIGNED NOT NULL DEFAULT 0,
    surcharge_amount   DECIMAL(12, 2) NOT NULL DEFAULT 0,
    surcharge_paid_at  DATETIME NULL,
    surcharge_method   ENUM('CASH', 'VNPAY') NULL,         -- cách khách trả phụ thu (NULL = chưa chọn)
    refunded_at        DATETIME NULL,                      -- đơn đã trả tiền rồi bị hủy: thời điểm tiệm hoàn tiền
    is_reviewed        BOOLEAN NOT NULL DEFAULT FALSE,
    is_deleted         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_orders_customer (customer_id, ordered_at),
    KEY idx_orders_employee (employee_id),
    KEY idx_orders_promotion (promotion_id),
    KEY idx_orders_status (status, is_deleted),
    KEY idx_orders_ordered_at (ordered_at),
    CONSTRAINT fk_orders_customer  FOREIGN KEY (customer_id)  REFERENCES customers (id),
    CONSTRAINT fk_orders_employee  FOREIGN KEY (employee_id)  REFERENCES employees (id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_promotion FOREIGN KEY (promotion_id) REFERENCES promotions (id) ON DELETE SET NULL,
    CONSTRAINT chk_orders_amounts CHECK (
        subtotal_amount >= 0 AND discount_amount >= 0 AND shipping_fee >= 0 AND total_amount >= 0 AND surcharge_amount >= 0
    )
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- dòng đơn (giá chụp lại lúc đặt)
CREATE TABLE order_items (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id    BIGINT UNSIGNED NOT NULL,
    service_id  BIGINT UNSIGNED NOT NULL,
    quantity    INT UNSIGNED NOT NULL,
    unit_price  DECIMAL(12, 2) NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_order_items_order (order_id),
    KEY idx_order_items_service (service_id),
    CONSTRAINT fk_order_items_order   FOREIGN KEY (order_id)   REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_service FOREIGN KEY (service_id) REFERENCES services (id),
    CONSTRAINT chk_order_items_quantity CHECK (quantity > 0),
    CONSTRAINT chk_order_items_price    CHECK (unit_price > 0)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- đánh giá (tối đa một đánh giá cho mỗi đơn)
CREATE TABLE reviews (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id       BIGINT UNSIGNED NOT NULL,
    customer_id    BIGINT UNSIGNED NOT NULL,
    rating         TINYINT UNSIGNED NOT NULL DEFAULT 5,
    comment        TEXT NOT NULL,
    reply_content  TEXT NULL,
    replied_at     DATETIME NULL,
    is_hidden      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_reviews_order (order_id),
    KEY idx_reviews_customer (customer_id),
    KEY idx_reviews_rating (rating, is_hidden),
    CONSTRAINT fk_reviews_order    FOREIGN KEY (order_id)    REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
    CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;

-- các lần thanh toán VNPay (một đơn có thể có nhiều lần thử)
CREATE TABLE payments (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id        BIGINT UNSIGNED NOT NULL,
    purpose         ENUM('ORDER', 'SURCHARGE') NOT NULL DEFAULT 'ORDER',  -- trả tiền đơn hay tiền phụ thu
    txn_ref         VARCHAR(64) NOT NULL,                 -- vnp_TxnRef
    amount          DECIMAL(12, 2) NOT NULL,
    status          ENUM('PENDING', 'SUCCESS', 'FAILED') NOT NULL DEFAULT 'PENDING',
    gateway_txn_no  VARCHAR(50) NULL,                     -- vnp_TransactionNo
    response_code   VARCHAR(10) NULL,                     -- vnp_ResponseCode
    bank_code       VARCHAR(20) NULL,
    pay_date        VARCHAR(14) NULL,                     -- yyyyMMddHHmmss
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_payments_txn_ref (txn_ref),
    KEY idx_payments_order (order_id),
    CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT chk_payments_amount CHECK (amount > 0)
) ENGINE = InnoDB /*T![auto_id_cache] AUTO_ID_CACHE=1 */;
