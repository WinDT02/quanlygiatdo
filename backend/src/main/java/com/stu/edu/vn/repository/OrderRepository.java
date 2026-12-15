package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.Order;
import com.stu.edu.vn.entity.enums.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {

    /** Đơn hàng kèm mọi thứ cần để dựng OrderResponse, nạp trong một lần (không bị N+1). */
    @EntityGraph(attributePaths = {
            "items", "items.service",
            "customer", "customer.user",
            "employee", "employee.user",
            "shipper", "shipper.user",
            "promotion"})
    Optional<Order> findDetailedByIdAndDeletedFalse(Long id);

    /** Đơn của chính khách, mới nhất trước (đơn đã xóa mềm bị ẩn). */
    @EntityGraph(attributePaths = {
            "items", "items.service",
            "customer", "customer.user",
            "employee", "employee.user",
            "shipper", "shipper.user",
            "promotion"})
    List<Order> findByCustomerIdAndDeletedFalseOrderByOrderedAtDescIdDesc(Long customerId);

    // ---------------------------------------------------------------- danh sách cho nhân viên

    /**
     * Danh sách phân trang cho ADMIN / EMPLOYEE. Mọi bộ lọc đều không bắt buộc (null = bỏ qua).
     * Ở đây chỉ nạp các quan hệ to-one: nếu nạp luôn tập items trong cùng một truy vấn thì
     * Hibernate phải phân trang trong bộ nhớ. Các dòng đơn được nạp sau đó bằng {@link #findWithItemsByIdIn}.
     */
    @EntityGraph(attributePaths = {"customer", "customer.user", "employee", "employee.user", "shipper", "shipper.user", "promotion"})
    @Query(value = """
            select o from Order o join o.customer c join c.user u
            where o.deleted = false
              and (:status is null or o.status = :status)
              and (:orderId is null or o.id = :orderId)
              and (:phone is null or c.phone like concat('%', :phone, '%'))
              and (:name is null or lower(u.fullName) like concat('%', :name, '%'))
            """,
            countQuery = """
            select count(o) from Order o join o.customer c join c.user u
            where o.deleted = false
              and (:status is null or o.status = :status)
              and (:orderId is null or o.id = :orderId)
              and (:phone is null or c.phone like concat('%', :phone, '%'))
              and (:name is null or lower(u.fullName) like concat('%', :name, '%'))
            """)
    Page<Order> search(@Param("status") OrderStatus status,
                       @Param("orderId") Long orderId,
                       @Param("phone") String phone,
                       @Param("name") String name,
                       Pageable pageable);

    /**
     * Khởi tạo các items (và dịch vụ của chúng) của những đơn đã nằm trong persistence context.
     * Bước hai của mẫu "phân trang trước, nạp tập con sau".
     */
    @Query("""
            select distinct o from Order o
            left join fetch o.items i
            left join fetch i.service
            where o.id in :ids
            """)
    List<Order> findWithItemsByIdIn(@Param("ids") Collection<Long> ids);

    // ------------------------------------------------------------------ khuyến mãi: mỗi tài khoản dùng mỗi mã một lần

    /** Các mã khách này đã dùng ở những đơn chưa bị hủy (đơn hủy thì mã được dùng lại). */
    @Query("""
            select distinct o.promotion.id from Order o
            where o.customer.id = :customerId and o.promotion is not null
              and o.deleted = false and o.status <> :cancelled
            """)
    List<Long> findUsedPromotionIds(@Param("customerId") Long customerId, @Param("cancelled") OrderStatus cancelled);

    // ------------------------------------------------------------------ shipper & bàn giao

    /** Các đơn được giao cho một shipper, mới nhất trước. */
    @EntityGraph(attributePaths = {
            "items", "items.service",
            "customer", "customer.user",
            "employee", "employee.user",
            "shipper", "shipper.user",
            "promotion"})
    List<Order> findByShipperIdAndDeletedFalseOrderByIdDesc(Long shipperId);

    /** Shipper đã bàn giao nhưng quản lý chưa xác nhận (thông báo "đã thu tiền"), mới nhất trước. */
    @EntityGraph(attributePaths = {
            "items", "items.service",
            "customer", "customer.user",
            "employee", "employee.user",
            "shipper", "shipper.user",
            "promotion"})
    @Query("""
            select o from Order o
            where o.deliveryAt is not null and o.handoverConfirmedAt is null and o.deleted = false
            order by o.deliveryAt desc
            """)
    List<Order> findPendingHandovers();

    long countByDeliveryAtIsNotNullAndHandoverConfirmedAtIsNullAndDeletedFalse();

    /**
     * Ảnh bàn giao nằm ở cột delivery_photo (MEDIUMTEXT) KHÔNG được ánh xạ vào entity Order,
     * để danh sách đơn không phải tải ảnh. Chỉ đọc / ghi riêng qua hai câu SQL này.
     */
    @Modifying
    @Query(value = "UPDATE orders SET delivery_photo = :photo WHERE id = :id", nativeQuery = true)
    int updateDeliveryPhoto(@Param("id") Long id, @Param("photo") String photo);

    @Query(value = "SELECT delivery_photo FROM orders WHERE id = :id", nativeQuery = true)
    String findDeliveryPhoto(@Param("id") Long id);

    // ----------------------------------------------------------------- thống kê

    /** Tổng total_amount theo một trạng thái; null khi không có dòng nào. */
    @Query("select sum(o.totalAmount + o.surchargeAmount) from Order o where o.status = :status and o.deleted = false")
    BigDecimal sumTotalAmountByStatus(@Param("status") OrderStatus status);

    @Query("select o.status as status, count(o) as total from Order o where o.deleted = false group by o.status")
    List<StatusCountRow> countGroupedByStatus();

    /** (ngày, số tiền) của các đơn có trạng thái cho trước kể từ {@code from}; được cộng theo ngày trong Java. */
    @Query("""
            select o.orderedAt as orderedAt, (o.totalAmount + o.surchargeAmount) as totalAmount
            from Order o
            where o.status = :status and o.deleted = false and o.orderedAt >= :from
            """)
    List<RevenueRow> findRevenueRows(@Param("status") OrderStatus status, @Param("from") LocalDateTime from);

    /** (khách, ngày đặt) của mọi đơn không bị hủy: dùng để đếm khách mới / khách quay lại theo tháng. */
    @Query("""
            select o.customer.id as customerId, o.orderedAt as orderedAt
            from Order o
            where o.deleted = false and o.status <> :cancelled
            """)
    List<CustomerOrderRow> findCustomerOrderRows(@Param("cancelled") OrderStatus cancelled);

    /** Doanh thu (đơn COMPLETED) trong khoảng [from, to). */
    @Query("""
            select o.orderedAt as orderedAt, (o.totalAmount + o.surchargeAmount) as totalAmount
            from Order o
            where o.status = :status and o.deleted = false and o.orderedAt >= :from and o.orderedAt < :to
            """)
    List<RevenueRow> findRevenueRowsBetween(@Param("status") OrderStatus status,
                                            @Param("from") LocalDateTime from,
                                            @Param("to") LocalDateTime to);

    /** Mức dùng từng gói trong khoảng [from, to): số đơn, số lượng, tổng kg khai, thành tiền (đơn không bị hủy). */
    @Query("""
            select s.id as serviceId, s.name as serviceName, s.unit as unit,
                   count(distinct o.id) as orderCount,
                   sum(i.quantity) as quantity,
                   sum(coalesce(i.declaredKg, 0)) as totalKg,
                   sum(i.unitPrice * i.quantity + i.extraFee) as revenue
            from OrderItem i join i.order o join i.service s
            where o.deleted = false and o.status <> :cancelled and o.orderedAt >= :from and o.orderedAt < :to
            group by s.id, s.name, s.unit
            order by count(distinct o.id) desc, sum(i.unitPrice * i.quantity + i.extraFee) desc
            """)
    List<ServiceUsageRow> findServiceUsage(@Param("cancelled") OrderStatus cancelled,
                                           @Param("from") LocalDateTime from,
                                           @Param("to") LocalDateTime to);

    interface CustomerOrderRow {
        Long getCustomerId();

        LocalDateTime getOrderedAt();
    }

    interface ServiceUsageRow {
        Long getServiceId();

        String getServiceName();

        String getUnit();

        Long getOrderCount();

        Long getQuantity();

        Long getTotalKg();

        BigDecimal getRevenue();
    }

    interface StatusCountRow {
        OrderStatus getStatus();

        Long getTotal();
    }

    interface RevenueRow {
        LocalDateTime getOrderedAt();

        BigDecimal getTotalAmount();
    }
}
