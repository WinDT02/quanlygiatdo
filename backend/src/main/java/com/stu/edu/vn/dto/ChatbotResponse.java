package com.stu.edu.vn.dto;

/**
 * @param reply  văn bản thuần, có thể chứa xuống dòng ("\n") và dấu đầu dòng "•"
 * @param intent luật nào đã trả lời (PRICE, PROMOTION, ORDER, PAYMENT, ... hoặc FALLBACK); tiện cho việc ghi log và kiểm thử
 */
public record ChatbotResponse(String reply, String intent) {
}
