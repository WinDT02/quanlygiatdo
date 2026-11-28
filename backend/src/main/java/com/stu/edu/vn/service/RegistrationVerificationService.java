package com.stu.edu.vn.service;

import com.stu.edu.vn.entity.User;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.TooManyRequestsException;
import com.stu.edu.vn.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDateTime;

import static com.stu.edu.vn.service.PasswordResetService.INVALID_OTP;
import static com.stu.edu.vn.service.PasswordResetService.MAX_ATTEMPTS;
import static com.stu.edu.vn.service.PasswordResetService.OTP_VALID_MINUTES;
import static com.stu.edu.vn.service.PasswordResetService.RESEND_COOLDOWN;

/**
 * Xác minh email của tài khoản mới (trạng thái PENDING -> ACTIVE) bằng mã 6 chữ số.
 * Cùng quy tắc an toàn với đặt lại mật khẩu: mã 5 phút, chỉ lưu mã băm SHA-256 (users.otp_register),
 * đoán sai 5 lần thì hủy mã, tối đa một email mỗi phút.
 * Mã băm dùng tiền tố salt "register:", nên mã đặt lại mật khẩu không thể dùng ở đây (và ngược lại).
 */
@Service
@RequiredArgsConstructor
public class RegistrationVerificationService {

    private static final String SALT_PREFIX = "register:";

    private final UserRepository userRepository;
    private final EmailService emailService;

    /** Sinh mã mới cho người dùng, lưu mã băm và gửi email. Tham gia vào giao dịch của nơi gọi. */
    @Transactional
    public void issueOtp(User user) {

        String otp = PasswordResetService.generateOtp();
        user.setOtpRegister(hash(user.getEmail(), otp));
        System.out.println("MÃ OTP : " + otp);
        user.setOtpRegisterExpires(LocalDateTime.now().plusMinutes(OTP_VALID_MINUTES));
        user.setOtpRegisterAttempts(0);
        emailService.sendRegisterOtp(user.getEmail(), user.getFullName(), otp, OTP_VALID_MINUTES);
    }

    /**
     * Gửi mã mới cho tài khoản còn PENDING, tối đa một lần mỗi 60 giây.
     * Email lạ hoặc đã ACTIVE bị bỏ qua im lặng (nơi gọi trả 200 trong cả hai trường hợp).
     *
     * @throws TooManyRequestsException (429) khi bị hỏi lại trong thời gian chờ
     */
    @Transactional
    public void resendOtp(String rawEmail) {
        String email = normalize(rawEmail);
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || user.getStatus() != UserStatus.PENDING) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getOtpRegisterExpires() != null) {
            LocalDateTime nextAllowedAt = user.getOtpRegisterExpires()
                    .minusMinutes(OTP_VALID_MINUTES)
                    .plus(RESEND_COOLDOWN);
            if (nextAllowedAt.isAfter(now)) {
                long wait = Math.max(1, Duration.between(now, nextAllowedAt).toSeconds() + 1);
                throw new TooManyRequestsException("Vui lòng đợi " + wait + " giây trước khi yêu cầu gửi lại mã OTP");
            }
        }
        issueOtp(user);
    }

    /**
     * Kiểm tra mã và kích hoạt tài khoản. Mọi lỗi đều trả cùng một thông báo.
     * noRollbackFor: bộ đếm đoán sai / việc hủy mã phải được lưu dù ta ném lỗi.
     *
     * @return user đã ACTIVE (đã nạp role)
     */
    @Transactional(noRollbackFor = BadRequestException.class)
    public User verifyAndActivate(String rawEmail, String otp) {
        String email = normalize(rawEmail);
        User user = userRepository.findByEmail(email).orElseThrow(() -> new BadRequestException(INVALID_OTP));
        LocalDateTime now = LocalDateTime.now();

        if (user.getStatus() != UserStatus.PENDING
                || user.getOtpRegister() == null
                || user.getOtpRegisterExpires() == null
                || user.getOtpRegisterExpires().isBefore(now)
                || user.getOtpRegisterAttempts() >= MAX_ATTEMPTS) {
            if (user.getStatus() == UserStatus.PENDING) {
                clearOtp(user);          // mã hết hạn / hết lượt thử: chỉ còn cách "gửi lại"
            }
            throw new BadRequestException(INVALID_OTP);
        }

        boolean matches = MessageDigest.isEqual(
                hash(email, otp).getBytes(StandardCharsets.UTF_8),
                user.getOtpRegister().getBytes(StandardCharsets.UTF_8));
        if (!matches) {
            user.setOtpRegisterAttempts(user.getOtpRegisterAttempts() + 1);
            if (user.getOtpRegisterAttempts() >= MAX_ATTEMPTS) {
                clearOtp(user);
            }
            throw new BadRequestException(INVALID_OTP);
        }

        user.setStatus(UserStatus.ACTIVE);
        user.setVerified(true);
        clearOtp(user);
        return user;
    }

    private void clearOtp(User user) {
        user.setOtpRegister(null);
        user.setOtpRegisterExpires(null);
        user.setOtpRegisterAttempts(0);
    }

    private static String hash(String email, String otp) {
        return PasswordResetService.hash(SALT_PREFIX + email, otp);
    }

    private String normalize(String email) {
        return email.trim().toLowerCase();
    }
}
