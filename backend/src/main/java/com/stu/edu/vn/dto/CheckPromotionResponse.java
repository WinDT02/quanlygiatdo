package com.stu.edu.vn.dto;

import java.math.BigDecimal;

/**
 * Luôn trả HTTP 200: mã sai hoặc hết hạn là kết quả bình thường của việc kiểm tra, không phải lỗi.
 * Khi {@code valid} là false thì chỉ có {@code message} là có ý nghĩa.
 */
public record CheckPromotionResponse(
        boolean valid,
        String message,
        String code,
        String title,
        BigDecimal discountPercent,
        BigDecimal discountAmount      // chỉ có khi request gửi kèm tạm tính
) {
    public static CheckPromotionResponse invalid(String message) {
        return new CheckPromotionResponse(false, message, null, null, null, null);
    }

    public static CheckPromotionResponse valid(String code, String title,
                                               BigDecimal discountPercent, BigDecimal discountAmount) {
        return new CheckPromotionResponse(true, "Mã khuyến mãi hợp lệ", code, title, discountPercent, discountAmount);
    }
}
