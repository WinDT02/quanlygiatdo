package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {

    boolean existsByOrderId(Long orderId);

    /** Đánh giá đang hiển thị (không bị ẩn) của các đơn có chứa dịch vụ đã cho. */
    @EntityGraph(attributePaths = {"customer", "customer.user"})
    @Query(value = """
            select r from Review r
            where r.hidden = false
              and exists (select 1 from OrderItem i where i.order.id = r.order.id and i.service.id = :serviceId)
            """,
            countQuery = """
            select count(r) from Review r
            where r.hidden = false
              and exists (select 1 from OrderItem i where i.order.id = r.order.id and i.service.id = :serviceId)
            """)
    Page<Review> findVisibleByServiceId(@Param("serviceId") Long serviceId, Pageable pageable);

    /**
     * Danh sách cho trang quản lý: mọi đánh giá (kể cả đang ẩn), lọc theo "chưa trả lời" và số sao (null = mọi số sao).
     */
    @EntityGraph(attributePaths = {"customer", "customer.user", "order"})
    @Query(value = """
            select r from Review r
            where (:onlyUnreplied = false or r.replyContent is null)
              and (:rating is null or r.rating = :rating)
            """,
            countQuery = """
            select count(r) from Review r
            where (:onlyUnreplied = false or r.replyContent is null)
              and (:rating is null or r.rating = :rating)
            """)
    Page<Review> searchForStaff(@Param("onlyUnreplied") boolean onlyUnreplied,
                                @Param("rating") Integer rating,
                                Pageable pageable);

    long countByReplyContentIsNull();

    /** Điểm sao trung bình của các đánh giá đang hiển thị của một dịch vụ; null khi chưa có đánh giá. */
    @Query("""
            select avg(r.rating) from Review r
            where r.hidden = false
              and exists (select 1 from OrderItem i where i.order.id = r.order.id and i.service.id = :serviceId)
            """)
    Double averageRatingByServiceId(@Param("serviceId") Long serviceId);
}
