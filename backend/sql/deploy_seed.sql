-- =====================================================================
--  DỮ LIỆU BAN ĐẦU cho database mới. Chạy SAU deploy_schema.sql.
--  Ba tài khoản mẫu đều có mật khẩu: Password@123
--  >>> Ngay sau khi deploy: đăng nhập admin và ĐỔI MẬT KHẨU ở trang Hồ sơ (mật khẩu này nằm công khai trong code).
-- =====================================================================
USE laundry_db;
SET NAMES utf8mb4;

INSERT INTO roles (id, name, description) VALUES
    (1, 'ADMIN',    'Quản lý tiệm - toàn quyền'),
    (2, 'EMPLOYEE', 'Nhân viên - xử lý đơn hàng'),
    (3, 'CUSTOMER', 'Khách hàng - đặt dịch vụ, đánh giá');

INSERT INTO users (id, full_name, email, password_hash, auth_provider, role_id, status, is_verified) VALUES
    (1, 'Quản lý tiệm',  'admin@laundry.com',    '$2a$10$QCWKzPvoTWQ3ym/aPh5ZsOCpI2epfcyJD0jVv2ii7STlIYP/NwHQ6', 'LOCAL', 1, 'ACTIVE', TRUE),
    (2, 'Nhân viên mẫu', 'staff@laundry.com',    '$2a$10$QCWKzPvoTWQ3ym/aPh5ZsOCpI2epfcyJD0jVv2ii7STlIYP/NwHQ6', 'LOCAL', 2, 'ACTIVE', TRUE),
    (3, 'Nguyễn Văn A',  'customer@laundry.com', '$2a$10$QCWKzPvoTWQ3ym/aPh5ZsOCpI2epfcyJD0jVv2ii7STlIYP/NwHQ6', 'LOCAL', 3, 'ACTIVE', TRUE);

INSERT INTO employees (id, user_id, phone, address) VALUES
    (1, 1, '0900000001', '180 Cao Lỗ, Phường 4, Quận 8, TP.HCM'),
    (2, 2, '0900000002', '180 Cao Lỗ, Phường 4, Quận 8, TP.HCM');

INSERT INTO customers (id, user_id, phone, address) VALUES
    (1, 3, '0912345678', '184 Cao Lỗ, Phường 4, Quận 8, TP.HCM');

-- giá MẪU, sửa lại trong trang Quản lý dịch vụ
INSERT INTO services (name, price, unit, description, status) VALUES
    ('Gói giặt sấy 3 kg',         39000.00, 'gói', 'Giặt máy và sấy khô, gấp gọn. Tối đa 3 kg, vượt tính thêm theo từng ký.',  'ACTIVE'),
    ('Gói giặt sấy 6 kg',         75000.00, 'gói', 'Giặt máy và sấy khô, gấp gọn. Tối đa 6 kg, vượt tính thêm theo từng ký.',  'ACTIVE'),
    ('Gói giặt sấy 10 kg',       120000.00, 'gói', 'Giặt máy và sấy khô, gấp gọn. Tối đa 10 kg, vượt tính thêm theo từng ký.', 'ACTIVE'),
    ('Gói giặt sấy nhanh 3 kg',   69000.00, 'gói', 'Giặt, sấy và gấp trong ngày (hoàn thành trong vòng 6 giờ). Tối đa 3 kg.',  'ACTIVE'),
    ('Gói giặt sấy nhanh 6 kg',  135000.00, 'gói', 'Giặt, sấy và gấp trong ngày (hoàn thành trong vòng 6 giờ). Tối đa 6 kg.',  'ACTIVE'),
    ('Gói giặt sấy nhanh 10 kg', 210000.00, 'gói', 'Giặt, sấy và gấp trong ngày (hoàn thành trong vòng 6 giờ). Tối đa 10 kg.', 'ACTIVE'),
    ('Giặt khô cao cấp',          50000.00, 'cái', 'Giặt khô cho vest, đầm, váy và vải mỏng.',                                 'ACTIVE'),
    ('Giặt chăn ga gối đệm',      80000.00, 'cái', 'Giặt sạch sâu chăn, ga, gối, đệm.',                                        'ACTIVE'),
    ('Giặt giày - Tiêu chuẩn',    80000.00, 'đôi', 'Vệ sinh giày có chất liệu thông thường.',                                   'ACTIVE'),
    ('Giặt giày - Chuyên sâu',   120000.00, 'đôi', 'Vệ sinh giày có chất liệu đặc biệt (da, da lộn, nhung...).',               'ACTIVE');

INSERT INTO promotions (code, title, subtitle, description, type, discount_percent, start_date, end_date, is_active) VALUES
    ('WELCOME20', 'Giảm 20%', 'cho khách mới', 'Áp dụng cho mọi dịch vụ.', 'PROMOTION', 20.00, '2026-11-01 00:00:00', '2027-06-30 23:59:59', TRUE),
    ('TET10',     'Giảm 10%', 'mùa Tết',       'Ưu đãi dịp Tết cho mọi dịch vụ.', 'EVENT', 10.00, '2026-12-15 00:00:00', '2027-02-28 23:59:59', TRUE);
