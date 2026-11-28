package com.stu.edu.vn.dto;

import org.springframework.data.domain.Page;

import java.util.List;

/** Cấu trúc JSON ổn định cho kết quả phân trang (không trả thẳng PageImpl của Spring). */
public record PageResponse<T>(
        List<T> content,
        int page,             // đánh số từ 0
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last
) {
    public static <T> PageResponse<T> of(Page<T> page) {
        return new PageResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isFirst(),
                page.isLast());
    }

    public static <T> PageResponse<T> empty(int page, int size) {
        return new PageResponse<>(List.of(), page, size, 0, 0, true, true);
    }
}
