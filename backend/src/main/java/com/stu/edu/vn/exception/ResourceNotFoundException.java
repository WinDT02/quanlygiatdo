package com.stu.edu.vn.exception;

/** HTTP 404. Cũng dùng khi người dùng xin một tài nguyên của người khác (để không lộ sự tồn tại của nó). */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
