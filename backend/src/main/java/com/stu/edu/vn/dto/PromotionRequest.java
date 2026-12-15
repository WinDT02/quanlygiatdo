package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.enums.PromotionType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Nội dung của POST /api/promotions và PUT /api/promotions/{id} (ADMIN). Ngày theo chuẩn ISO, ví dụ 2026-12-31T23:59:59. */
public record PromotionRequest(
        @NotBlank(message = "Mã khuyến mãi không được để trống")
        @Pattern(regexp = "^[A-Za-z0-9_-]{3,50}$",
                message = "Mã chỉ gồm chữ, số, dấu gạch ngang/gạch dưới, dài 3-50 ký tự")
        String code,

        @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
        String title,

        @Size(max = 200, message = "Phụ đề tối đa 200 ký tự")
        String subtitle,

        String description,

        /** Không bắt buộc, mặc định PROMOTION khi tạo và giữ nguyên giá trị hiện tại khi cập nhật. */
        PromotionType type,

        @NotNull(message = "Phần trăm giảm không được để trống")
        @DecimalMin(value = "0", inclusive = false, message = "Phần trăm giảm phải lớn hơn 0")
        @DecimalMax(value = "100", message = "Phần trăm giảm tối đa là 100")
        BigDecimal discountPercent,

        @NotNull(message = "Ngày bắt đầu không được để trống")
        LocalDateTime startDate,

        @NotNull(message = "Ngày kết thúc không được để trống")
        LocalDateTime endDate,

        /** Không bắt buộc, mặc định true khi tạo và giữ nguyên giá trị hiện tại khi cập nhật. */
        Boolean active,

        /** Các gói được áp dụng mã (id dịch vụ). Rỗng = mọi gói. Khi sửa: null = giữ nguyên danh sách hiện tại. */
        @Size(max = 100, message = "Tối đa 100 gói")
        List<Long> serviceIds
) {
}
