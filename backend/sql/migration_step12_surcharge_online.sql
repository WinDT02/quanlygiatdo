-- =====================================================================
-- Bước 12: khách trả phụ thu vượt cân online (VNPay) hoặc chọn trả tiền mặt.
-- Chạy MỘT LẦN trên database đang dùng (đã chạy tới bước 11: migration_step11_overweight_and_packages.sql).
-- Database mới tạo bằng deploy_schema.sql thì đã có sẵn, không cần chạy.
-- =====================================================================
USE laundry_db;

-- mỗi lần thanh toán VNPay giờ ghi rõ là trả tiền đơn (ORDER) hay tiền phụ thu (SURCHARGE)
ALTER TABLE payments
    ADD COLUMN purpose ENUM('ORDER', 'SURCHARGE') NOT NULL DEFAULT 'ORDER' COMMENT 'Trả tiền đơn hay tiền phụ thu' AFTER order_id;

-- cách khách trả phụ thu: CASH = tiền mặt (nhân viên xác nhận), VNPAY = online (hệ thống tự xác nhận), NULL = chưa chọn
ALTER TABLE orders
    ADD COLUMN surcharge_method ENUM('CASH', 'VNPAY') NULL COMMENT 'Cách trả phụ thu' AFTER surcharge_paid_at;

-- phụ thu đã thu trước khi có cột này đều là tiền mặt
UPDATE orders SET surcharge_method = 'CASH' WHERE surcharge_paid_at IS NOT NULL;
