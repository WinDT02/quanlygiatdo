package com.stu.edu.vn.dto;

import java.time.Instant;
import java.util.Map;

/** Cấu trúc lỗi thống nhất mà API trả về. {@code errors} chứa các thông báo theo từng trường (khi validate). */
public record ApiError(int status, String message, Map<String, String> errors, Instant timestamp) {

    public static ApiError of(int status, String message) {
        return new ApiError(status, message, Map.of(), Instant.now());
    }

    public static ApiError of(int status, String message, Map<String, String> errors) {
        return new ApiError(status, message, errors, Instant.now());
    }
}
