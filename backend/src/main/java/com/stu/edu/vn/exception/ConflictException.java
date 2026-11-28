package com.stu.edu.vn.exception;

/** HTTP 409 - request hợp lệ nhưng xung đột với trạng thái hiện tại (ví dụ đơn đã được đánh giá). */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
