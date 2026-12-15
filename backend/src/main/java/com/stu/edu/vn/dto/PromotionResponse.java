package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.LaundryService;
import com.stu.edu.vn.entity.Promotion;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PromotionResponse(
        Long id,
        String code,
        String title,
        String subtitle,
        String description,
        String type,                // PROMOTION | EVENT
        BigDecimal discountPercent,
        LocalDateTime startDate,
        LocalDateTime endDate,
        boolean active,             // công tắc bật/tắt của admin
        boolean usableNow,          // đang bật VÀ nằm trong khoảng ngày hiệu lực, tại thời điểm gửi request
        List<Long> serviceIds,      // các gói được áp dụng; rỗng = mọi gói
        List<String> serviceNames
) {
    public static PromotionResponse from(Promotion p, LocalDateTime now) {
        return new PromotionResponse(
                p.getId(),
                p.getCode(),
                p.getTitle(),
                p.getSubtitle(),
                p.getDescription(),
                p.getType().name(),
                p.getDiscountPercent(),
                p.getStartDate(),
                p.getEndDate(),
                p.isActive(),
                p.isUsableAt(now),
                p.getServices().stream().map(LaundryService::getId).sorted().toList(),
                p.getServices().stream().sorted(java.util.Comparator.comparing(LaundryService::getId))
                        .map(LaundryService::getName).toList());
    }
}
