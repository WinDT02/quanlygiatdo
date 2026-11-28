package com.stu.edu.vn.security;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.stu.edu.vn.exception.ServiceUnavailableException;
import com.stu.edu.vn.exception.UnauthorizedException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Collections;

/**
 * Xác minh Google ID token: chữ ký RSA (khóa công khai của Google, thư viện tự cache),
 * issuer, hạn dùng, và audience phải là OAuth client id CỦA TA (token cấp cho ứng dụng khác sẽ bị từ chối).
 */
@Component
public class GoogleTokenVerifier {

    private final String clientId;
    private volatile GoogleIdTokenVerifier verifier;   // khởi tạo trễ (lazy) để ứng dụng vẫn chạy được khi chưa có client id

    public GoogleTokenVerifier(@Value("${app.google.client-id:}") String clientId) {
        this.clientId = clientId == null ? "" : clientId.trim();
    }

    public GoogleUserInfo verify(String idTokenString) {
        GoogleIdToken idToken;
        try {
            idToken = verifier().verify(idTokenString.trim());
        } catch (IllegalArgumentException e) {
            throw new UnauthorizedException("Google id_token không hợp lệ");     // thậm chí không phải một JWT đúng định dạng
        } catch (GeneralSecurityException | IOException e) {
            throw new ServiceUnavailableException(
                    "Không thể xác thực với Google lúc này, vui lòng thử lại sau", e);
        }
        if (idToken == null) {                                                   // sai chữ ký / audience / đã hết hạn
            throw new UnauthorizedException("Google id_token không hợp lệ hoặc đã hết hạn");
        }

        GoogleIdToken.Payload payload = idToken.getPayload();
        return new GoogleUserInfo(
                payload.getSubject(),
                payload.getEmail(),
                Boolean.TRUE.equals(payload.getEmailVerified()),
                (String) payload.get("name"),
                (String) payload.get("picture"));
    }

    private GoogleIdTokenVerifier verifier() {
        if (clientId.isEmpty()) {
            throw new ServiceUnavailableException("Đăng nhập Google chưa được cấu hình (thiếu app.google.client-id)");
        }
        GoogleIdTokenVerifier local = verifier;
        if (local == null) {
            synchronized (this) {
                local = verifier;
                if (local == null) {
                    local = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                            .setAudience(Collections.singletonList(clientId))
                            .build();
                    verifier = local;
                }
            }
        }
        return local;
    }
}
