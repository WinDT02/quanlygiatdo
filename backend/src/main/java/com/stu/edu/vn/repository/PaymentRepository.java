package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.enums.PaymentPurpose;
import com.stu.edu.vn.entity.enums.PaymentStatus;
import java.time.LocalDateTime;

import com.stu.edu.vn.entity.Payment;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    /**
     * Nạp lần thanh toán cùng với đơn hàng của nó và khóa cả hai dòng (SELECT ... FOR UPDATE), để việc trình duyệt
     * chuyển hướng về và IPN của VNPay đến cùng lúc được xử lý lần lượt, không bao giờ hai lần.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p join fetch p.order o where p.txnRef = :txnRef")
    Optional<Payment> findByTxnRefForUpdate(@Param("txnRef") String txnRef);

    /** Có lần thanh toán (theo mục đích, trạng thái) được tạo sau {@code after} không, ví dụ khách đang trả phụ thu online. */
    boolean existsByOrderIdAndPurposeAndStatusAndCreatedAtAfter(Long orderId, PaymentPurpose purpose,
                                                               PaymentStatus status, LocalDateTime after);
}
