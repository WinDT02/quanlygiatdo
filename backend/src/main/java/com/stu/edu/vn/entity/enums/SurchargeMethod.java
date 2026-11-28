package com.stu.edu.vn.entity.enums;

/** Cách khách trả tiền phụ thu vượt cân. */
public enum SurchargeMethod {
    CASH,    // tiền mặt: nhân viên thu khi giao / khách tới tiệm, rồi bấm "Xác nhận đã thu phụ thu"
    VNPAY    // chuyển khoản online qua VNPay: hệ thống tự ghi nhận đã thu khi VNPay báo thành công
}
