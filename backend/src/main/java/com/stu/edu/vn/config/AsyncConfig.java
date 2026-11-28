package com.stu.edu.vn.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Cho phép {@code @Async} hoạt động, để việc gửi email không làm chậm (hay tiết lộ gì về) phản hồi của API. */
@Configuration
@EnableAsync
public class AsyncConfig {
}
