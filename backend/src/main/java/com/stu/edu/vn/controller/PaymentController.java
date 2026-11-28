package com.stu.edu.vn.controller;

import com.stu.edu.vn.config.VNPayConfig;
import com.stu.edu.vn.dto.CreatePaymentUrlResponse;
import com.stu.edu.vn.dto.VnpayResult;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.service.PaymentService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.Map;

/**
 * Quy tắc truy cập nằm trong SecurityConfig: create-vnpay-url cần đăng nhập, hai endpoint VNPay là công khai
 * (VNPay / trình duyệt quay về từ VNPay không mang JWT - chúng được bảo vệ bằng vnp_SecureHash).
 */
@RestController
@RequestMapping("/api/payment")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final VNPayConfig vnPayConfig;

    /** Khách thanh toán đơn của chính mình: trả URL mà ứng dụng React phải chuyển trình duyệt tới. */
    @GetMapping("/create-vnpay-url")
    public CreatePaymentUrlResponse createVnpayUrl(@AuthenticationPrincipal UserPrincipal principal,
                                                   @RequestParam Long orderId,
                                                   HttpServletRequest request) {
        return paymentService.createVnpayUrl(principal, orderId, clientIp(request));
    }

    /**
     * Return URL: trình duyệt của khách quay về đây từ VNPay. Ta xác minh và ghi nhận kết quả, rồi
     * chuyển hướng tới trang kết quả React: {@code <frontend-result-url>?status=success|failed|error&orderId=..&code=..}.
     * Giao diện vẫn nên xác nhận bằng GET /api/orders/{id} (paymentStatus) thay vì tin vào chuỗi truy vấn.
     */
    @GetMapping("/vnpay-callback")
    public ResponseEntity<Void> vnpayCallback(@RequestParam Map<String, String> params) {
        VnpayResult result = paymentService.handleVnpayCallback(params);

        String status;
        if (result.success()) {
            status = "success";
        } else if ("00".equals(result.rspCode()) || "02".equals(result.rspCode())) {
            status = "failed";          // khách thật sự từ chối / hủy tại VNPay
        } else {
            status = "error";           // sai chữ ký, giao dịch không tồn tại, sai số tiền
        }

        UriComponentsBuilder target = UriComponentsBuilder.fromUriString(vnPayConfig.getFrontendResultUrl())
                .queryParam("status", status);
        if (result.orderId() != null) {
            target.queryParam("orderId", result.orderId());
        }
        if (result.vnpResponseCode() != null) {
            target.queryParam("code", result.vnpResponseCode());
        }
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(target.build().toUriString())).build();
    }

    /**
     * IPN (server-to-server) - không bắt buộc trên localhost vì VNPay không gọi tới được. Khi chạy thật hãy đặt URL này
     * trong cổng quản trị merchant của VNPay. VNPay yêu cầu đúng cấu trúc JSON này.
     */
    @GetMapping("/vnpay-ipn")
    public Map<String, String> vnpayIpn(@RequestParam Map<String, String> params) {
        VnpayResult result = paymentService.handleVnpayCallback(params);
        return Map.of("RspCode", result.rspCode(), "Message", result.message());
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        String ip = (forwarded != null && !forwarded.isBlank())
                ? forwarded.split(",")[0].trim()
                : request.getRemoteAddr();
        return ("0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) ? "127.0.0.1" : ip;
    }
}
