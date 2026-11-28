package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.ForgotPasswordRequest;
import com.stu.edu.vn.dto.ResetPasswordRequest;
import com.stu.edu.vn.entity.User;
import com.stu.edu.vn.entity.enums.AuthProvider;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HexFormat;

/**
 * Quên / đặt lại mật khẩu bằng mã 6 chữ số gửi qua email.
 * <ul>
 *   <li>mã có hiệu lực 5 phút, mỗi người dùng chỉ có một mã đang dùng (yêu cầu mới thay mã cũ);</li>
 *   <li>chỉ lưu mã băm SHA-256, không bao giờ lưu chính mã;</li>
 *   <li>đoán sai 5 lần thì hủy mã (chỉ 6 chữ số thì có thể bị dò từng số);</li>
 *   <li>mỗi tài khoản tối đa một email mỗi phút;</li>
 *   <li>API không bao giờ tiết lộ email có được đăng ký hay không.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class PasswordResetService {

    static final int OTP_VALID_MINUTES = 5;
    static final int MAX_ATTEMPTS = 5;
    static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    static final String INVALID_OTP = "Mã OTP không hợp lệ hoặc đã hết hạn";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    /** Bước 1. Im lặng khi không cần gửi gì (email lạ, bị khóa, tài khoản Google, đang trong thời gian chờ). */
    @Transactional
    public void requestReset(ForgotPasswordRequest request) {
        String email = normalize(request.email());
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null
                || user.getStatus() != UserStatus.ACTIVE
                || user.getAuthProvider() != AuthProvider.LOCAL) {      // Tài khoản Google không có mật khẩu để đặt lại
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getOtpResetExpires() != null) {
            LocalDateTime lastSentAt = user.getOtpResetExpires().minusMinutes(OTP_VALID_MINUTES);
            if (lastSentAt.plus(RESEND_COOLDOWN).isAfter(now)) {
                return;
            }
        }

        String otp = generateOtp();
        user.setOtpReset(hash(email, otp));
        user.setOtpResetExpires(now.plusMinutes(OTP_VALID_MINUTES));
        user.setOtpResetAttempts(0);

        emailService.sendPasswordResetOtp(user.getEmail(), user.getFullName(), otp, OTP_VALID_MINUTES);
    }

    /**
     * Bước 2. Mọi lỗi liên quan đến mã đều trả cùng một thông báo. noRollbackFor: bộ đếm đoán sai
     * (và việc hủy mã) phải được lưu dù sau đó ta ném lỗi.
     */
    @Transactional(noRollbackFor = BadRequestException.class)
    public void resetPassword(ResetPasswordRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new BadRequestException("Mật khẩu nhập lại không khớp");
        }

        String email = normalize(request.email());
        User user = userRepository.findByEmail(email).orElseThrow(() -> new BadRequestException(INVALID_OTP));
        LocalDateTime now = LocalDateTime.now();

        if (user.getOtpReset() == null
                || user.getOtpResetExpires() == null
                || user.getOtpResetExpires().isBefore(now)
                || user.getOtpResetAttempts() >= MAX_ATTEMPTS
                || user.getStatus() != UserStatus.ACTIVE) {
            clearOtp(user);
            throw new BadRequestException(INVALID_OTP);
        }

        boolean matches = MessageDigest.isEqual(
                hash(email, request.otp()).getBytes(StandardCharsets.UTF_8),
                user.getOtpReset().getBytes(StandardCharsets.UTF_8));
        if (!matches) {
            user.setOtpResetAttempts(user.getOtpResetAttempts() + 1);
            if (user.getOtpResetAttempts() >= MAX_ATTEMPTS) {
                clearOtp(user);
            }
            throw new BadRequestException(INVALID_OTP);
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setRefreshTokenHash(null);       // hủy mọi refresh token đã cấp trước lần đặt lại này
        clearOtp(user);
    }

    // ----------------------------------------------------------------- hàm phụ

    private void clearOtp(User user) {
        user.setOtpReset(null);
        user.setOtpResetExpires(null);
        user.setOtpResetAttempts(0);
    }

    /** 000000-999999, đệm số 0 ở đầu. */
    static String generateOtp() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    /** SHA-256(email:otp) dạng hex; email đóng vai trò salt riêng cho từng người dùng. */
    static String hash(String email, String otp) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest((email + ":" + otp).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    private String normalize(String email) {
        return email.trim().toLowerCase();
    }
}
