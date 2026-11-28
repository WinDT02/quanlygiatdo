package com.stu.edu.vn.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Nội dung của PUT /api/orders/{id}/overweight.
 * {@code overweightKg} là số ký vượt quá gói (làm tròn lên, số nguyên). Gửi 0 để xóa phụ thu.
 */
public record UpdateOverweightRequest(
        @NotNull(message = "Vui lòng nhập số ký vượt gói")
        @Min(value = 0, message = "Số ký vượt không được âm")
        @Max(value = 100, message = "Số ký vượt tối đa 100 kg")
        Integer overweightKg
) {
}
