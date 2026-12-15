package com.stu.edu.vn.service;

import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.dto.UpdateEmployeeRequest;
import com.stu.edu.vn.dto.CreateEmployeeRequest;
import com.stu.edu.vn.dto.EmployeeCreatedResponse;
import com.stu.edu.vn.dto.EmployeeResponse;
import com.stu.edu.vn.entity.Employee;
import com.stu.edu.vn.entity.Role;
import com.stu.edu.vn.entity.User;
import com.stu.edu.vn.entity.enums.AuthProvider;
import com.stu.edu.vn.entity.enums.RoleName;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.exception.EmailAlreadyExistsException;
import com.stu.edu.vn.repository.EmployeeRepository;
import com.stu.edu.vn.repository.RoleRepository;
import com.stu.edu.vn.repository.UserRepository;
import com.stu.edu.vn.util.TemporaryPasswordGenerator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    /** @param status null = mọi nhân viên, ngược lại chỉ các tài khoản có trạng thái đó. */
    @Transactional(readOnly = true)
    public List<EmployeeResponse> list(UserStatus status) {
        List<Employee> employees = (status == null)
                ? employeeRepository.findAllWithUser()
                : employeeRepository.findAllWithUserByStatus(status);
        return employees.stream().map(EmployeeResponse::from).toList();
    }

    /** Shipper đang hoạt động, để ADMIN / EMPLOYEE chọn người giao đơn. */
    @Transactional(readOnly = true)
    public List<EmployeeResponse> activeShippers() {
        return employeeRepository.findAllWithUserByStatus(UserStatus.ACTIVE).stream()
                .filter(e -> e.getUser().getRole().getName() == RoleName.SHIPPER)
                .map(EmployeeResponse::from)
                .toList();
    }

    /** Tạo tài khoản đăng nhập (vai trò EMPLOYEE hoặc SHIPPER) cùng hồ sơ Employee (1-1 qua user_id), trong một giao dịch. */
    @Transactional
    public EmployeeCreatedResponse create(CreateEmployeeRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new EmailAlreadyExistsException(email);
        }

        // chỉ tạo được nhân viên giặt hoặc shipper; tài khoản ADMIN không tạo qua đây
        RoleName roleName = request.role() == RoleName.SHIPPER ? RoleName.SHIPPER : RoleName.EMPLOYEE;
        Role employeeRole = roleRepository.findByName(roleName)
                .orElseThrow(() -> new IllegalStateException("Role " + roleName + " chưa có trong bảng roles"
                        + (roleName == RoleName.SHIPPER ? " (chạy file migration_step14 để thêm)" : "")));

        boolean generated = request.password() == null || request.password().isBlank();
        String rawPassword = generated ? TemporaryPasswordGenerator.generate() : request.password();

        User user = userRepository.save(User.builder()
                .fullName(request.fullName().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(rawPassword))
                .role(employeeRole)
                .authProvider(AuthProvider.LOCAL)
                .status(UserStatus.ACTIVE)
                .verified(true)          // do admin tạo nên không cần xác minh qua email
                .build());

        Employee employee = employeeRepository.save(Employee.builder()
                .user(user)
                .phone(blankToNull(request.phone()))
                .address(blankToNull(request.address()))
                .build());

        return new EmployeeCreatedResponse(EmployeeResponse.from(employee), generated ? rawPassword : null);
    }

    /**
     * ADMIN sửa họ tên, số điện thoại, địa chỉ của nhân viên; có thể đặt lại mật khẩu (sinh mật khẩu tạm mới).
     * Đặt lại mật khẩu thì các phiên đăng nhập cũ không bị đá ra ngay (token còn hạn tối đa 1 giờ).
     */
    @Transactional
    public EmployeeCreatedResponse update(Long id, UpdateEmployeeRequest request) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhân viên"));
        User user = employee.getUser();
        user.setFullName(request.fullName().trim());
        employee.setPhone(blankToNull(request.phone()));
        employee.setAddress(blankToNull(request.address()));

        String temporaryPassword = null;
        if (Boolean.TRUE.equals(request.resetPassword())) {
            temporaryPassword = TemporaryPasswordGenerator.generate();
            user.setPasswordHash(passwordEncoder.encode(temporaryPassword));
            user.setAuthProvider(AuthProvider.LOCAL);
        }
        return new EmployeeCreatedResponse(EmployeeResponse.from(employee), temporaryPassword);
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
