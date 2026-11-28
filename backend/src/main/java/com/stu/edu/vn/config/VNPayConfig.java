package com.stu.edu.vn.config;

import com.stu.edu.vn.exception.ServiceUnavailableException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Map;
import java.util.TreeMap;

/**
 * Cấu hình VNPay + quy tắc ký của API VNPay 2.1.0:
 * <ol>
 *   <li>lấy mọi trường vnp_* có giá trị không rỗng, sắp xếp theo tên trường (A-Z);</li>
 *   <li>dựng {@code name=urlencode(value)} nối bằng {@code &} (mã hóa phần trăm US-ASCII);</li>
 *   <li>vnp_SecureHash = HMAC-SHA512(hashSecret, chuỗi đó) dạng hex chữ thường;</li>
 *   <li>vnp_SecureHash / vnp_SecureHashType không bao giờ nằm trong chuỗi được ký.</li>
 * </ol>
 * Cùng một thuật toán dùng để ký URL thanh toán gửi đi và để kiểm tra callback VNPay gửi về.
 */
@Component
public class VNPayConfig {

    public static final String SECURE_HASH = "vnp_SecureHash";
    public static final String SECURE_HASH_TYPE = "vnp_SecureHashType";

    private final String tmnCode;
    private final String hashSecret;
    private final String payUrl;
    private final String returnUrl;
    private final String frontendResultUrl;

    public VNPayConfig(@Value("${app.vnpay.tmn-code:}") String tmnCode,
                       @Value("${app.vnpay.hash-secret:}") String hashSecret,
                       @Value("${app.vnpay.url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}") String payUrl,
                       @Value("${app.vnpay.return-url:http://localhost:8080/api/payment/vnpay-callback}") String returnUrl,
                       @Value("${app.vnpay.frontend-result-url:http://localhost:5173/payment/result}") String frontendResultUrl) {
        this.tmnCode = tmnCode.trim();
        this.hashSecret = hashSecret.trim();
        this.payUrl = payUrl.trim();
        this.returnUrl = returnUrl.trim();
        this.frontendResultUrl = frontendResultUrl.trim();
    }

    public String getTmnCode() {
        return tmnCode;
    }

    public String getPayUrl() {
        return payUrl;
    }

    public String getReturnUrl() {
        return returnUrl;
    }

    public String getFrontendResultUrl() {
        return frontendResultUrl;
    }

    /** Trả 503 khi thiếu mã merchant / khóa bí mật, để phần còn lại của ứng dụng vẫn khởi động được khi chưa có VNPay. */
    public void requireConfigured() {
        if (tmnCode.isEmpty() || hashSecret.isEmpty()) {
            throw new ServiceUnavailableException(
                    "Thanh toán VNPay chưa được cấu hình (thiếu app.vnpay.tmn-code / app.vnpay.hash-secret)");
        }
    }

    // ------------------------------------------------------------------ ký

    /** Bước 1-2 ở trên: chuỗi {@code a=b&c=d} đã sắp xếp và mã hóa URL, dùng cho cả việc băm lẫn URL. */
    public static String buildQuery(Map<String, String> params) {
        Map<String, String> sorted = new TreeMap<>(params);
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : sorted.entrySet()) {
            String value = e.getValue();
            if (value == null || value.isEmpty()) {
                continue;
            }
            if (sb.length() > 0) {
                sb.append('&');
            }
            sb.append(URLEncoder.encode(e.getKey(), StandardCharsets.US_ASCII))
              .append('=')
              .append(URLEncoder.encode(value, StandardCharsets.US_ASCII));
        }
        return sb.toString();
    }

    /** Bước 3 ở trên. */
    public static String hmacSha512(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(raw.length * 2);
            for (byte b : raw) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException("Cannot compute HMAC-SHA512", e);
        }
    }

    /** Chữ ký cho các trường vnp_* đã cho (các trường hash bị bỏ qua nếu có). */
    public String sign(Map<String, String> params) {
        return hmacSha512(hashSecret, buildQuery(withoutHashFields(params)));
    }

    /** URL thanh toán đầy đủ: URL gốc + chuỗi truy vấn đã ký + vnp_SecureHash. */
    public String buildPaymentUrl(Map<String, String> params) {
        Map<String, String> clean = withoutHashFields(params);
        String query = buildQuery(clean);
        return payUrl + "?" + query + "&" + SECURE_HASH + "=" + hmacSha512(hashSecret, query);
    }

    /**
     * Kiểm tra vnp_SecureHash của callback. Chỉ các trường vnp_* được tính (mọi thứ khác trên URL đều bị bỏ qua);
     * phép so sánh có thời gian không đổi (constant-time).
     */
    public boolean verify(Map<String, String> callbackParams) {
        String received = callbackParams.get(SECURE_HASH);
        if (received == null || received.isBlank() || hashSecret.isEmpty()) {
            return false;
        }
        Map<String, String> vnpOnly = new TreeMap<>();
        for (Map.Entry<String, String> e : callbackParams.entrySet()) {
            if (e.getKey().startsWith("vnp_")) {
                vnpOnly.put(e.getKey(), e.getValue());
            }
        }
        String expected = sign(vnpOnly);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                received.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
    }

    private static Map<String, String> withoutHashFields(Map<String, String> params) {
        Map<String, String> copy = new TreeMap<>(params);
        copy.remove(SECURE_HASH);
        copy.remove(SECURE_HASH_TYPE);
        return copy;
    }
}
