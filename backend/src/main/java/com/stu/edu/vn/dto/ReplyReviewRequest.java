package com.stu.edu.vn.dto;

import jakarta.validation.constraints.Size;

/** Nội dung của PUT /api/reviews/{id}/reply. Để trống = xóa câu trả lời đã có. */
public record ReplyReviewRequest(
        @Size(max = 1000, message = "Câu trả lời tối đa 1000 ký tự")
        String content
) {
}
