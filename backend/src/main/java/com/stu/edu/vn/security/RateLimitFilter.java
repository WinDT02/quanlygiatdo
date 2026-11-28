package com.stu.edu.vn.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Giới hạn số request theo IP cho các endpoint dễ bị dò / spam (đăng nhập, đăng ký, OTP, chatbot).
 * Cách đếm: cửa sổ cố định 1 phút, lưu trong bộ nhớ (đủ cho một instance như gói free của Render).
 * IP lấy từ request.getRemoteAddr(): với server.forward-headers-strategy=native, Tomcat đã thay bằng IP thật
 * của khách từ proxy tin cậy, nên khách không giả được IP bằng header X-Forwarded-For.
 * Vượt giới hạn -> HTTP 429 kèm header Retry-After.
 *
 * Không đánh dấu @Component: lớp được tạo trong SecurityConfig, để Spring Boot không đăng ký nó lần thứ hai.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000;
    private static final int MAX_TRACKED_KEYS = 20_000;

    /** Một luật: phương thức + đường dẫn (khớp chính xác) -> tối đa {@code limit} request mỗi phút cho một IP. */
    private record Rule(String method, String path, int limit) {}

    private static final List<Rule> RULES = List.of(
            new Rule("POST", "/api/auth/login", 10),
            new Rule("POST", "/api/auth/google", 10),
            new Rule("POST", "/api/auth/register", 5),
            new Rule("POST", "/api/auth/verify-register", 10),
            new Rule("POST", "/api/auth/resend-register-otp", 5),
            new Rule("POST", "/api/auth/forgot-password", 5),
            new Rule("POST", "/api/auth/reset-password", 10),
            new Rule("POST", "/api/chatbot/ask", 20),
            new Rule("POST", "/api/promotions/check", 20)
    );

    /** Cửa sổ đếm của một (luật, IP). */
    private static final class Window {
        long startMs;
        int count;
    }

    private final boolean enabled;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public RateLimitFilter(boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Rule rule = enabled ? match(request) : null;
        if (rule != null) {
            long retryAfterSeconds = consume(rule, request.getRemoteAddr());
            if (retryAfterSeconds > 0) {
                response.setStatus(429);
                response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"status\":429,\"message\":\"Bạn thao tác quá nhanh, vui lòng thử lại sau "
                        + retryAfterSeconds + " giây\"}");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private Rule match(HttpServletRequest request) {
        String path = request.getRequestURI();
        for (Rule rule : RULES) {
            if (rule.method().equalsIgnoreCase(request.getMethod()) && rule.path().equals(path)) {
                return rule;
            }
        }
        return null;
    }

    /** Tính thêm một request. Trả 0 nếu còn được phép, ngược lại số giây phải chờ. */
    private long consume(Rule rule, String ip) {
        long now = System.currentTimeMillis();
        if (windows.size() > MAX_TRACKED_KEYS) {
            windows.entrySet().removeIf(e -> now - e.getValue().startMs >= WINDOW_MS);   // dọn cửa sổ đã hết hạn
        }
        Window w = windows.computeIfAbsent(rule.path() + "|" + ip, k -> new Window());
        synchronized (w) {
            if (now - w.startMs >= WINDOW_MS) {
                w.startMs = now;
                w.count = 0;
            }
            if (w.count >= rule.limit()) {
                return Math.max(1, (WINDOW_MS - (now - w.startMs) + 999) / 1000);
            }
            w.count++;
            return 0;
        }
    }
}
