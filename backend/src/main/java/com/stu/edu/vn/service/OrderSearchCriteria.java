package com.stu.edu.vn.service;

/**
 * Biến ô tìm kiếm tự do thành các bộ lọc.
 * <ul>
 *   <li>tối đa 7 chữ số  -> mã đơn (nên "15", "#DH015" và "DH-15" đều tìm ra đơn 15)</li>
 *   <li>từ 8 chữ số trở lên -> số điện thoại (khớp chứa); mã quốc gia +84 / 84 được đổi thành số 0 ở đầu</li>
 *   <li>văn bản không có chữ số -> tên khách (không phân biệt hoa thường, khớp chứa)</li>
 * </ul>
 */
public record OrderSearchCriteria(Long orderId, String phone, String name, boolean matchesNothing) {

    private static final int MAX_ORDER_ID_DIGITS = 7;

    public static OrderSearchCriteria parse(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return new OrderSearchCriteria(null, null, null, false);
        }
        String digits = keyword.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) {
            String name = keyword.replaceAll("[%_]", "").trim().toLowerCase();   // % và _ là ký tự đại diện của LIKE
            return name.isEmpty()
                    ? new OrderSearchCriteria(null, null, null, true)
                    : new OrderSearchCriteria(null, null, name, false);
        }
        if (digits.length() <= MAX_ORDER_ID_DIGITS) {
            return new OrderSearchCriteria(Long.parseLong(digits), null, null, false);
        }
        if (digits.startsWith("84") && digits.length() >= 11) {
            digits = "0" + digits.substring(2);     // +84 912 345 678 -> 0912345678
        }
        return new OrderSearchCriteria(null, digits, null, false);
    }
}
