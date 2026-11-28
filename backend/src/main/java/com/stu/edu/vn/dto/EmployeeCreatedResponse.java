package com.stu.edu.vn.dto;

/**
 * Kết quả tạo nhân viên.
 * {@code temporaryPassword} chỉ có giá trị KHI server tự sinh mật khẩu; chỉ hiển thị một lần
 * (database chỉ lưu mã băm BCrypt) và là null khi admin tự đặt mật khẩu.
 */
public record EmployeeCreatedResponse(
        EmployeeResponse employee,
        String temporaryPassword
) {
}
