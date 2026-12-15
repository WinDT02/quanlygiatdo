package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.enums.ServiceStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** Nội dung của POST /api/services và PUT /api/services/{id}. */
public record ServiceRequest(
        @NotBlank(message = "Tên dịch vụ không được để trống")
        @Size(max = 255, message = "Tên dịch vụ tối đa 255 ký tự")
        String name,

        @NotNull(message = "Đơn giá không được để trống")
        @Positive(message = "Đơn giá phải lớn hơn 0")
        @DecimalMax(value = "9999999999.99", message = "Đơn giá quá lớn")
        BigDecimal price,

        @NotBlank(message = "Đơn vị tính không được để trống")
        @Size(max = 50, message = "Đơn vị tính tối đa 50 ký tự")
        String unit,                 // kg | cái

        /** Số kg tối đa gồm trong giá gói (gói tính theo kg). Để trống với dịch vụ tính theo cái/đôi. */
        @Min(value = 1, message = "Số kg của gói phải từ 1 trở lên")
        @Max(value = 50, message = "Số kg của gói tối đa 50")
        Integer maxKg,

        String description,

        @Size(max = 500, message = "Đường dẫn ảnh tối đa 500 ký tự")
        String imageUrl,

        /** Không bắt buộc. Tạo mới: mặc định ACTIVE. Cập nhật: null thì giữ nguyên trạng thái hiện tại. */
        ServiceStatus status
) {
}
