package com.stu.edu.vn.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Nội dung của PUT /api/admin/employees/{id} (ADMIN sửa thông tin nhân viên).
 * Email đăng nhập không đổi được ở đây. Số điện thoại / địa chỉ để trống sẽ xóa giá trị đã lưu.
 *
 * @param resetPassword true = tạo mật khẩu tạm mới cho nhân viên (trả về một lần duy nhất trong phản hồi)
 */
public record UpdateEmployeeRequest(
        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 255, message = "Họ tên tối đa 255 ký tự")
        String fullName,

        @Pattern(regexp = "^$|^[0-9+\\-\\s]{8,20}$", message = "Số điện thoại không hợp lệ")
        String phone,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        Boolean resetPassword
) {
}
