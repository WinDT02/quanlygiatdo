package com.stu.edu.vn.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/** Nội dung của POST /api/promotions/check. */
public record CheckPromotionRequest(
        @NotBlank(message = "Vui lòng nhập mã khuyến mãi")
        @Size(max = 50, message = "Mã khuyến mãi tối đa 50 ký tự")
        String code,

        /** Không bắt buộc: tạm tính hiện tại của giỏ hàng (chưa gồm phí ship). Khi có thì xem trước được số tiền giảm. */
        @DecimalMin(value = "0", message = "Tạm tính không được âm")
        BigDecimal subtotal,

        /**
         * Không bắt buộc: các dòng trong giỏ (gói + thành tiền). Khi có, tiền giảm chỉ tính trên các gói mà mã áp dụng,
         * và mã không áp dụng cho gói nào trong giỏ sẽ bị báo không hợp lệ.
         */
        @Size(max = 50, message = "Tối đa 50 dòng")
        @Valid List<PromotionLine> lines
) {
}
