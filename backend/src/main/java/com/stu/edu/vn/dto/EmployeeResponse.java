package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.Employee;

import java.time.LocalDateTime;

/**
 * Nhân viên cho các màn hình quản trị. {@code id} là id EMPLOYEE (giá trị mà PUT /api/orders/{id}/assign cần),
 * {@code userId} là id tài khoản đăng nhập (giá trị mà PUT /api/admin/users/{id}/status cần).
 */
public record EmployeeResponse(
        Long id,
        Long userId,
        String fullName,
        String email,
        String phone,
        String address,
        String status,          // ACTIVE | BANNED
        String role,            // ADMIN | EMPLOYEE
        LocalDateTime createdAt
) {
    /** User của nhân viên phải được nạp sẵn (các truy vấn repository đã dùng join fetch). */
    public static EmployeeResponse from(Employee employee) {
        return new EmployeeResponse(
                employee.getId(),
                employee.getUser().getId(),
                employee.getUser().getFullName(),
                employee.getUser().getEmail(),
                employee.getPhone(),
                employee.getAddress(),
                employee.getUser().getStatus().name(),
                employee.getUser().getRole().getName().name(),
                employee.getCreatedAt());
    }
}
