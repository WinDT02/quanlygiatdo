package com.stu.edu.vn.dto;

/** Một gói bán chạy: số đơn (không tính đơn hủy) có gói này trong khoảng thời gian được hỏi. */
public record BestSellerResponse(
        Long serviceId,
        String serviceName,
        long orderCount
) {
}
