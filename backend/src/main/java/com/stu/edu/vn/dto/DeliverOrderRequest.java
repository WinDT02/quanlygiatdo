package com.stu.edu.vn.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Nội dung của PUT /api/shipper/orders/{id}/delivered: shipper bàn giao đồ cho khách.
 *
 * @param photo         ảnh chụp hàng lúc bàn giao, dạng data URL "data:image/jpeg;base64,..." (trình duyệt đã nén nhỏ)
 * @param cashCollected shipper xác nhận đã nhận đủ tiền mặt; bắt buộc true khi đơn còn tiền phải thu
 */
public record DeliverOrderRequest(
        @NotBlank(message = "Vui lòng chụp ảnh hàng khi bàn giao")
        @Size(max = 2_000_000, message = "Ảnh quá lớn, vui lòng chụp lại")
        String photo,

        Boolean cashCollected
) {
}
