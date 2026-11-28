package com.stu.edu.vn.exception;

/** HTTP 503 - một tính năng chưa được cấu hình hoặc không kết nối được hệ thống bên ngoài (ví dụ Google). */
public class ServiceUnavailableException extends RuntimeException {
    public ServiceUnavailableException(String message) {
        super(message);
    }

    public ServiceUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
