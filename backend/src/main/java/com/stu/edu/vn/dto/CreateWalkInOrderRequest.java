package com.stu.edu.vn.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Nội dung của POST /api/orders/walk-in: nhân viên tạo đơn tại quầy cho khách mang đồ tới tiệm.
 * Khách được tìm theo số điện thoại; chưa có thì tạo hồ sơ khách vãng lai (không đăng nhập được).
 * Giá vẫn do server đọc từ database, request không có trường tiền nào.
 *
 * @param paidNow true = khách trả tiền mặt ngay tại quầy (đơn được đánh dấu PAID)
 */
public record CreateWalkInOrderRequest(

        @NotBlank(message = "Vui lòng nhập tên khách")
        @Size(max = 255, message = "Tên tối đa 255 ký tự")
        String customerName,

        @NotBlank(message = "Vui lòng nhập số điện thoại khách")
        @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0")
        String phone,

        @NotEmpty(message = "Đơn hàng phải có ít nhất một dịch vụ")
        @Size(max = 50, message = "Tối đa 50 dịch vụ trong một đơn")
        @Valid List<CreateOrderRequest.Item> items,

        @Size(max = 2000, message = "Ghi chú tối đa 2000 ký tự")
        String note,

        Boolean paidNow
) {
}
