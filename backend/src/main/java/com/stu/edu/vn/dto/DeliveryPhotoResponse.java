package com.stu.edu.vn.dto;

/** Ảnh bàn giao của một đơn (data URL), tách khỏi OrderResponse để danh sách đơn không phải tải ảnh. */
public record DeliveryPhotoResponse(Long orderId, String photo) {
}
