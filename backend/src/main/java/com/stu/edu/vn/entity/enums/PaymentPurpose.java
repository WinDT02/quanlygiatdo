package com.stu.edu.vn.entity.enums;

/** Một lần thanh toán VNPay dùng để trả tiền gì. */
public enum PaymentPurpose {
    ORDER,       // tiền đơn hàng (total_amount)
    SURCHARGE    // tiền phụ thu vượt cân (surcharge_amount)
}
