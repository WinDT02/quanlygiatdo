package com.stu.edu.vn.security;

/** Vài claim ta dùng từ một Google ID token đã được xác minh. */
public record GoogleUserInfo(
        String subject,         // "sub": id tài khoản Google ổn định, khóa để ta liên kết tài khoản
        String email,
        boolean emailVerified,
        String name,
        String pictureUrl
) {
}
