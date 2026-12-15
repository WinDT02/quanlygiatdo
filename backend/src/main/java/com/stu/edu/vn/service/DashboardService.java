package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.DailyRevenueResponse;
import com.stu.edu.vn.dto.DashboardStatsResponse;
import com.stu.edu.vn.dto.ReportResponse;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.repository.CustomerRepository;
import com.stu.edu.vn.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Set;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final int DEFAULT_CHART_DAYS = 7;
    private static final int MAX_CHART_DAYS = 92;

    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;

    @Transactional(readOnly = true)
    public DashboardStatsResponse getStats() {
        return getStats(DEFAULT_CHART_DAYS);
    }

    /**
     * @param chartDays độ dài chuỗi doanh thu (1..92). Trang thống kê admin hỏi 31 ngày, đủ cho
     *                  "hôm nay", "7 ngày qua" và "tháng này"; trường vẫn giữ tên cũ revenueLast7Days.
     */
    @Transactional(readOnly = true)
    public DashboardStatsResponse getStats(int chartDays) {
        int days = Math.min(Math.max(chartDays, 1), MAX_CHART_DAYS);
        LocalDate today = LocalDate.now();
        LocalDateTime startOfToday = today.atStartOfDay();
        LocalDateTime chartStart = today.minusDays(days - 1L).atStartOfDay();
        LocalDateTime last7Start = today.minusDays(6).atStartOfDay();

        // doanh thu: chỉ tính đơn COMPLETED
        BigDecimal totalRevenue = orderRepository.sumTotalAmountByStatus(OrderStatus.COMPLETED);
        if (totalRevenue == null) {
            totalRevenue = BigDecimal.ZERO;
        }

        // số đơn theo trạng thái (đủ mọi trạng thái, kể cả bằng 0)
        Map<String, Long> ordersByStatus = new LinkedHashMap<>();
        for (OrderStatus status : OrderStatus.values()) {
            ordersByStatus.put(status.name(), 0L);
        }
        orderRepository.countGroupedByStatus()
                .forEach(row -> ordersByStatus.put(row.getStatus().name(), row.getTotal()));
        long totalOrders = ordersByStatus.values().stream().mapToLong(Long::longValue).sum();

        return new DashboardStatsResponse(
                totalRevenue,
                totalOrders,
                ordersByStatus,
                customerRepository.count(),
                customerRepository.countByCreatedAtGreaterThanEqual(startOfToday),
                customerRepository.countByCreatedAtGreaterThanEqual(last7Start),
                revenueLastDays(today, chartStart, days));
    }

    // ------------------------------------------------------------------ báo cáo theo năm / tháng

    /**
     * Báo cáo một năm: doanh thu 12 tháng (so với tháng trước và cùng kỳ năm trước), khách mới / khách quay lại theo tháng,
     * các gói được dùng nhiều nhất trong năm và trong tháng {@code month}.
     */
    @Transactional(readOnly = true)
    public ReportResponse getReport(int year, int month) {
        int safeYear = Math.min(Math.max(year, 2000), 2100);
        int safeMonth = Math.min(Math.max(month, 1), 12);
        LocalDateTime yearStart = LocalDate.of(safeYear, 1, 1).atStartOfDay();
        LocalDateTime nextYearStart = yearStart.plusYears(1);
        LocalDateTime previousYearStart = yearStart.minusYears(1);

        // doanh thu theo tháng (năm nay và năm trước)
        BigDecimal[] revenue = zeros();
        BigDecimal[] previousRevenue = zeros();
        long[] completed = new long[12];
        orderRepository.findRevenueRowsBetween(OrderStatus.COMPLETED, yearStart, nextYearStart).forEach(row -> {
            int m = row.getOrderedAt().getMonthValue() - 1;
            revenue[m] = revenue[m].add(row.getTotalAmount());
            completed[m]++;
        });
        orderRepository.findRevenueRowsBetween(OrderStatus.COMPLETED, previousYearStart, yearStart).forEach(row -> {
            int m = row.getOrderedAt().getMonthValue() - 1;
            previousRevenue[m] = previousRevenue[m].add(row.getTotalAmount());
        });

        // khách mới / khách quay lại: cần ngày đặt đầu tiên của mỗi khách (mọi năm)
        Map<Long, LocalDateTime> firstOrderAt = new HashMap<>();
        List<Set<Long>> customersByMonth = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            customersByMonth.add(new HashSet<>());
        }
        orderRepository.findCustomerOrderRows(OrderStatus.CANCELLED).forEach(row -> {
            firstOrderAt.merge(row.getCustomerId(), row.getOrderedAt(), (a1, b1) -> a1.isBefore(b1) ? a1 : b1);
            if (!row.getOrderedAt().isBefore(yearStart) && row.getOrderedAt().isBefore(nextYearStart)) {
                customersByMonth.get(row.getOrderedAt().getMonthValue() - 1).add(row.getCustomerId());
            }
        });
        long[] newCustomers = new long[12];
        long[] returningCustomers = new long[12];
        Set<Long> yearNew = new HashSet<>();
        Set<Long> yearReturning = new HashSet<>();
        for (int i = 0; i < 12; i++) {
            LocalDateTime monthStart = yearStart.plusMonths(i);
            for (Long customerId : customersByMonth.get(i)) {
                if (firstOrderAt.get(customerId).isBefore(monthStart)) {
                    returningCustomers[i]++;
                } else {
                    newCustomers[i]++;
                }
                if (firstOrderAt.get(customerId).isBefore(yearStart)) {
                    yearReturning.add(customerId);
                } else {
                    yearNew.add(customerId);
                }
            }
        }

        List<ReportResponse.MonthRow> months = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            Double change = null;
            if (i > 0 && revenue[i - 1].signum() > 0) {
                change = revenue[i].subtract(revenue[i - 1])
                        .multiply(BigDecimal.valueOf(100))
                        .divide(revenue[i - 1], 1, RoundingMode.HALF_UP)
                        .doubleValue();
            }
            months.add(new ReportResponse.MonthRow(i + 1, revenue[i], completed[i], previousRevenue[i], change,
                    newCustomers[i], returningCustomers[i]));
        }

        LocalDateTime monthStart = yearStart.plusMonths(safeMonth - 1L);
        return new ReportResponse(
                safeYear,
                safeMonth,
                months,
                Arrays.stream(revenue).reduce(BigDecimal.ZERO, BigDecimal::add),
                Arrays.stream(previousRevenue).reduce(BigDecimal.ZERO, BigDecimal::add),
                Arrays.stream(completed).sum(),
                yearNew.size(),
                yearReturning.size(),
                serviceUsage(yearStart, nextYearStart),
                serviceUsage(monthStart, monthStart.plusMonths(1)));
    }

    private List<ReportResponse.ServiceUsage> serviceUsage(LocalDateTime from, LocalDateTime to) {
        return orderRepository.findServiceUsage(OrderStatus.CANCELLED, from, to).stream()
                .map(r -> new ReportResponse.ServiceUsage(
                        r.getServiceId(),
                        r.getServiceName(),
                        r.getUnit(),
                        nullToZero(r.getOrderCount()),
                        nullToZero(r.getQuantity()),
                        nullToZero(r.getTotalKg()),
                        r.getRevenue() != null ? r.getRevenue() : BigDecimal.ZERO))
                .toList();
    }

    private static long nullToZero(Long value) {
        return value != null ? value : 0L;
    }

    private static BigDecimal[] zeros() {
        BigDecimal[] values = new BigDecimal[12];
        Arrays.fill(values, BigDecimal.ZERO);
        return values;
    }

    /** Doanh thu từng ngày trong 7 ngày gần nhất (gồm hôm nay), điền 0 để biểu đồ không bị đứt quãng. */
    private List<DailyRevenueResponse> revenueLastDays(LocalDate today, LocalDateTime chartStart, int days) {
        Map<LocalDate, BigDecimal> revenueByDay = new LinkedHashMap<>();
        Map<LocalDate, Long> countByDay = new LinkedHashMap<>();
        for (int i = days - 1; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            revenueByDay.put(day, BigDecimal.ZERO);
            countByDay.put(day, 0L);
        }

        orderRepository.findRevenueRows(OrderStatus.COMPLETED, chartStart).forEach(row -> {
            LocalDate day = row.getOrderedAt().toLocalDate();
            if (revenueByDay.containsKey(day)) {          // bỏ qua các đơn có ngày trong tương lai
                revenueByDay.merge(day, row.getTotalAmount(), BigDecimal::add);
                countByDay.merge(day, 1L, Long::sum);
            }
        });

        List<DailyRevenueResponse> result = new ArrayList<>();
        revenueByDay.forEach((day, revenue) -> result.add(new DailyRevenueResponse(day, revenue, countByDay.get(day))));
        return result;
    }
}
