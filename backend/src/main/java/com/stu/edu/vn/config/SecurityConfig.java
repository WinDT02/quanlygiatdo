package com.stu.edu.vn.config;

import com.stu.edu.vn.security.JwtAuthenticationFilter;
import com.stu.edu.vn.security.RestAccessDeniedHandler;
import com.stu.edu.vn.security.RestAuthenticationEntryPoint;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final RestAuthenticationEntryPoint authenticationEntryPoint;
    private final RestAccessDeniedHandler accessDeniedHandler;

    @Value("${app.cors.allowed-origins}")
    private List<String> allowedOrigins;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   JwtAuthenticationFilter jwtAuthenticationFilter) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)           // REST không trạng thái + JWT, không dùng cookie/session
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()   // request kiểm tra trước (pre-flight) của CORS
                        .requestMatchers("/error").permitAll()

                        // --- xác thực: thứ tự rất quan trọng, /me phải được khớp TRƯỚC wildcard /api/auth/**
                        .requestMatchers("/api/auth/me").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/auth/forgot-password", "/api/auth/reset-password").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/verify-register", "/api/auth/resend-register-otp").permitAll()
                        .requestMatchers("/api/auth/**").permitAll()

                        // --- đọc công khai: danh mục, khuyến mãi, đánh giá
                        .requestMatchers(HttpMethod.GET, "/api/services/**", "/api/promotions/**", "/api/reviews/**").permitAll()

                        // --- chatbot: khách chưa đăng nhập cũng hỏi được (có token thì chatbot mới tra được đơn của chính người đó)
                        .requestMatchers(HttpMethod.POST, "/api/chatbot/ask").permitAll()

                        // --- ghi khuyến mãi: /check dành cho mọi người đã đăng nhập và PHẢI đứng trước wildcard của ADMIN
                        .requestMatchers(HttpMethod.POST, "/api/promotions/check").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/promotions/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/promotions/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/promotions/**").hasRole("ADMIN")

                        // --- thanh toán: VNPay (và trình duyệt quay về từ VNPay) không có JWT; được bảo vệ bằng vnp_SecureHash
                        .requestMatchers(HttpMethod.GET, "/api/payment/vnpay-callback", "/api/payment/vnpay-ipn").permitAll()
                        .requestMatchers("/api/payment/create-vnpay-url").authenticated()

                        // --- ghi danh mục: chỉ ADMIN
                        .requestMatchers(HttpMethod.POST, "/api/services/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/services/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/services/**").hasRole("ADMIN")

                        // --- khu vực quản trị (thống kê ...): chỉ ADMIN
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")

                        // --- đơn hàng, phía nhân viên (phải đứng TRƯỚC luật chung /api/orders/**)
                        .requestMatchers(HttpMethod.GET, "/api/orders").hasAnyRole("ADMIN", "EMPLOYEE")
                        .requestMatchers(HttpMethod.PUT, "/api/orders/*/status", "/api/orders/*/assign", "/api/orders/*/mark-paid",
                                "/api/orders/*/overweight", "/api/orders/*/surcharge-paid")
                                .hasAnyRole("ADMIN", "EMPLOYEE")
                        // --- đơn hàng, phía khách: người dùng đã đăng nhập, quyền sở hữu được kiểm tra trong OrderService
                        .requestMatchers("/api/orders/**").authenticated()

                        // --- đánh giá: chỉ khách hàng mới được viết
                        .requestMatchers(HttpMethod.POST, "/api/reviews").hasRole("CUSTOMER")

                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);                 // ví dụ http://localhost:5173 (Vite)
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * Được dựng từ DaoAuthenticationProvider cấu hình tự động
     * (CustomUserDetailsService + PasswordEncoder ở trên).
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }
}
