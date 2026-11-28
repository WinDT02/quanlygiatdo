package com.stu.edu.vn.dto;

import java.util.List;

public record ServiceReviewsResponse(
        Long serviceId,
        /** 1 chữ số thập phân, ví dụ 4.3. Bằng 0.0 khi dịch vụ chưa có đánh giá nào. */
        double averageRating,
        long totalReviews,
        int page,
        int size,
        int totalPages,
        List<ReviewResponse> reviews
) {
}
