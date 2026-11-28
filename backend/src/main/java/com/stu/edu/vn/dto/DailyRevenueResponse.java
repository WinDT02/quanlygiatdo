package com.stu.edu.vn.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Một điểm của biểu đồ doanh thu 7 ngày. Ngày không có đơn trả về 0. */
public record DailyRevenueResponse(
        LocalDate date,
        BigDecimal revenue,
        long orderCount
) {
}
