package com.stu.edu.vn.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * GET /api/health: kiểm tra server còn sống (công khai, không đụng database).
 * Dùng để Render kiểm tra service và để "đánh thức" server trước khi demo (gói free ngủ sau 15 phút).
 */
@RestController
public class HealthController {

    @GetMapping("/api/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }
}
