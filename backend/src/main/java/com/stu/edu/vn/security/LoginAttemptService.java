package com.stu.edu.vn.security;

import com.stu.edu.vn.exception.TooManyRequestsException;
import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;

/**
 * Khóa tạm một email sau nhiều lần nhập sai mật khẩu, để không dò mật khẩu được kể cả khi kẻ tấn công đổi IP.
 * Sai {@value #MAX_FAILURES} lần trong {@value #WINDOW_MINUTES} phút -> khóa đăng nhập email đó {@value #LOCK_MINUTES} phút.
 * Đăng nhập đúng thì xóa bộ đếm. Lưu trong bộ nhớ (đủ cho một instance).
 */
@Component
public class LoginAttemptService {

    static final int MAX_FAILURES = 5;
    static final int WINDOW_MINUTES = 15;
    static final int LOCK_MINUTES = 15;
    private static final int MAX_TRACKED = 20_000;

    private static final class Attempt {
        int failures;
        long firstFailureMs;
        long lockedUntilMs;
    }

    private final ConcurrentHashMap<String, Attempt> attempts = new ConcurrentHashMap<>();

    /** Ném 429 nếu email đang bị khóa tạm. */
    public void checkNotLocked(String email) {
        Attempt a = attempts.get(email);
        if (a == null) {
            return;
        }
        long now = System.currentTimeMillis();
        synchronized (a) {
            if (a.lockedUntilMs > now) {
                long minutes = Math.max(1, (a.lockedUntilMs - now + 59_999) / 60_000);
                throw new TooManyRequestsException(
                        "Bạn đã nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau " + minutes + " phút");
            }
        }
    }

    public void recordFailure(String email) {
        long now = System.currentTimeMillis();
        if (attempts.size() > MAX_TRACKED) {
            attempts.entrySet().removeIf(e -> e.getValue().lockedUntilMs < now
                    && now - e.getValue().firstFailureMs > WINDOW_MINUTES * 60_000L);
        }
        Attempt a = attempts.computeIfAbsent(email, k -> new Attempt());
        synchronized (a) {
            if (now - a.firstFailureMs > WINDOW_MINUTES * 60_000L) {
                a.failures = 0;
                a.firstFailureMs = now;
            }
            a.failures++;
            if (a.failures >= MAX_FAILURES) {
                a.lockedUntilMs = now + LOCK_MINUTES * 60_000L;
                a.failures = 0;
                a.firstFailureMs = now;
            }
        }
    }

    public void reset(String email) {
        attempts.remove(email);
    }
}
