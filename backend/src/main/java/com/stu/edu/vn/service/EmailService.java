package com.stu.edu.vn.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Gửi email (mã OTP). Có hai đường gửi:
 * <ul>
 *   <li>có {@code app.mail.brevo-api-key} (biến BREVO_API_KEY) -> gọi Brevo HTTP API qua cổng 443.
 *       Bắt buộc trên Render free vì Render chặn các cổng SMTP 25/465/587;</li>
 *   <li>không có -> SMTP (Gmail + mật khẩu ứng dụng), dùng khi chạy trên máy.</li>
 * </ul>
 * Lỗi gửi chỉ được ghi log (không lộ mã OTP), vì API trả lời giống nhau dù gửi được hay không.
 */
@Slf4j
@Service
public class EmailService {

    private static final URI BREVO_URL = URI.create("https://api.brevo.com/v3/smtp/email");

    private final ObjectProvider<JavaMailSender> mailSender;   // chưa có cho đến khi cấu hình spring.mail.host
    private final String from;
    private final String fromName;
    private final String brevoApiKey;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public EmailService(ObjectProvider<JavaMailSender> mailSender,
                        @Value("${app.mail.from:${spring.mail.username:}}") String from,
                        @Value("${app.mail.from-name:Tiệm giặt sấy}") String fromName,
                        @Value("${app.mail.brevo-api-key:}") String brevoApiKey) {
        this.mailSender = mailSender;
        this.from = from == null ? "" : from.trim();
        this.fromName = fromName;
        this.brevoApiKey = brevoApiKey == null ? "" : brevoApiKey.trim();
    }

    /** Gửi email mã xác minh của một lần đăng ký mới (cùng quy tắc với mã đặt lại mật khẩu bên dưới). */
    @Async
    public void sendRegisterOtp(String to, String fullName, String otp, int validMinutes) {
        send(to, "Mã OTP xác thực tài khoản - Tiệm giặt sấy", """
                Xin chào %s,

                Cảm ơn bạn đã đăng ký. Mã OTP kích hoạt tài khoản của bạn là: %s

                Mã có hiệu lực trong %d phút. Không chia sẻ mã này với bất kỳ ai.
                Nếu bạn không đăng ký tài khoản, hãy bỏ qua email này.
                """.formatted(fullName, otp, validMinutes));
    }

    /**
     * Gửi mã đặt lại mật khẩu. Chạy ở luồng khác; lỗi chỉ được ghi log, vì API
     * trả lời giống nhau dù địa chỉ có tồn tại hay không.
     */
    @Async
    public void sendPasswordResetOtp(String to, String fullName, String otp, int validMinutes) {
        send(to, "Mã OTP đặt lại mật khẩu - Tiệm giặt sấy", """
                Xin chào %s,

                Mã OTP đặt lại mật khẩu của bạn là: %s

                Mã có hiệu lực trong %d phút. Không chia sẻ mã này với bất kỳ ai.
                Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.
                """.formatted(fullName, otp, validMinutes));
    }

    /** Báo khách khi đơn đổi trạng thái hoặc được hoàn tiền. */
    @Async
    public void sendOrderUpdate(String to, String fullName, Long orderId, String message) {
        send(to, "Cập nhật đơn hàng #DH%03d - Tiệm giặt sấy".formatted(orderId), """
                Xin chào %s,

                %s

                Mã đơn: #DH%03d. Bạn có thể xem chi tiết trong mục "Đơn của tôi" trên website.
                Cảm ơn bạn đã sử dụng dịch vụ của tiệm.
                """.formatted(fullName, message, orderId));
    }

    private void send(String to, String subject, String text) {
        if (!brevoApiKey.isEmpty()) {
            sendViaBrevo(to, subject, text);
        } else {
            sendViaSmtp(to, subject, text);
        }
    }

    // ------------------------------------------------------------------ Brevo (HTTP)

    private void sendViaBrevo(String to, String subject, String text) {
        if (from.isEmpty()) {
            log.error("Cannot send e-mail: MAIL_FROM is not set (Brevo needs a verified sender address)");
            return;
        }
        String body = "{\"sender\":{\"name\":" + json(fromName) + ",\"email\":" + json(from) + "},"
                + "\"to\":[{\"email\":" + json(to) + "}],"
                + "\"subject\":" + json(subject) + ","
                + "\"textContent\":" + json(text) + "}";
        HttpRequest request = HttpRequest.newBuilder(BREVO_URL)
                .timeout(Duration.ofSeconds(15))
                .header("api-key", brevoApiKey)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                log.error("Brevo refused the e-mail: HTTP {} {}", response.statusCode(), response.body());
            }
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            log.error("Failed to call Brevo: {}", e.getMessage());
        }
    }

    /** Chuỗi -> giá trị JSON có dấu ngoặc kép, thoát các ký tự đặc biệt. */
    private static String json(String value) {
        StringBuilder sb = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }
        return sb.append('"').toString();
    }

    // ------------------------------------------------------------------ SMTP (chạy trên máy)

    private void sendViaSmtp(String to, String subject, String text) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.error("Cannot send e-mail: neither BREVO_API_KEY nor spring.mail.* is configured");
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        if (!from.isEmpty()) {
            message.setFrom(from);
        }
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        try {
            sender.send(message);
        } catch (MailException e) {
            log.error("Failed to send e-mail: {}", e.getMessage());
        }
    }
}
