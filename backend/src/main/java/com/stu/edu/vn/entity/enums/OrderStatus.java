package com.stu.edu.vn.entity.enums;

/**
 * Vòng đời đơn hàng:
 * <pre>
 * PENDING -> PROCESSING -> WASHING -> COMPLETED
 * PENDING / PROCESSING / WASHING -> CANCELLED
 * </pre>
 * PROCESSING cũng có thể chuyển thẳng sang COMPLETED (giống hệ thống cũ).
 * COMPLETED và CANCELLED là trạng thái cuối.
 */
public enum OrderStatus {
    PENDING,
    PROCESSING,
    WASHING,
    COMPLETED,
    CANCELLED;

    public boolean canTransitionTo(OrderStatus next) {
        return switch (this) {
            case PENDING -> next == PROCESSING || next == CANCELLED;
            case PROCESSING -> next == WASHING || next == COMPLETED || next == CANCELLED;
            case WASHING -> next == COMPLETED || next == CANCELLED;
            case COMPLETED, CANCELLED -> false;
        };
    }
}
