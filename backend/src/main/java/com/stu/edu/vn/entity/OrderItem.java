package com.stu.edu.vn.entity;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
@Entity
@Table(name = "order_items")
public class OrderItem extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "service_id", nullable = false)
    private LaundryService service;

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    /** Số kg khách khai khi đặt gói tính theo kg (null với dịch vụ tính theo cái/đôi). */
    @Column(name = "declared_kg")
    private Integer declaredKg;

    /** Giá chụp lại từ database (không bao giờ từ client) tại thời điểm đặt đơn. */
    @Column(name = "unit_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal unitPrice;

    /** Tiền phần kg khai vượt sức chứa của gói, tính lúc đặt = (declaredKg - maxKg) x phí mỗi kg. */
    @Column(name = "extra_fee", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal extraFee = BigDecimal.ZERO;

    public BigDecimal getLineTotal() {
        BigDecimal extra = extraFee != null ? extraFee : BigDecimal.ZERO;
        return unitPrice.multiply(BigDecimal.valueOf(quantity)).add(extra);
    }
}
