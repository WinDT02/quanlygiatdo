package com.stu.edu.vn.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Nội dung của POST /api/promotions/suggest: các dòng hiện có trong giỏ hàng. */
public record PromotionSuggestRequest(
        @Size(max = 50, message = "Tối đa 50 dòng")
        @Valid List<PromotionLine> lines
) {
}
