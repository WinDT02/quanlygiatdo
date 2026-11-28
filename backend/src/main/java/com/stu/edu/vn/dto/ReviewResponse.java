package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.Review;

import java.time.LocalDateTime;

/** Chỉ trả thông tin công khai an toàn: tên người đánh giá, không có email hay số điện thoại. */
public record ReviewResponse(
        Long id,
        Long orderId,
        Integer rating,
        String comment,
        String customerName,
        String replyContent,
        LocalDateTime repliedAt,
        LocalDateTime createdAt
) {
    /** Gọi bên trong phương thức service có @Transactional (vì đọc các quan hệ lazy). */
    public static ReviewResponse from(Review r) {
        return new ReviewResponse(
                r.getId(),
                r.getOrder().getId(),
                r.getRating(),
                r.getComment(),
                r.getCustomer().getUser().getFullName(),
                r.getReplyContent(),
                r.getRepliedAt(),
                r.getCreatedAt());
    }
}
