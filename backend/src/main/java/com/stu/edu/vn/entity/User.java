package com.stu.edu.vn.entity;

import com.stu.edu.vn.entity.enums.AuthProvider;
import com.stu.edu.vn.entity.enums.UserStatus;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

/**
 * Tài khoản đăng nhập dùng chung cho admin, nhân viên và khách hàng.
 * Hồ sơ khách hàng / nhân viên nằm ở {@link Customer} / {@link Employee},
 * nơi sở hữu khóa ngoại 1-1 (user_id).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
@Entity
@Table(name = "users")
public class User extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(name = "email", nullable = false, unique = true, length = 191)
    private String email;

    /** Mã băm BCrypt. NULL với tài khoản tạo qua đăng nhập Google. */
    @Column(name = "password_hash")
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "auth_provider", nullable = false, length = 20)
    @Builder.Default
    private AuthProvider authProvider = AuthProvider.LOCAL;

    /** Subject ("sub") do nhà cung cấp bên ngoài trả về, ví dụ id tài khoản Google. */
    @Column(name = "provider_id", length = 191)
    private String providerId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_id", nullable = false)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private UserStatus status = UserStatus.ACTIVE;

    @Column(name = "is_verified", nullable = false)
    @Builder.Default
    private boolean verified = false;

    /** SHA-256 dạng hex của mã xác minh email (không bao giờ lưu chính 6 chữ số). */
    @Column(name = "otp_register", length = 64)
    private String otpRegister;

    @Column(name = "otp_register_expires")
    private LocalDateTime otpRegisterExpires;

    /** Số lần đoán sai mã xác minh hiện tại; mã bị hủy sau quá nhiều lần. */
    @Column(name = "otp_register_attempts", nullable = false)
    @Builder.Default
    private int otpRegisterAttempts = 0;

    /** SHA-256 dạng hex của mã đặt lại mật khẩu (không bao giờ lưu chính 6 chữ số). */
    @Column(name = "otp_reset", length = 64)
    private String otpReset;

    @Column(name = "otp_reset_expires")
    private LocalDateTime otpResetExpires;

    /** Số lần đoán sai mã đặt lại hiện tại; mã bị hủy sau quá nhiều lần. */
    @Column(name = "otp_reset_attempts", nullable = false)
    @Builder.Default
    private int otpResetAttempts = 0;

    /** Mã băm của refresh token hiện tại (không bao giờ lưu token gốc). */
    @Column(name = "refresh_token_hash")
    private String refreshTokenHash;
}
