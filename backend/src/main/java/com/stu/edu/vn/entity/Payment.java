package com.stu.edu.vn.entity;

import com.stu.edu.vn.entity.enums.PaymentPurpose;
import com.stu.edu.vn.entity.enums.PaymentStatus;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;

/**
 * Một lần thanh toán (VNPay). Một đơn có thể có nhiều lần thử (thất bại / bỏ dở + tối đa một lần có hiệu lực).
 * {@code txnRef} là vnp_TxnRef ta gửi cho VNPay; callback dựa vào đó để tìm lại dòng này.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
@Entity
@Table(name = "payments")
public class Payment extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    /** Trả tiền đơn hàng hay tiền phụ thu vượt cân. */
    @Enumerated(EnumType.STRING)
    @Column(name = "purpose", nullable = false, length = 20)
    @Builder.Default
    private PaymentPurpose purpose = PaymentPurpose.ORDER;

    @Column(name = "txn_ref", nullable = false, unique = true, length = 64)
    private String txnRef;

    /** Số tiền (VND), sao chép từ đơn hàng lúc tạo lần thanh toán. */
    @Column(name = "amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private PaymentStatus status = PaymentStatus.PENDING;

    /** vnp_TransactionNo: mã giao dịch của riêng VNPay. */
    @Column(name = "gateway_txn_no", length = 50)
    private String gatewayTxnNo;

    /** vnp_ResponseCode ("00" = thành công). */
    @Column(name = "response_code", length = 10)
    private String responseCode;

    @Column(name = "bank_code", length = 20)
    private String bankCode;

    /** vnp_PayDate do VNPay gửi (yyyyMMddHHmmss). */
    @Column(name = "pay_date", length = 14)
    private String payDate;
}
