package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.enums.RoleName;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Nội dung của POST /api/admin/employees. */
public record CreateEmployeeRequest(
        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 255, message = "Họ tên tối đa 255 ký tự")
        String fullName,

        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không hợp lệ")
        @Size(max = 191, message = "Email tối đa 191 ký tự")
        String email,

        /** Không bắt buộc. Bỏ trống (hoặc gửi null) thì server tự sinh mật khẩu ngẫu nhiên và trả về một lần duy nhất. */
        @Size(min = 8, max = 72, message = "Mật khẩu phải từ 8 đến 72 ký tự")
        String password,

        @Pattern(regexp = "^$|^[0-9+\\-\\s]{8,20}$", message = "Số điện thoại không hợp lệ")
        String phone,

        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String address,

        /** EMPLOYEE (nhân viên giặt, mặc định) hoặc SHIPPER (nhân viên giao nhận). */
        RoleName role
) {
}
