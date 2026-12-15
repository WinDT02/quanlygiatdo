package com.stu.edu.vn.entity;

import com.stu.edu.vn.entity.enums.DeliveryMethod;
import com.stu.edu.vn.entity.enums.OrderPaymentStatus;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.entity.enums.SurchargeMethod;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Một đơn giặt. Thay thế cặp DatLich (đặt lịch) + DonHang (đơn hàng) của hệ thống cũ.
 * <pre>
 * subtotalAmount = sum(item.quantity * item.unitPrice)
 * totalAmount    = subtotalAmount - discountAmount + shippingFee
 * </pre>
 * Phụ thu vượt cân (surchargeAmount) được lưu riêng, không cộng vào totalAmount.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
@Entity
@Table(name = "orders")
public class Order extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    /** Nhân viên phụ trách đơn (không bắt buộc, được gán sau). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_id")
    private Employee employee;

    /** Shipper được giao đơn này: tới lấy đồ và/hoặc giao trả đồ (tài khoản vai trò SHIPPER). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shipper_id")
    private Employee shipper;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "promotion_id")
    private Promotion promotion;

    /** Địa chỉ lấy đồ (là địa chỉ tiệm khi khách tự mang đồ đến). */
    @Column(name = "address", nullable = false, length = 500)
    private String address;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_method", nullable = false, length = 20)
    @Builder.Default
    private DeliveryMethod deliveryMethod = DeliveryMethod.PICKUP;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private OrderStatus status = OrderStatus.PENDING;

    @Column(name = "ordered_at", nullable = false)
    @Builder.Default
    private LocalDateTime orderedAt = LocalDateTime.now();

    @Column(name = "pickup_at")
    private LocalDateTime pickupAt;

    /** Lúc shipper bàn giao đồ cho khách thành công (kèm ảnh chụp, lưu ở cột delivery_photo). */
    @Column(name = "delivery_at")
    private LocalDateTime deliveryAt;

    /** Số tiền shipper thu của khách lúc giao (tiền đơn chưa trả + phụ thu chưa trả). Null = không thu gì. */
    @Column(name = "collected_amount", precision = 12, scale = 2)
    private BigDecimal collectedAmount;

    /** Lúc quản lý xác nhận đã nhận bàn giao (tiền + đơn) từ shipper. Null = thông báo còn chờ xem. */
    @Column(name = "handover_confirmed_at")
    private LocalDateTime handoverConfirmedAt;

    @Column(name = "subtotal_amount", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal subtotalAmount = BigDecimal.ZERO;

    @Column(name = "discount_amount", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(name = "shipping_fee", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal shippingFee = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    @Builder.Default
    private OrderPaymentStatus paymentStatus = OrderPaymentStatus.UNPAID;

    /** Thời điểm cổng thanh toán xác nhận đã thanh toán. */
    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    /** Số ký vượt quá gói đã đặt, do nhân viên nhập sau khi cân đồ (0 = không vượt). */
    @Column(name = "overweight_kg", nullable = false)
    @Builder.Default
    private Integer overweightKg = 0;

    /**
     * Tiền phụ thu vượt cân = overweightKg x phí mỗi ký. Nằm RIÊNG với totalAmount (không đi qua VNPay),
     * khách trả tiền mặt khi nhận lại đồ.
     */
    @Column(name = "surcharge_amount", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal surchargeAmount = BigDecimal.ZERO;

    /** Thời điểm nhân viên thu xong tiền phụ thu (null = chưa thu). */
    @Column(name = "surcharge_paid_at")
    private LocalDateTime surchargePaidAt;

    /** Thời điểm nhân viên xác nhận đã hoàn tiền cho đơn đã thanh toán rồi bị hủy (null = chưa hoàn). */
    @Column(name = "refunded_at")
    private LocalDateTime refundedAt;
    /** Cách khách chọn trả phụ thu (null = khách chưa chọn). */
    @Enumerated(EnumType.STRING)
    @Column(name = "surcharge_method", length = 10)
    private SurchargeMethod surchargeMethod;

    /** Đặt true khi khách đã gửi đánh giá cho đơn này. */
    @Column(name = "is_reviewed", nullable = false)
    @Builder.Default
    private boolean reviewed = false;

    /** Cờ xóa mềm. */
    @Column(name = "is_deleted", nullable = false)
    @Builder.Default
    private boolean deleted = false;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();

    /** Tiền khách còn phải trả: tiền đơn (khi chưa thanh toán) + phụ thu (khi có và chưa trả). Đơn đã hủy = 0. */
    public BigDecimal calculateAmountDue() {
        BigDecimal due = BigDecimal.ZERO;
        if (status == OrderStatus.CANCELLED) {
            return due;
        }
        if (paymentStatus == OrderPaymentStatus.UNPAID) {
            due = due.add(totalAmount);
        }
        if (surchargeAmount != null && surchargeAmount.signum() > 0 && surchargePaidAt == null) {
            due = due.add(surchargeAmount);
        }
        return due;
    }

    /** Giữ cho hai phía của quan hệ luôn đồng bộ. */
    public void addItem(OrderItem item) {
        items.add(item);
        item.setOrder(this);
    }

    public void removeItem(OrderItem item) {
        items.remove(item);
        item.setOrder(null);
    }
}
