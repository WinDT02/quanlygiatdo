package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.Review;

import java.time.LocalDateTime;
import java.util.List;

/** Đánh giá cho trang quản lý (ADMIN / EMPLOYEE): kèm đơn, các gói trong đơn và câu trả lời của tiệm. */
public record StaffReviewResponse(
        Long id,
        Long orderId,
        Integer rating,
        String comment,
        String customerName,
        List<String> serviceNames,
        String replyContent,
        LocalDateTime repliedAt,
        boolean hidden,
        LocalDateTime createdAt
) {
    /** Gọi trong phương thức @Transactional (đọc quan hệ lazy của đơn). */
    public static StaffReviewResponse from(Review r) {
        return new StaffReviewResponse(
                r.getId(),
                r.getOrder().getId(),
                r.getRating(),
                r.getComment(),
                r.getCustomer().getUser().getFullName(),
                r.getOrder().getItems().stream().map(i -> i.getService().getName()).distinct().toList(),
                r.getReplyContent(),
                r.getRepliedAt(),
                r.isHidden(),
                r.getCreatedAt());
    }
}
