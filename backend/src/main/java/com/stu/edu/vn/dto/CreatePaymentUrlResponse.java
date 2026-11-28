package com.stu.edu.vn.dto;

import java.time.LocalDateTime;

/** React thực hiện {@code window.location.href = paymentUrl}. */
public record CreatePaymentUrlResponse(
        String paymentUrl,
        String txnRef,
        LocalDateTime expiresAt      // Giờ Việt Nam; trang VNPay ngừng nhận thanh toán sau thời điểm này
) {
}
