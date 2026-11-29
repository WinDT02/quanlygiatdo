package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.enums.PaymentPurpose;
import com.stu.edu.vn.entity.enums.PaymentStatus;
import java.time.LocalDateTime;

import com.stu.edu.vn.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    /**
     * Nạp lần thanh toán và khóa dòng thanh toán + dòng đơn hàng của nó (SELECT ... FOR UPDATE), để việc trình duyệt
     * chuyển hướng về và IPN của VNPay đến cùng lúc được xử lý lần lượt, không bao giờ hai lần.
     * Viết bằng SQL thuần: nếu dùng @Lock thì Hibernate sinh "for update of p1_0", TiDB Cloud không hiểu cú pháp này
     * (báo lỗi Table 'laundry_db.p1_0' doesn't exist). "FOR UPDATE" thông thường thì chạy được trên cả MySQL lẫn TiDB.
     */
    @Query(value = "SELECT p.* FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.txn_ref = :txnRef FOR UPDATE",
            nativeQuery = true)
    Optional<Payment> findByTxnRefForUpdate(@Param("txnRef") String txnRef);

    /** Có lần thanh toán (theo mục đích, trạng thái) được tạo sau {@code after} không, ví dụ khách đang trả phụ thu online. */
    boolean existsByOrderIdAndPurposeAndStatusAndCreatedAtAfter(Long orderId, PaymentPurpose purpose,
                                                               PaymentStatus status, LocalDateTime after);
}
