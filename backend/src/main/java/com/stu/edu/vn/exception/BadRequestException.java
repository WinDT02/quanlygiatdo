package com.stu.edu.vn.exception;

/** Vi phạm quy tắc nghiệp vụ do dữ liệu client gửi lên -> HTTP 400. */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
