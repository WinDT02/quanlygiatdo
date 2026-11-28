package com.stu.edu.vn.exception;

/** HTTP 403 - đúng thông tin đăng nhập nhưng email chưa được xác minh bằng OTP đăng ký. */
public class AccountNotActivatedException extends RuntimeException {
    public AccountNotActivatedException() {
        super("Tài khoản chưa được kích hoạt, vui lòng kiểm tra email để xác thực OTP");
    }
}
