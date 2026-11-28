package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long> {

    Optional<Customer> findByUserId(Long userId);

    /** Khách có số điện thoại này (khách cũ nhất nếu trùng), dùng khi nhân viên tạo đơn tại quầy. */
    Optional<Customer> findFirstByPhoneOrderByIdAsc(String phone);

    boolean existsByUserId(Long userId);

    /** Khách đăng ký vào hoặc sau {@code from} (mục "khách hàng mới" trên thống kê). */
    long countByCreatedAtGreaterThanEqual(LocalDateTime from);
}
