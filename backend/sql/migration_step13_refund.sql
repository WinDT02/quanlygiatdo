-- =====================================================================
-- Bước 13: xác nhận hoàn tiền cho đơn đã thanh toán rồi bị hủy.
-- Chỉ chạy MỘT LẦN trên database đang dùng ở máy (đã chạy tới bước 12: migration_step12_surcharge_online.sql).
-- Database mới tạo bằng deploy_schema.sql thì đã có sẵn cột này, không cần chạy.
-- =====================================================================
USE laundry_db;
ALTER TABLE orders
    ADD COLUMN refunded_at DATETIME NULL COMMENT 'Thời điểm tiệm hoàn tiền cho đơn đã trả rồi bị hủy (NULL = chưa hoàn)';
