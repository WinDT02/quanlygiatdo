package com.stu.edu.vn.dto;

import jakarta.validation.constraints.NotNull;

/** Nội dung của PUT /api/orders/{id}/assign. employeeId = employees.id (không phải users.id). */
public record AssignEmployeeRequest(
        @NotNull(message = "Vui lòng chọn nhân viên")
        Long employeeId
) {
}
