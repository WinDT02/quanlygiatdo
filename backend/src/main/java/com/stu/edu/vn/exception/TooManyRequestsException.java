package com.stu.edu.vn.exception;

/** HTTP 429 - client gọi quá thường xuyên (ví dụ gửi lại OTP trong thời gian chờ). */
public class TooManyRequestsException extends RuntimeException {
    public TooManyRequestsException(String message) {
        super(message);
    }
}
