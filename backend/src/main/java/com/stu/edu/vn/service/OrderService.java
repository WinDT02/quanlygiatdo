package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.AssignEmployeeRequest;
import com.stu.edu.vn.dto.CreateOrderRequest;
import com.stu.edu.vn.dto.OrderResponse;
import com.stu.edu.vn.dto.PageResponse;
import com.stu.edu.vn.dto.UpdateOrderStatusRequest;
import com.stu.edu.vn.dto.UpdateOverweightRequest;
import com.stu.edu.vn.entity.Customer;
import com.stu.edu.vn.entity.Employee;
import com.stu.edu.vn.entity.LaundryService;
import com.stu.edu.vn.entity.Order;
import com.stu.edu.vn.entity.OrderItem;
import com.stu.edu.vn.entity.Promotion;
import com.stu.edu.vn.entity.enums.DeliveryMethod;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.entity.enums.ServiceStatus;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.entity.enums.OrderPaymentStatus;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.ConflictException;
import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.repository.CustomerRepository;
import com.stu.edu.vn.repository.EmployeeRepository;
import com.stu.edu.vn.repository.LaundryServiceRepository;
import com.stu.edu.vn.repository.OrderRepository;
import com.stu.edu.vn.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderService {

    private static final String ROLE_CUSTOMER = "CUSTOMER";

    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;
    private final EmployeeRepository employeeRepository;
    private final LaundryServiceRepository serviceRepository;
    private final PromotionService promotionService;

    /** Phí vận chuyển tính khi tiệm đến lấy đồ tại địa chỉ của khách. */
    @Value("${app.order.shipping-fee:15000}")
    private BigDecimal pickupShippingFee;

    /** Phí phụ thu cho mỗi ký vượt quá gói (VNĐ/kg). */
    @Value("${app.order.overweight-fee-per-kg:15000}")
    private BigDecimal overweightFeePerKg;

    /** Địa chỉ lưu trên đơn khi khách tự mang đồ đến tiệm. */
    @Value("${app.store.address:123 Đường Giặt Ủi, Phường 1, Quận 1, TP.HCM}")
    private String storeAddress;

    // ------------------------------------------------------------------ tạo đơn

    /**
     * Tạo đơn hàng cho khách đang đăng nhập.
     * Khách hàng = lấy từ user trong JWT. Đơn giá = đọc từ database. Mọi số tiền đều được tính ở đây.
     */
    @Transactional
    public OrderResponse create(UserPrincipal principal, CreateOrderRequest request) {
        Customer customer = customerRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new BadRequestException(
                        "Tài khoản này không có hồ sơ khách hàng nên không thể đặt đơn"));

        // 1. gộp các dịch vụ trùng (cùng serviceId gửi hai lần -> một dòng với số lượng cộng dồn)
        Map<Long, Integer> quantityByService = new LinkedHashMap<>();
        for (CreateOrderRequest.Item item : request.items()) {
            quantityByService.merge(item.serviceId(), item.quantity(), Integer::sum);
        }

        // 2. nạp dịch vụ thật (và giá thật) từ database
        Map<Long, LaundryService> servicesById = serviceRepository.findAllById(quantityByService.keySet())
                .stream()
                .collect(Collectors.toMap(LaundryService::getId, Function.identity()));

        // 3. giao nhận
        String address;
        BigDecimal shippingFee;
        if (request.deliveryMethod() == DeliveryMethod.PICKUP) {
            if (request.shippingAddress() == null || request.shippingAddress().isBlank()) {
                throw new BadRequestException("Vui lòng nhập địa chỉ lấy đồ");
            }
            address = request.shippingAddress().trim();
            shippingFee = pickupShippingFee;
        } else {
            address = storeAddress;
            shippingFee = BigDecimal.ZERO;
        }

        Order order = Order.builder()
                .customer(customer)
                .address(address)
                .note(blankToNull(request.note()))
                .deliveryMethod(request.deliveryMethod())
                .status(OrderStatus.PENDING)
                .pickupAt(request.pickupTime())
                .shippingFee(shippingFee)
                .build();

        // 4. các dòng đơn: unitPrice = service.price lấy từ DB
        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Long, Integer> entry : quantityByService.entrySet()) {
            LaundryService service = servicesById.get(entry.getKey());
            if (service == null) {
                throw new BadRequestException("Dịch vụ #" + entry.getKey() + " không tồn tại");
            }
            if (service.getStatus() != ServiceStatus.ACTIVE) {
                throw new BadRequestException("Dịch vụ \"" + service.getName() + "\" hiện không hoạt động");
            }
            OrderItem item = OrderItem.builder()
                    .service(service)
                    .quantity(entry.getValue())
                    .unitPrice(service.getPrice())
                    .build();
            order.addItem(item);
            subtotal = subtotal.add(item.getLineTotal());
        }

        // 5. khuyến mãi (không bắt buộc): cùng quy tắc với POST /api/promotions/check, phí ship không bao giờ được giảm
        BigDecimal discount = BigDecimal.ZERO;
        if (request.promotionCode() != null && !request.promotionCode().isBlank()) {
            Promotion promotion = promotionService.getUsableByCode(request.promotionCode());
            discount = promotionService.calculateDiscount(promotion, subtotal);
            order.setPromotion(promotion);
        }

        // 6. tổng tiền
        order.setSubtotalAmount(subtotal);
        order.setDiscountAmount(discount);
        order.setTotalAmount(subtotal.subtract(discount).add(shippingFee));

        return OrderResponse.from(orderRepository.save(order));
    }

    // -------------------------------------------------------------------- đọc

    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(UserPrincipal principal) {
        return customerRepository.findByUserId(principal.getId())
                .map(customer -> orderRepository
                        .findByCustomerIdAndDeletedFalseOrderByOrderedAtDescIdDesc(customer.getId()))
                .orElse(List.of())
                .stream()
                .map(OrderResponse::from)
                .toList();
    }

    /** CUSTOMER: chỉ đơn của mình. ADMIN / EMPLOYEE: mọi đơn. */
    @Transactional(readOnly = true)
    public OrderResponse getById(UserPrincipal principal, Long id) {
        Order order = findVisibleOrder(principal, id);
        return OrderResponse.from(order);
    }

    // ------------------------------------------------------------------ cập nhật

    /** ADMIN / EMPLOYEE chuyển đơn qua các trạng thái của nó (xem OrderStatus). */
    @Transactional
    public OrderResponse updateStatus(UserPrincipal principal, Long id, UpdateOrderStatusRequest request) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        OrderStatus current = order.getStatus();
        OrderStatus next = request.status();
        if (!current.canTransitionTo(next)) {
            throw new BadRequestException(
                    "Không thể chuyển đơn từ " + current + " sang " + next);
        }
        order.setStatus(next);
        if (next == OrderStatus.COMPLETED && Boolean.TRUE.equals(request.cashCollected())) {
            // hoàn thành đơn và thu tiền mặt diễn ra cùng lúc: thu đủ cả tiền đơn lẫn phụ thu (nếu có)
            recordCashPayment(order);
            recordSurchargePayment(order);
        }

        // nhân viên đầu tiên xử lý đơn sẽ được ghi nhận là nhân viên phụ trách
        if (order.getEmployee() == null) {
            employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);
        }
        return OrderResponse.from(order);
    }

    /**
     * ADMIN / EMPLOYEE ghi nhận khách đã trả tiền mặt (COD). Chỉ dùng cho đơn UNPAID chưa bị hủy.
     * Đơn đã trả qua VNPay thì đã là PAID nên bị từ chối ở đây với mã 409.
     */
    @Transactional
    public OrderResponse markCashPaid(UserPrincipal principal, Long id) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Đơn hàng đã bị hủy nên không thể ghi nhận thanh toán");
        }
        if (order.getPaymentStatus() == OrderPaymentStatus.PAID) {
            throw new ConflictException("Đơn hàng này đã được thanh toán");
        }
        recordCashPayment(order);
        if (order.getEmployee() == null) {
            employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);
        }
        return OrderResponse.from(order);
    }

    /**
     * ADMIN / EMPLOYEE nhập số ký vượt gói sau khi cân đồ. Tiền phụ thu = số ký vượt x phí mỗi ký.
     * Nhập 0 để xóa phụ thu (cân nhầm). Chỉ sửa được khi đơn chưa hoàn thành/hủy và chưa thu tiền phụ thu.
     */
    @Transactional
    public OrderResponse setOverweight(UserPrincipal principal, Long id, UpdateOverweightRequest request) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Không thể ghi nhận vượt cân cho đơn đã hoàn thành hoặc đã hủy");
        }
        if (order.getSurchargePaidAt() != null) {
            throw new ConflictException("Đã thu tiền phụ thu của đơn này nên không thể sửa số ký vượt");
        }
        int overweightKg = request.overweightKg();
        order.setOverweightKg(overweightKg);
        order.setSurchargeAmount(overweightFeePerKg.multiply(BigDecimal.valueOf(overweightKg)));
        if (order.getEmployee() == null) {
            employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);
        }
        return OrderResponse.from(order);
    }

    /** ADMIN / EMPLOYEE xác nhận đã thu tiền phụ thu vượt cân (tiền mặt, thường lúc trả đồ). */
    @Transactional
    public OrderResponse markSurchargePaid(UserPrincipal principal, Long id) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Đơn hàng đã bị hủy nên không thể thu phụ thu");
        }
        if (order.getSurchargeAmount().signum() <= 0) {
            throw new BadRequestException("Đơn hàng này không có tiền phụ thu");
        }
        if (order.getSurchargePaidAt() != null) {
            throw new ConflictException("Tiền phụ thu của đơn này đã được thu");
        }
        recordSurchargePayment(order);
        if (order.getEmployee() == null) {
            employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);
        }
        return OrderResponse.from(order);
    }

    /** Ghi nhận đã thu phụ thu (kèm thời điểm thu); không làm gì nếu không có phụ thu hoặc đã thu rồi. */
    private void recordSurchargePayment(Order order) {
        if (order.getSurchargeAmount().signum() > 0 && order.getSurchargePaidAt() == null) {
            order.setSurchargePaidAt(LocalDateTime.now());
        }
    }

    /** UNPAID -> PAID kèm thời điểm thu tiền; không làm gì khi đơn đã PAID. */
    private void recordCashPayment(Order order) {
        if (order.getPaymentStatus() == OrderPaymentStatus.UNPAID) {
            order.setPaymentStatus(OrderPaymentStatus.PAID);
            order.setPaidAt(LocalDateTime.now());
        }
    }

    /** CUSTOMER tự hủy đơn của mình, chỉ khi đơn còn PENDING. */
    @Transactional
    public OrderResponse cancel(UserPrincipal principal, Long id) {
        Order order = findOwnedOrder(principal, id);
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Chỉ có thể hủy đơn đang ở trạng thái PENDING (chờ xác nhận)");
        }
        order.setStatus(OrderStatus.CANCELLED);
        return OrderResponse.from(order);
    }

    // ------------------------------------------------------- nhân viên: danh sách & phân công

    /**
     * Danh sách phân trang toàn bộ đơn cho ADMIN / EMPLOYEE, mới nhất trước.
     * Xem {@link OrderSearchCriteria} để biết {@code keyword} được hiểu thế nào.
     */
    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> search(OrderStatus status, String keyword, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);

        OrderSearchCriteria criteria = OrderSearchCriteria.parse(keyword);
        if (criteria.matchesNothing()) {
            return PageResponse.empty(safePage, safeSize);
        }

        PageRequest pageable = PageRequest.of(safePage, safeSize,
                Sort.by(Sort.Direction.DESC, "orderedAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<Order> orders = orderRepository.search(status, criteria.orderId(), criteria.phone(), criteria.name(), pageable);

        if (!orders.isEmpty()) {
            // khởi tạo items + dịch vụ của các đơn trong trang này bằng đúng một truy vấn thêm
            orderRepository.findWithItemsByIdIn(orders.getContent().stream().map(Order::getId).toList());
        }
        return PageResponse.of(orders.map(OrderResponse::from));
    }

    /**
     * Gán nhân viên phụ trách một đơn.
     * ADMIN gán được cho bất kỳ ai; EMPLOYEE chỉ gán cho chính mình (nhận đơn).
     */
    @Transactional
    public OrderResponse assignEmployee(UserPrincipal principal, Long orderId, AssignEmployeeRequest request) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Không thể gán nhân viên cho đơn đã hoàn thành hoặc đã hủy");
        }

        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhân viên"));
        if (employee.getUser().getStatus() != UserStatus.ACTIVE) {
            throw new BadRequestException("Tài khoản nhân viên này đang bị khóa");
        }

        if (!"ADMIN".equals(principal.getRole())) {
            boolean assigningSelf = employeeRepository.findByUserId(principal.getId())
                    .map(own -> own.getId().equals(employee.getId()))
                    .orElse(false);
            if (!assigningSelf) {
                throw new AccessDeniedException("Nhân viên chỉ được tự nhận đơn cho chính mình");
            }
        }

        order.setEmployee(employee);
        return OrderResponse.from(order);
    }

    // ----------------------------------------------------------------- hàm phụ

    private Order findVisibleOrder(UserPrincipal principal, Long id) {
        return ROLE_CUSTOMER.equals(principal.getRole())
                ? findOwnedOrder(principal, id)
                : orderRepository.findDetailedByIdAndDeletedFalse(id)
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
    }

    /** Đơn của người khác được báo là "không tìm thấy" để không lộ sự tồn tại của nó. */
    private Order findOwnedOrder(UserPrincipal principal, Long id) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (!order.getCustomer().getUser().getId().equals(principal.getId())) {
            throw new ResourceNotFoundException("Không tìm thấy đơn hàng");
        }
        return order;
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
