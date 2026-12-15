package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.Order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
        Long id,
        String status,
        String deliveryMethod,
        String address,
        String note,
        LocalDateTime orderedAt,
        LocalDateTime pickupAt,
        LocalDateTime deliveryAt,
        BigDecimal subtotalAmount,
        BigDecimal discountAmount,
        BigDecimal shippingFee,
        BigDecimal totalAmount,
        String paymentStatus,        // UNPAID | PAID
        LocalDateTime paidAt,
        Integer overweightKg,            // số ký vượt gói (0 = không vượt)
        BigDecimal surchargeAmount,      // tiền phụ thu vượt cân, thu riêng bằng tiền mặt
        LocalDateTime surchargePaidAt,   // null = chưa thu phụ thu
        LocalDateTime refundedAt,        // đơn đã trả tiền rồi bị hủy: null = chờ hoàn tiền
        boolean walkIn,                  // đơn tạo tại quầy cho khách vãng lai
        String surchargeMethod,          // CASH | VNPAY | null (khách chưa chọn cách trả phụ thu)
        String promotionCode,
        boolean reviewed,
        Long customerId,
        String customerName,
        String customerPhone,
        String employeeName,
        Long shipperId,                  // id nhân viên (employees.id) của shipper được giao đơn
        String shipperName,
        String shipperPhone,
        BigDecimal collectedAmount,      // tiền shipper đã thu của khách lúc giao (null = không thu)
        LocalDateTime handoverConfirmedAt, // quản lý đã xác nhận nhận bàn giao từ shipper
        boolean hasDeliveryPhoto,        // có ảnh bàn giao (xem qua GET /api/orders/{id}/delivery-photo)
        BigDecimal amountDue,            // tiền khách còn phải trả (đơn chưa trả + phụ thu chưa trả), shipper thu khi giao
        List<OrderItemResponse> items
) {
    /** Phải gọi khi session Hibernate còn mở (bên trong phương thức service có @Transactional). */
    public static OrderResponse from(Order o) {
        return new OrderResponse(
                o.getId(),
                o.getStatus().name(),
                o.getDeliveryMethod().name(),
                o.getAddress(),
                o.getNote(),
                o.getOrderedAt(),
                o.getPickupAt(),
                o.getDeliveryAt(),
                o.getSubtotalAmount(),
                o.getDiscountAmount(),
                o.getShippingFee(),
                o.getTotalAmount(),
                o.getPaymentStatus().name(),
                o.getPaidAt(),
                o.getOverweightKg(),
                o.getSurchargeAmount(),
                o.getSurchargePaidAt(),
                o.getRefundedAt(),
                WalkInCustomers.isWalkInEmail(o.getCustomer().getUser().getEmail()),
                o.getSurchargeMethod() != null ? o.getSurchargeMethod().name() : null,
                o.getPromotion() != null ? o.getPromotion().getCode() : null,
                o.isReviewed(),
                o.getCustomer().getId(),
                o.getCustomer().getUser().getFullName(),
                o.getCustomer().getPhone(),
                o.getEmployee() != null ? o.getEmployee().getUser().getFullName() : null,
                o.getShipper() != null ? o.getShipper().getId() : null,
                o.getShipper() != null ? o.getShipper().getUser().getFullName() : null,
                o.getShipper() != null ? o.getShipper().getPhone() : null,
                o.getCollectedAmount(),
                o.getHandoverConfirmedAt(),
                o.getDeliveryAt() != null,       // chỉ shipper giao xong mới ghi deliveryAt, và luôn kèm ảnh
                o.calculateAmountDue(),
                o.getItems().stream().map(OrderItemResponse::from).toList());
    }
}
