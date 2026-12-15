package com.stu.edu.vn.entity.enums;

/**
 * Vòng đời đơn hàng (đã bỏ bước "Đang giặt"; việc giặt nằm trong PROCESSING):
 * <pre>
 * PENDING -> PROCESSING -> DELIVERING -> COMPLETED      (tiệm giao trả qua shipper)
 *            PROCESSING -> COMPLETED                    (khách tự tới tiệm nhận đồ / đơn tại quầy)
 *                          DELIVERING -> PROCESSING     (shipper giao không được, mang đồ về tiệm)
 * PENDING / PROCESSING / DELIVERING -> CANCELLED
 * </pre>
 * COMPLETED và CANCELLED là trạng thái cuối.
 */
public enum OrderStatus {
    PENDING,
    PROCESSING,
    DELIVERING,
    COMPLETED,
    CANCELLED;

    public boolean canTransitionTo(OrderStatus next) {
        return switch (this) {
            case PENDING -> next == PROCESSING || next == CANCELLED;
            case PROCESSING -> next == DELIVERING || next == COMPLETED || next == CANCELLED;
            case DELIVERING -> next == COMPLETED || next == PROCESSING || next == CANCELLED;
            case COMPLETED, CANCELLED -> false;
        };
    }
}
