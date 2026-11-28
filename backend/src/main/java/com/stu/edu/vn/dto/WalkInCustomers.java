package com.stu.edu.vn.dto;

/**
 * Quy ước cho khách vãng lai (nhân viên tạo đơn tại quầy, khách không có tài khoản):
 * tài khoản dùng email giả {@code walkin.<sđt>@walkin.local}, không có mật khẩu nên không đăng nhập được,
 * và không bao giờ được gửi email.
 */
public final class WalkInCustomers {

    public static final String EMAIL_DOMAIN = "@walkin.local";

    private WalkInCustomers() {
    }

    public static String emailFor(String phone) {
        return "walkin." + phone + EMAIL_DOMAIN;
    }

    public static boolean isWalkInEmail(String email) {
        return email != null && email.endsWith(EMAIL_DOMAIN);
    }
}
