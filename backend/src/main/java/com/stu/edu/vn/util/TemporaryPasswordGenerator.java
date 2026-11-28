package com.stu.edu.vn.util;

import java.security.SecureRandom;

/**
 * Sinh mật khẩu ngẫu nhiên cho tài khoản do admin tạo (ví dụ nhân viên mới).
 * Dùng {@link SecureRandom}; bỏ các ký tự dễ nhầm (0/O, 1/l/I) để dễ đọc thành tiếng.
 * Kết quả luôn có ít nhất một chữ hoa, một chữ thường và một chữ số.
 */
public final class TemporaryPasswordGenerator {

    private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String ALL = UPPER + LOWER + DIGITS;
    private static final int LENGTH = 12;

    private static final SecureRandom RANDOM = new SecureRandom();

    private TemporaryPasswordGenerator() {
    }

    public static String generate() {
        char[] chars = new char[LENGTH];
        chars[0] = pick(UPPER);
        chars[1] = pick(LOWER);
        chars[2] = pick(DIGITS);
        for (int i = 3; i < LENGTH; i++) {
            chars[i] = pick(ALL);
        }
        // Xáo trộn Fisher-Yates để ba ký tự bắt buộc không luôn nằm ở đầu
        for (int i = LENGTH - 1; i > 0; i--) {
            int j = RANDOM.nextInt(i + 1);
            char tmp = chars[i];
            chars[i] = chars[j];
            chars[j] = tmp;
        }
        return new String(chars);
    }

    private static char pick(String alphabet) {
        return alphabet.charAt(RANDOM.nextInt(alphabet.length()));
    }
}
