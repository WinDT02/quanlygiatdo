package com.stu.edu.vn.dto;

import jakarta.validation.constraints.NotNull;

/** Nội dung của PUT /api/orders/{id}/shipper: id nhân viên (EmployeeResponse.id) có vai trò SHIPPER. */
public record AssignShipperRequest(
        @NotNull(message = "Vui lòng chọn shipper")
        Long shipperId
) {
}
