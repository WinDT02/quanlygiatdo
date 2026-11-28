package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.enums.OrderStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Nội dung của PUT /api/orders/{id}/status.
 * {@code cashCollected} không bắt buộc: khi là true và trạng thái mới là COMPLETED thì đơn cũng được đánh dấu PAID
 * (khách trả tiền mặt khi nhận đồ). Bị bỏ qua với mọi trạng thái khác.
 */
public record UpdateOrderStatusRequest(
        @NotNull(message = "Vui lòng chọn trạng thái mới")
        OrderStatus status,

        Boolean cashCollected
) {
    public UpdateOrderStatusRequest(OrderStatus status) {
        this(status, null);
    }
}
