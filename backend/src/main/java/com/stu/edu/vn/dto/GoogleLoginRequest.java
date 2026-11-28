package com.stu.edu.vn.dto;

import jakarta.validation.constraints.NotBlank;

/** Nội dung của POST /api/auth/google. {@code idToken} là "credential" do Google Identity Services trả về trong React. */
public record GoogleLoginRequest(
        @NotBlank(message = "Thiếu Google id_token")
        String idToken
) {
}
