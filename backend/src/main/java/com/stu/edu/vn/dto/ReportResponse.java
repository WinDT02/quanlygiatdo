package com.stu.edu.vn.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Báo cáo của trang Thống kê (ADMIN) cho một năm, kèm chi tiết một tháng được chọn.
 * Doanh thu = đơn COMPLETED (tiền đơn + phụ thu), gom theo tháng đặt đơn.
 * Khách mới = khách có đơn đầu tiên (không tính đơn hủy) rơi vào tháng đó; khách quay lại = có đơn trong tháng
 * và đã từng đặt trước tháng đó.
 */
public record ReportResponse(
        int year,
        int month,                                 // tháng đang xem chi tiết (1-12)
        List<MonthRow> months,                     // luôn đủ 12 tháng
        BigDecimal yearRevenue,
        BigDecimal previousYearRevenue,
        long yearOrders,
        long yearNewCustomers,
        long yearReturningCustomers,
        List<ServiceUsage> topServicesOfYear,
        List<ServiceUsage> topServicesOfMonth
) {

    public record MonthRow(
            int month,
            BigDecimal revenue,
            long completedOrders,
            BigDecimal previousYearRevenue,        // cùng tháng năm trước, để so sánh
            Double changeFromPreviousMonthPercent, // null khi tháng trước bằng 0
            long newCustomers,
            long returningCustomers
    ) {
    }

    public record ServiceUsage(
            Long serviceId,
            String serviceName,
            String unit,
            long orderCount,
            long quantity,
            long totalKg,
            BigDecimal revenue
    ) {
    }
}
