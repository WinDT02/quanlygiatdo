package com.stu.edu.vn.entity;

import com.stu.edu.vn.entity.enums.ServiceStatus;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;

/**
 * Một dịch vụ giặt trong danh mục (bảng "services").
 * Đặt tên LaundryService để không nhầm với các lớp tầng service của Spring.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
@Entity
@Table(name = "services")
public class LaundryService extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "price", nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(name = "unit", nullable = false, length = 50)
    @Builder.Default
    private String unit = "kg";

    /**
     * Số kg tối đa đã gồm trong giá gói (ví dụ gói 6 kg = 6). Null = dịch vụ không tính theo kg (giặt giày, chăn...).
     * Khách được chỉnh số kg ước tính; phần vượt số này tính thêm theo phí mỗi kg.
     */
    @Column(name = "max_kg")
    private Integer maxKg;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private ServiceStatus status = ServiceStatus.ACTIVE;
}
