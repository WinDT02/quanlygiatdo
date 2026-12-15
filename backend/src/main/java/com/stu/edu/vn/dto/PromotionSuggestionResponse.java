package com.stu.edu.vn.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Một mã gợi ý cho giỏ hàng hiện tại, đã tính sẵn số tiền giảm.
 *
 * @param applicableServiceNames tên các gói trong giỏ được mã này giảm giá (rỗng = mã dùng cho mọi gói)
 * @param best                   true với mã giảm nhiều tiền nhất (gợi ý chọn)
 */
public record PromotionSuggestionResponse(
        String code,
        String title,
        String description,
        BigDecimal discountPercent,
        BigDecimal discountAmount,
        boolean allServices,
        List<String> applicableServiceNames,
        boolean best
) {
}
