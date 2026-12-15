package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.AuthResponse;
import com.stu.edu.vn.dto.GoogleLoginRequest;
import com.stu.edu.vn.dto.VerifyRegisterRequest;
import com.stu.edu.vn.dto.LoginRequest;
import com.stu.edu.vn.dto.RegisterRequest;
import com.stu.edu.vn.dto.UserResponse;
import com.stu.edu.vn.entity.Customer;
import com.stu.edu.vn.entity.Role;
import com.stu.edu.vn.entity.User;
import com.stu.edu.vn.entity.enums.AuthProvider;
import com.stu.edu.vn.entity.enums.RoleName;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.exception.AccountNotActivatedException;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.ConflictException;
import com.stu.edu.vn.exception.EmailAlreadyExistsException;
import com.stu.edu.vn.exception.UnauthorizedException;
import com.stu.edu.vn.repository.CustomerRepository;
import com.stu.edu.vn.repository.EmployeeRepository;
import com.stu.edu.vn.repository.RoleRepository;
import com.stu.edu.vn.repository.UserRepository;
import com.stu.edu.vn.security.GoogleTokenVerifier;
import com.stu.edu.vn.security.GoogleUserInfo;
import com.stu.edu.vn.security.JwtTokenProvider;
import com.stu.edu.vn.security.LoginAttemptService;
import com.stu.edu.vn.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final EmployeeRepository employeeRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final RegistrationVerificationService registrationVerificationService;
    private final LoginAttemptService loginAttemptService;

    /**
     * Tạo tài khoản CUSTOMER ở trạng thái PENDING cùng hồ sơ Customer liên kết (1-1 qua user_id),
     * trong một giao dịch, và gửi email mã 6 chữ số. Không cấp token: tài khoản chỉ đăng nhập được sau khi
     * {@link #verifyRegister} kích hoạt nó.
     */
    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new BadRequestException("Mật khẩu nhập lại không khớp");
        }

        String email = normalizeEmail(request.email());
        User existing = userRepository.findByEmail(email).orElse(null);
        if (existing != null) {
            if (existing.getStatus() == UserStatus.PENDING) {
                throw new ConflictException(
                        "Email này đã đăng ký nhưng chưa xác thực. Vui lòng nhập mã OTP hoặc yêu cầu gửi lại mã.");
            }
            throw new EmailAlreadyExistsException(email);
        }

        Role customerRole = roleRepository.findByName(RoleName.CUSTOMER)
                .orElseThrow(() -> new IllegalStateException("Role CUSTOMER chưa có trong bảng roles"));

        User user = userRepository.save(User.builder()
                .fullName(request.fullName().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .role(customerRole)
                .authProvider(AuthProvider.LOCAL)
                .status(UserStatus.PENDING)
                .verified(false)
                .build());

        // số điện thoại / địa chỉ không hỏi lúc đăng ký: khách nhập khi đặt đơn đầu tiên hoặc trong trang Hồ sơ
        Customer customer = customerRepository.save(Customer.builder()
                .user(user)
                .build());

        registrationVerificationService.issueOtp(user);

        return toUserResponse(user, customer.getPhone(), customer.getAddress());
    }

    /**
     * Xác thực qua Spring Security (kiểm tra BCrypt, kiểm tra tài khoản bị khóa),
     * rồi cấp access token.
     * Sai thông tin đăng nhập -> BadCredentialsException (401); tài khoản bị khóa -> DisabledException (403).
     */
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        loginAttemptService.checkNotLocked(email);   // sai quá nhiều lần -> khóa tạm email này (429)
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.password()));
        } catch (BadCredentialsException ex) {
            loginAttemptService.recordFailure(email);
            throw ex;
        } catch (DisabledException ex) {
            RuntimeException reason = explainDisabledAccount(email, request.password(), ex);
            if (reason instanceof BadCredentialsException) {
                loginAttemptService.recordFailure(email);
            }
            throw reason;
        }
        loginAttemptService.reset(email);

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        String token = jwtTokenProvider.generateToken(principal);

        return AuthResponse.bearer(token, jwtTokenProvider.getExpiresInSeconds(), getCurrentUser(principal.getId()));
    }

    /**
     * Spring Security từ chối tài khoản không ACTIVE trước khi kiểm tra mật khẩu. Để lý do chỉ được
     * tiết lộ cho người biết mật khẩu, ta kiểm tra ở đây: sai mật khẩu -> 401 chung chung; đúng mật khẩu ->
     * "chưa kích hoạt" (PENDING) hoặc "đã bị khóa" (BANNED).
     */
    private RuntimeException explainDisabledAccount(String email, String rawPassword, DisabledException original) {
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || user.getPasswordHash() == null
                || !passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            return new BadCredentialsException("Bad credentials");
        }
        return user.getStatus() == UserStatus.PENDING ? new AccountNotActivatedException() : original;
    }

    /**
     * Bước 2 của đăng ký: kiểm tra mã email, kích hoạt tài khoản và đăng nhập luôn cho khách.
     * Cố ý không dùng @Transactional: việc kích hoạt được commit trong {@link RegistrationVerificationService}
     * (nhập sai mã vẫn phải tính là một lần thử), sau đó mới cấp token.
     */
    public AuthResponse verifyRegister(VerifyRegisterRequest request) {
        User user = registrationVerificationService.verifyAndActivate(request.email(), request.otp());
        String token = jwtTokenProvider.generateToken(UserPrincipal.from(user));
        return AuthResponse.bearer(token, jwtTokenProvider.getExpiresInSeconds(), getCurrentUser(user.getId()));
    }

    /**
     * Đăng nhập (hoặc tự đăng ký ở lần đầu) bằng Google ID token do ứng dụng React gửi lên.
     * <ol>
     *   <li>token được {@link GoogleTokenVerifier} kiểm tra (chữ ký, hạn dùng, client id của ta);</li>
     *   <li>tài khoản Google đã biết (provider GOOGLE + sub) -> đăng nhập;</li>
     *   <li>tài khoản chưa biết -> tạo CUSTOMER không mật khẩu cùng hồ sơ Customer;</li>
     *   <li>email đã thuộc về tài khoản khác -> 409. Ta KHÔNG tự liên kết, vì đăng ký
     *       thường chưa xác minh email, nên liên kết sẽ cho phép bất kỳ ai chiếm tài khoản
     *       bằng cách đăng ký trước với email của người khác.</li>
     * </ol>
     * Tài khoản bị khóa -> DisabledException (403), giống đăng nhập bằng mật khẩu.
     */
    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        GoogleUserInfo info = googleTokenVerifier.verify(request.idToken());
        if (info.email() == null || !info.emailVerified()) {
            throw new UnauthorizedException("Email của tài khoản Google chưa được xác minh");
        }
        String email = normalizeEmail(info.email());

        User user = userRepository.findByAuthProviderAndProviderId(AuthProvider.GOOGLE, info.subject()).orElse(null);
        if (user == null) {
            if (userRepository.existsByEmail(email)) {
                throw new ConflictException(
                        "Email này đã được đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng email và mật khẩu.");
            }
            user = createGoogleCustomer(info, email);
        }

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new DisabledException("Account is banned");
        }

        UserPrincipal principal = UserPrincipal.from(user);
        String token = jwtTokenProvider.generateToken(principal);
        return AuthResponse.bearer(token, jwtTokenProvider.getExpiresInSeconds(), getCurrentUser(user.getId()));
    }

    private User createGoogleCustomer(GoogleUserInfo info, String email) {
        Role customerRole = roleRepository.findByName(RoleName.CUSTOMER)
                .orElseThrow(() -> new IllegalStateException("Role CUSTOMER chưa có trong bảng roles"));

        String fullName = (info.name() == null || info.name().isBlank())
                ? email.substring(0, email.indexOf('@'))
                : info.name().trim();

        User user = userRepository.save(User.builder()
                .fullName(fullName)
                .email(email)
                .passwordHash(null)                    // Tài khoản Google không có mật khẩu
                .role(customerRole)
                .authProvider(AuthProvider.GOOGLE)
                .providerId(info.subject())
                .status(UserStatus.ACTIVE)
                .verified(true)                        // Google đã xác minh email
                .build());

        customerRepository.save(Customer.builder().user(user).build());
        return user;
    }

    /** Hồ sơ của người dùng xác định bởi JWT (id lấy từ security context, không bao giờ từ client). */
    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + userId));

        String phone = null;
        String address = null;
        if (user.getRole().getName() == RoleName.CUSTOMER) {
            var customer = customerRepository.findByUserId(userId).orElse(null);
            if (customer != null) {
                phone = customer.getPhone();
                address = customer.getAddress();
            }
        } else {
            var employee = employeeRepository.findByUserId(userId).orElse(null);
            if (employee != null) {
                phone = employee.getPhone();
                address = employee.getAddress();
            }
        }
        return toUserResponse(user, phone, address);
    }

    private UserResponse toUserResponse(User user, String phone, String address) {
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole().getName().name(),
                user.getStatus().name(),
                user.getAuthProvider().name(),
                phone,
                address);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
