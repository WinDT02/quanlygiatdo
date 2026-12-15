package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.DashboardStatsResponse;
import com.stu.edu.vn.dto.ReportResponse;
import com.stu.edu.vn.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Chỉ ADMIN: mọi thứ dưới /api/admin/** bị hạn chế trong SecurityConfig. */
@RestController
@RequestMapping("/api/admin/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {

    private final DashboardService dashboardService;

    /** Báo cáo năm: GET /api/admin/dashboard/report?year=2026&month=12 (mặc định năm / tháng hiện tại). */
    @GetMapping("/report")
    public ReportResponse report(@RequestParam(required = false) Integer year,
                                 @RequestParam(required = false) Integer month) {
        java.time.LocalDate today = java.time.LocalDate.now();
        return dashboardService.getReport(year != null ? year : today.getYear(),
                month != null ? month : today.getMonthValue());
    }

    @GetMapping("/stats")
    public DashboardStatsResponse stats(@RequestParam(defaultValue = "7") int days) {
        return dashboardService.getStats(days);
    }
}
