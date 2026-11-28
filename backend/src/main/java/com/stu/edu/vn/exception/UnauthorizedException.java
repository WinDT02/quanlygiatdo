package com.stu.edu.vn.exception;

/** HTTP 401 - thông tin đăng nhập / token client gửi (ví dụ Google id_token) không chấp nhận được. */
public class UnauthorizedException extends RuntimeException {
    public UnauthorizedException(String message) {
        super(message);
    }
}
