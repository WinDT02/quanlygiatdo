package com.stu.edu.vn.dto;

/**
 * Kết quả xử lý nội bộ của một lần VNPay gọi về.
 *
 * @param rspCode      mã trả lời cho IPN của VNPay: 00 thành công, 01 không tìm thấy đơn, 02 đã xác nhận trước đó,
 *                     04 sai số tiền, 97 sai chữ ký
 * @param success      tiền đã nhận được (trong lần gọi này hoặc lần trước)
 * @param orderId      null khi không xác định được giao dịch
 * @param vnpResponseCode mã VNPay trả về (vnp_ResponseCode), để giao diện giải thích khi thất bại
 * @param purpose      ORDER (tiền đơn) hoặc SURCHARGE (tiền phụ thu); null khi không xác định được giao dịch
 */
public record VnpayResult(String rspCode, String message, boolean success, Long orderId, String vnpResponseCode,
                          String purpose) {
}
