package com.stu.edu.vn.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record DashboardStatsResponse(
        /** Tổng total_amount của các đơn COMPLETED (từ trước đến nay). */
        BigDecimal totalRevenue,
        long totalOrders,
        /** Luôn có đủ 5 trạng thái (bằng 0 nếu rỗng): PENDING, PROCESSING, DELIVERING, COMPLETED, CANCELLED. */
        Map<String, Long> ordersByStatus,
        long totalCustomers,
        long newCustomersToday,
        long newCustomersLast7Days,
        /** Ngày cũ nhất trước, luôn có 7 phần tử kết thúc ở hôm nay. Doanh thu các đơn COMPLETED gom theo ngày đặt. */
        List<DailyRevenueResponse> revenueLast7Days
) {
}
