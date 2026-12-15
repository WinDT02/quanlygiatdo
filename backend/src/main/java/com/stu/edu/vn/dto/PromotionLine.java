package com.stu.edu.vn.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/**
 * Một dòng trong giỏ hàng khi kiểm tra / gợi ý mã: gói nào, thành tiền bao nhiêu (đã gồm phần kg vượt).
 * Chỉ để xem trước; lúc tạo đơn server tự tính lại từ database.
 */
public record PromotionLine(
        @NotNull(message = "Thiếu serviceId")
        Long serviceId,

        @NotNull(message = "Thiếu thành tiền")
        @DecimalMin(value = "0", message = "Thành tiền không được âm")
        BigDecimal amount
) {
}
