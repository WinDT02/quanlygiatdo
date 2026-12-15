package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.DeliverOrderRequest;
import com.stu.edu.vn.dto.OrderResponse;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Trang của nhân viên giao nhận (chỉ vai trò SHIPPER, ép trong SecurityConfig).
 * Shipper chỉ thấy và thao tác trên các đơn được giao cho chính mình (kiểm tra trong OrderService).
 */
@RestController
@RequestMapping("/api/shipper/orders")
@RequiredArgsConstructor
public class ShipperController {

    private final OrderService orderService;

    /** Mọi đơn được giao cho shipper đang đăng nhập, mới nhất trước. */
    @GetMapping
    public List<OrderResponse> myOrders(@AuthenticationPrincipal UserPrincipal principal) {
        return orderService.shipperOrders(principal);
    }

    /** Đã tới nhà khách lấy đồ (PENDING -> PROCESSING). */
    @PutMapping("/{id}/picked-up")
    public OrderResponse pickedUp(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return orderService.shipperPickedUp(principal, id);
    }

    /** Bàn giao thành công: ảnh chụp hàng + xác nhận đã thu tiền (nếu còn tiền phải thu). */
    @PutMapping("/{id}/delivered")
    public OrderResponse delivered(@AuthenticationPrincipal UserPrincipal principal,
                                   @PathVariable Long id,
                                   @Valid @RequestBody DeliverOrderRequest request) {
        return orderService.shipperDelivered(principal, id, request);
    }

    /** Giao không được: đơn về lại tiệm (DELIVERING -> PROCESSING). */
    @PutMapping("/{id}/failed")
    public OrderResponse failed(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return orderService.shipperFailed(principal, id);
    }
}
