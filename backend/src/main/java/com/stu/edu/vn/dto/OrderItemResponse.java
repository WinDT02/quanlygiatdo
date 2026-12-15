package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.OrderItem;

import java.math.BigDecimal;

public record OrderItemResponse(
        Long id,
        Long serviceId,
        String serviceName,
        String unit,
        Integer quantity,
        BigDecimal unitPrice,   // giá chụp lại tại thời điểm đặt đơn
        Integer declaredKg,     // số kg khách khai (gói tính theo kg), null với dịch vụ tính theo cái
        Integer maxKg,          // sức chứa hiện tại của gói, để hiển thị "6/6 kg"
        BigDecimal extraFee,    // tiền kg khai vượt sức chứa gói
        BigDecimal lineTotal
) {
    public static OrderItemResponse from(OrderItem item) {
        return new OrderItemResponse(
                item.getId(),
                item.getService().getId(),
                item.getService().getName(),
                item.getService().getUnit(),
                item.getQuantity(),
                item.getUnitPrice(),
                item.getDeclaredKg(),
                item.getService().getMaxKg(),
                item.getExtraFee() != null ? item.getExtraFee() : BigDecimal.ZERO,
                item.getLineTotal());
    }
}
