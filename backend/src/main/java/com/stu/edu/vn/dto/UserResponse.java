package com.stu.edu.vn.dto;

/** Thông tin người dùng an toàn: không bao giờ chứa mã băm mật khẩu, OTP hay token. */
public record UserResponse(
        Long id,
        String fullName,
        String email,
        String role,          // ADMIN | EMPLOYEE | CUSTOMER
        String status,        // ACTIVE | BANNED
        String authProvider,  // LOCAL | GOOGLE
        String phone,
        String address
) {
}
