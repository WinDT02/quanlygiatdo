package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.OrderResponse;
import com.stu.edu.vn.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Thông báo bàn giao cho quản lý (chỉ ADMIN, ép bởi luật /api/admin/**): shipper giao xong đơn nào, thu bao nhiêu tiền,
 * kèm ảnh. Quản lý bấm xác nhận khi đã nhận tiền / kiểm tra xong.
 */
@RestController
@RequestMapping("/api/admin/handovers")
@RequiredArgsConstructor
public class AdminHandoverController {

    private final OrderService orderService;

    /** Các lần bàn giao chưa được xác nhận, mới nhất trước. */
    @GetMapping
    public List<OrderResponse> pending() {
        return orderService.pendingHandovers();
    }

    /** Số thông báo chưa xem (hiện trên chuông ở thanh menu). */
    @GetMapping("/count")
    public Map<String, Long> count() {
        return Map.of("count", orderService.countPendingHandovers());
    }

    @PutMapping("/{id}/confirm")
    public OrderResponse confirm(@PathVariable Long id) {
        return orderService.confirmHandover(id);
    }
}
