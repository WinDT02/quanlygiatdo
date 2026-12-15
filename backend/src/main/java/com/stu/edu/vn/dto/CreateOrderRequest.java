package com.stu.edu.vn.dto;

import com.stu.edu.vn.entity.enums.DeliveryMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Nội dung của POST /api/orders.
 * Cố ý KHÔNG có trường giá / tổng tiền / customerId: server tự tính tiền từ database
 * và lấy khách hàng từ JWT.
 */
public record CreateOrderRequest(

        @NotEmpty(message = "Đơn hàng phải có ít nhất một dịch vụ")
        @Size(max = 50, message = "Tối đa 50 dịch vụ trong một đơn")
        List<@Valid Item> items,

        @NotNull(message = "Vui lòng chọn hình thức giao nhận")
        DeliveryMethod deliveryMethod,        // PICKUP | DROP_OFF

        /** Bắt buộc với PICKUP. Bị bỏ qua với DROP_OFF (dùng địa chỉ tiệm). */
        @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự")
        String shippingAddress,

        @Size(max = 2000, message = "Ghi chú tối đa 2000 ký tự")
        String note,

        /**
         * Số điện thoại liên hệ để tiệm / shipper gọi khi lấy và giao đồ. Bắt buộc khi hồ sơ khách chưa có số;
         * có gửi thì lưu luôn vào hồ sơ khách cho lần sau. (Đăng ký không còn hỏi số điện thoại.)
         */
        @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0")
        String contactPhone,

        /** Mã khuyến mãi (không bắt buộc), được server kiểm tra lại. */
        @Size(max = 50, message = "Mã khuyến mãi tối đa 50 ký tự")
        String promotionCode
) {

    public record Item(
            @NotNull(message = "Thiếu serviceId")
            Long serviceId,

            @NotNull(message = "Thiếu số lượng")
            @Min(value = 1, message = "Số lượng phải lớn hơn 0")
            @Max(value = 1000, message = "Số lượng tối đa 1000")
            Integer quantity,

            /**
             * Số kg ước tính, chỉ dùng với gói tính theo kg (dịch vụ có maxKg). Bỏ trống = đúng sức chứa của gói.
             * Kg vượt sức chứa gói được tính thêm phí mỗi kg ngay lúc đặt.
             */
            @Min(value = 1, message = "Số kg phải từ 1 trở lên")
            @Max(value = 50, message = "Mỗi gói tối đa 50 kg")
            Integer kg
    ) {
    }
}
