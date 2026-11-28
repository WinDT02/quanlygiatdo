package com.stu.edu.vn.entity.enums;

/** Kết quả của một lần thanh toán tại cổng thanh toán. */
public enum PaymentStatus {
    PENDING,    // đã tạo URL, đang chờ kết quả từ cổng thanh toán
    SUCCESS,
    FAILED
}
