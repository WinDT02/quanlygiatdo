package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.AssignEmployeeRequest;
import com.stu.edu.vn.dto.AssignShipperRequest;
import com.stu.edu.vn.dto.DeliverOrderRequest;
import com.stu.edu.vn.dto.DeliveryPhotoResponse;
import com.stu.edu.vn.dto.CreateOrderRequest;
import com.stu.edu.vn.dto.CreateWalkInOrderRequest;
import com.stu.edu.vn.dto.WalkInCustomers;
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
import com.stu.edu.vn.entity.Role;
import com.stu.edu.vn.entity.User;
import com.stu.edu.vn.entity.enums.AuthProvider;
import com.stu.edu.vn.entity.enums.RoleName;
import com.stu.edu.vn.entity.enums.DeliveryMethod;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.entity.enums.ServiceStatus;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.entity.enums.OrderPaymentStatus;
import com.stu.edu.vn.entity.enums.PaymentPurpose;
import com.stu.edu.vn.entity.enums.PaymentStatus;
import com.stu.edu.vn.entity.enums.SurchargeMethod;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.ConflictException;
import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.repository.CustomerRepository;
import com.stu.edu.vn.repository.EmployeeRepository;
import com.stu.edu.vn.repository.LaundryServiceRepository;
import com.stu.edu.vn.repository.OrderRepository;
import com.stu.edu.vn.repository.RoleRepository;
import com.stu.edu.vn.repository.UserRepository;
import com.stu.edu.vn.repository.PaymentRepository;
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
    private static final String ROLE_SHIPPER = "SHIPPER";

    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;
    private final EmployeeRepository employeeRepository;
    private final LaundryServiceRepository serviceRepository;
    private final PromotionService promotionService;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final EmailService emailService;
    private final PaymentRepository paymentRepository;

    /** Phí vận chuyển tính khi tiệm đến lấy đồ tại địa chỉ của khách. */
    @Value("${app.order.shipping-fee:15000}")
    private BigDecimal pickupShippingFee;

    /** Một gói tính theo kg được khai tối đa bao nhiêu kg. */
    private static final int MAX_KG_PER_PACKAGE = 50;

    /** Phí phụ thu cho mỗi ký vượt quá gói (VNĐ/kg). Cũng là giá mỗi kg khai thêm lúc đặt. */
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

        // 1. giao nhận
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

        // số điện thoại liên hệ: đăng ký không hỏi nữa nên lấy ở đây và lưu vào hồ sơ khách cho lần sau
        String contactPhone = blankToNull(request.contactPhone());
        if (contactPhone != null) {
            customer.setPhone(contactPhone);
        } else if (customer.getPhone() == null || customer.getPhone().isBlank()) {
            throw new BadRequestException("Vui lòng nhập số điện thoại để tiệm và shipper liên hệ");
        }

        // không còn hẹn giờ lấy đồ: pickupAt được ghi lúc shipper thực sự lấy đồ
        Order order = Order.builder()
                .customer(customer)
                .address(address)
                .note(blankToNull(request.note()))
                .deliveryMethod(request.deliveryMethod())
                .status(OrderStatus.PENDING)
                .shippingFee(shippingFee)
                .build();

        // 2. các dòng đơn: unitPrice = service.price lấy từ DB, kg vượt sức chứa gói tính thêm phí mỗi kg
        BigDecimal subtotal = addItems(order, request.items());

        // 3. khuyến mãi (không bắt buộc): cùng quy tắc với POST /api/promotions/check, chỉ giảm trên các gói được áp dụng,
        //    phí ship không bao giờ được giảm
        BigDecimal discount = BigDecimal.ZERO;
        if (request.promotionCode() != null && !request.promotionCode().isBlank()) {
            Promotion promotion = promotionService.getUsableByCode(request.promotionCode());
            promotionService.requireNotUsedBy(promotion, customer.getId());   // mỗi tài khoản dùng mỗi mã một lần
            Map<Long, BigDecimal> amountByService = amountByService(order);
            promotionService.requireApplicable(promotion, amountByService.keySet());
            discount = promotionService.calculateDiscount(promotion, amountByService);
            order.setPromotion(promotion);
        }

        // 4. tổng tiền
        order.setSubtotalAmount(subtotal);
        order.setDiscountAmount(discount);
        order.setTotalAmount(subtotal.subtract(discount).add(shippingFee));

        return OrderResponse.from(orderRepository.save(order));
    }

    /**
     * ADMIN / EMPLOYEE tạo đơn tại quầy cho khách mang đồ tới tiệm (không cần khách có tài khoản).
     * <ul>
     *   <li>tìm khách theo số điện thoại: khách đã đăng ký thì đơn hiện luôn trong tài khoản của họ;</li>
     *   <li>chưa có thì tạo hồ sơ khách vãng lai (email giả, không mật khẩu, không đăng nhập được);</li>
     *   <li>đơn bắt đầu ở PROCESSING (đã nhận đồ), người tạo là nhân viên phụ trách, không phí ship, không mã giảm;</li>
     *   <li>{@code paidNow = true}: khách trả tiền mặt ngay -> PAID.</li>
     * </ul>
     */
    @Transactional
    public OrderResponse createWalkIn(UserPrincipal principal, CreateWalkInOrderRequest request) {
        String phone = request.phone().trim();
        Customer customer = customerRepository.findFirstByPhoneOrderByIdAsc(phone)
                .orElseGet(() -> createWalkInCustomer(request.customerName().trim(), phone));

        Order order = Order.builder()
                .customer(customer)
                .address(storeAddress)
                .note(blankToNull(request.note()))
                .deliveryMethod(DeliveryMethod.DROP_OFF)
                .status(OrderStatus.PROCESSING)
                .pickupAt(LocalDateTime.now())
                .shippingFee(BigDecimal.ZERO)
                .build();
        employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);

        BigDecimal subtotal = addItems(order, request.items());
        order.setSubtotalAmount(subtotal);
        order.setDiscountAmount(BigDecimal.ZERO);
        order.setTotalAmount(subtotal);
        if (Boolean.TRUE.equals(request.paidNow())) {
            recordCashPayment(order);
        }
        return OrderResponse.from(orderRepository.save(order));
    }

    /** Hồ sơ khách vãng lai: tài khoản CUSTOMER không mật khẩu, email giả theo số điện thoại. */
    private Customer createWalkInCustomer(String fullName, String phone) {
        String email = WalkInCustomers.emailFor(phone);
        User user = userRepository.findByEmail(email).orElseGet(() -> {
            Role customerRole = roleRepository.findByName(RoleName.CUSTOMER)
                    .orElseThrow(() -> new IllegalStateException("Role CUSTOMER chưa có trong bảng roles"));
            return userRepository.save(User.builder()
                    .fullName(fullName)
                    .email(email)
                    .passwordHash(null)                 // không có mật khẩu -> không đăng nhập được
                    .authProvider(AuthProvider.LOCAL)
                    .role(customerRole)
                    .status(UserStatus.ACTIVE)
                    .verified(false)
                    .build());
        });
        return customerRepository.findByUserId(user.getId())
                .orElseGet(() -> customerRepository.save(Customer.builder().user(user).phone(phone).build()));
    }

    /**
     * Thêm các dòng đơn vào {@code order} và trả về tạm tính. Dịch vụ trùng được gộp số lượng,
     * đơn giá luôn đọc từ database (không bao giờ từ client), dịch vụ đã ngừng thì từ chối.
     */
    private BigDecimal addItems(Order order, List<CreateOrderRequest.Item> items) {
        Map<Long, Integer> quantityByService = new LinkedHashMap<>();
        Map<Long, Integer> kgByService = new LinkedHashMap<>();
        for (CreateOrderRequest.Item item : items) {
            quantityByService.merge(item.serviceId(), item.quantity(), Integer::sum);
            if (item.kg() != null) {
                kgByService.merge(item.serviceId(), item.kg(), Integer::sum);
            }
        }
        Map<Long, LaundryService> servicesById = serviceRepository.findAllById(quantityByService.keySet())
                .stream()
                .collect(Collectors.toMap(LaundryService::getId, Function.identity()));

        // gói theo kg (3 / 6 / 10 kg) cùng loại chỉ được chọn một mốc trong một đơn
        Map<String, String> packageByFamily = new LinkedHashMap<>();
        for (LaundryService s : servicesById.values()) {
            if (s.getMaxKg() != null) {
                String previous = packageByFamily.putIfAbsent(packageFamily(s.getName()), s.getName());
                if (previous != null) {
                    throw new BadRequestException("Chỉ chọn một mốc kg cho mỗi loại gói: \"" + previous
                            + "\" và \"" + s.getName() + "\" là cùng loại");
                }
            }
        }

        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Long, Integer> entry : quantityByService.entrySet()) {
            LaundryService service = servicesById.get(entry.getKey());
            if (service == null) {
                throw new BadRequestException("Dịch vụ #" + entry.getKey() + " không tồn tại");
            }
            if (service.getStatus() != ServiceStatus.ACTIVE) {
                throw new BadRequestException("Dịch vụ \"" + service.getName() + "\" hiện không hoạt động");
            }
            int quantity = entry.getValue();
            Integer declaredKg = null;
            BigDecimal extraFee = BigDecimal.ZERO;
            if (service.getMaxKg() != null) {
                // gói tính theo kg: khách chỉ chọn mốc (không gửi kg -> lấy đúng mốc); quầy nhập kg cân thật thì kg vượt mốc tính thêm
                int kg = kgByService.getOrDefault(service.getId(), service.getMaxKg());
                if (kg < 1 || kg > MAX_KG_PER_PACKAGE) {
                    throw new BadRequestException("Số kg của \"" + service.getName() + "\" phải từ 1 đến " + MAX_KG_PER_PACKAGE);
                }
                quantity = 1;
                declaredKg = kg;
                extraFee = overweightFeePerKg.multiply(BigDecimal.valueOf(Math.max(0, kg - service.getMaxKg())));
            }
            OrderItem item = OrderItem.builder()
                    .service(service)
                    .quantity(quantity)
                    .declaredKg(declaredKg)
                    .unitPrice(service.getPrice())
                    .extraFee(extraFee)
                    .build();
            order.addItem(item);
            subtotal = subtotal.add(item.getLineTotal());
        }
        return subtotal;
    }

    /** "Gói giặt sấy nhanh 6 kg" -> "gói giặt sấy nhanh": các gói cùng loại, chỉ khác số kg. */
    private static String packageFamily(String name) {
        return name.replaceAll("\\d+\\s*kg", "").replaceAll("\\s+", " ").trim().toLowerCase();
    }

    /** Thành tiền theo từng gói của đơn (dùng để tính khuyến mãi theo gói). */
    private static Map<Long, BigDecimal> amountByService(Order order) {
        Map<Long, BigDecimal> amounts = new LinkedHashMap<>();
        for (OrderItem item : order.getItems()) {
            amounts.merge(item.getService().getId(), item.getLineTotal(), BigDecimal::add);
        }
        return amounts;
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
        if (next == OrderStatus.DELIVERING && order.getShipper() == null) {
            throw new BadRequestException("Hãy giao đơn cho một shipper trước khi chuyển sang \"Đang giao\"");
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
        notifyCustomer(order, "Đơn hàng của bạn đã chuyển sang trạng thái: " + statusLabel(next) + ".");
        return OrderResponse.from(order);
    }

    /**
     * ADMIN / EMPLOYEE xác nhận đã hoàn tiền cho đơn đã thanh toán rồi bị hủy.
     * Nhãn "Chờ hoàn tiền" đổi thành "Đã hoàn tiền" và khách nhận email báo.
     */
    @Transactional
    public OrderResponse markRefunded(UserPrincipal principal, Long id) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        BigDecimal refundable = refundableAmount(order);
        if (order.getStatus() != OrderStatus.CANCELLED || refundable.signum() <= 0) {
            throw new BadRequestException("Chỉ hoàn tiền cho đơn đã bị hủy mà khách đã trả tiền");
        }
        if (order.getRefundedAt() != null) {
            throw new ConflictException("Đơn này đã được hoàn tiền");
        }
        order.setRefundedAt(LocalDateTime.now());
        if (order.getEmployee() == null) {
            employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);
        }
        notifyCustomer(order, "Tiệm đã hoàn lại " + formatVnd(refundable) + " cho đơn hàng đã hủy của bạn.");
        return OrderResponse.from(order);
    }

    /** Số tiền khách đã trả cho đơn: tiền đơn (nếu đã thanh toán) + tiền phụ thu (nếu đã thu, tiền mặt hay VNPay). */
    private static BigDecimal refundableAmount(Order order) {
        BigDecimal amount = BigDecimal.ZERO;
        if (order.getPaymentStatus() == OrderPaymentStatus.PAID) {
            amount = amount.add(order.getTotalAmount());
        }
        if (order.getSurchargePaidAt() != null) {
            amount = amount.add(order.getSurchargeAmount());
        }
        return amount;
    }

    /** Gửi email báo khách (chạy nền). Bỏ qua khách vãng lai vì họ không có email thật. */
    private void notifyCustomer(Order order, String message) {
        User user = order.getCustomer().getUser();
        if (WalkInCustomers.isWalkInEmail(user.getEmail())) {
            return;
        }
        emailService.sendOrderUpdate(user.getEmail(), user.getFullName(), order.getId(), message);
    }

    private static String statusLabel(OrderStatus status) {
        return switch (status) {
            case PENDING -> "Chờ xác nhận";
            case PROCESSING -> "Tiệm đã nhận đồ, đang giặt";
            case DELIVERING -> "Đang giao, shipper đang mang đồ tới bạn";
            case COMPLETED -> "Hoàn thành";
            case CANCELLED -> "Đã hủy";
        };
    }

    private static String formatVnd(BigDecimal amount) {
        return String.format("%,d", amount.longValue()).replace(',', '.') + " đ";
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
        // khách đang mở trang VNPay để trả phụ thu: đổi số tiền lúc này sẽ lệch với số khách đang trả
        boolean payingOnline = paymentRepository.existsByOrderIdAndPurposeAndStatusAndCreatedAtAfter(
                order.getId(), PaymentPurpose.SURCHARGE, PaymentStatus.PENDING,
                LocalDateTime.now().minusMinutes(PaymentService.PAYMENT_WINDOW_MINUTES));
        if (payingOnline) {
            throw new ConflictException("Khách đang thanh toán phụ thu online, vui lòng thử lại sau "
                    + PaymentService.PAYMENT_WINDOW_MINUTES + " phút");
        }
        int overweightKg = request.overweightKg();
        order.setOverweightKg(overweightKg);
        order.setSurchargeAmount(overweightFeePerKg.multiply(BigDecimal.valueOf(overweightKg)));
        if (overweightKg == 0) {
            order.setSurchargeMethod(null);   // hết phụ thu thì bỏ luôn lựa chọn cách trả của khách
        }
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

    /** Ghi nhận nhân viên đã thu phụ thu bằng tiền mặt; không làm gì nếu không có phụ thu hoặc đã thu rồi. */
    private void recordSurchargePayment(Order order) {
        if (order.getSurchargeAmount().signum() > 0 && order.getSurchargePaidAt() == null) {
            order.setSurchargePaidAt(LocalDateTime.now());
            order.setSurchargeMethod(SurchargeMethod.CASH);
        }
    }

    /**
     * CUSTOMER chọn trả phụ thu bằng tiền mặt (khi giao đồ hoặc khi tới tiệm). Đơn hiện "Sẽ trả tiền mặt";
     * nhân viên thu tiền rồi bấm "Xác nhận đã thu phụ thu". Muốn đổi ý thì khách vẫn bấm thanh toán online được.
     */
    @Transactional
    public OrderResponse chooseSurchargeCash(UserPrincipal principal, Long id) {
        Order order = findOwnedOrder(principal, id);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Đơn hàng đã bị hủy");
        }
        if (order.getSurchargeAmount().signum() <= 0) {
            throw new BadRequestException("Đơn hàng này không có tiền phụ thu");
        }
        if (order.getSurchargePaidAt() != null) {
            throw new ConflictException("Tiền phụ thu của đơn này đã được thanh toán");
        }
        order.setSurchargeMethod(SurchargeMethod.CASH);
        return OrderResponse.from(order);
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

    // ------------------------------------------------------ shipper: giao nhận, thu tiền, bàn giao

    /** ADMIN / EMPLOYEE giao đơn cho một shipper (tới lấy đồ và/hoặc giao trả). Đổi được khi đơn chưa xong. */
    @Transactional
    public OrderResponse assignShipper(UserPrincipal principal, Long orderId, AssignShipperRequest request) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Không thể giao shipper cho đơn đã hoàn thành hoặc đã hủy");
        }
        Employee shipper = employeeRepository.findById(request.shipperId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy shipper"));
        if (shipper.getUser().getRole().getName() != RoleName.SHIPPER) {
            throw new BadRequestException("Người được chọn không phải shipper");
        }
        if (shipper.getUser().getStatus() != UserStatus.ACTIVE) {
            throw new BadRequestException("Tài khoản shipper này đang bị khóa");
        }
        order.setShipper(shipper);
        if (order.getEmployee() == null) {
            employeeRepository.findByUserId(principal.getId()).ifPresent(order::setEmployee);
        }
        return OrderResponse.from(order);
    }

    /** SHIPPER: mọi đơn được giao cho mình, mới nhất trước (giao diện tự chia: cần lấy / cần giao / đã giao). */
    @Transactional(readOnly = true)
    public List<OrderResponse> shipperOrders(UserPrincipal principal) {
        Employee me = currentShipper(principal);
        return orderRepository.findByShipperIdAndDeletedFalseOrderByIdDesc(me.getId()).stream()
                .map(OrderResponse::from)
                .toList();
    }

    /** SHIPPER đã tới nhà khách lấy đồ: đơn PENDING -> PROCESSING (tiệm nhận đồ và giặt). */
    @Transactional
    public OrderResponse shipperPickedUp(UserPrincipal principal, Long id) {
        Order order = findShipperOrder(principal, id);
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Chỉ xác nhận lấy đồ cho đơn đang chờ lấy");
        }
        order.setStatus(OrderStatus.PROCESSING);
        order.setPickupAt(LocalDateTime.now());
        notifyCustomer(order, "Shipper đã lấy đồ của bạn và mang về tiệm để giặt.");
        return OrderResponse.from(order);
    }

    /**
     * SHIPPER bàn giao đồ cho khách: bắt buộc có ảnh chụp hàng; đơn còn tiền phải thu (tiền đơn chưa trả + phụ thu chưa trả)
     * thì shipper phải xác nhận đã nhận đủ tiền. Đơn -> COMPLETED, tiền được ghi nhận, quản lý nhận thông báo bàn giao.
     */
    @Transactional
    public OrderResponse shipperDelivered(UserPrincipal principal, Long id, DeliverOrderRequest request) {
        Order order = findShipperOrder(principal, id);
        if (order.getStatus() != OrderStatus.DELIVERING) {
            throw new BadRequestException("Chỉ bàn giao được đơn đang giao");
        }
        String photo = request.photo().trim();
        if (!photo.startsWith("data:image/")) {
            throw new BadRequestException("Ảnh bàn giao không hợp lệ, vui lòng chụp lại");
        }
        BigDecimal due = order.calculateAmountDue();
        if (due.signum() > 0 && !Boolean.TRUE.equals(request.cashCollected())) {
            throw new BadRequestException("Đơn còn " + formatVnd(due) + " chưa thanh toán: hãy thu đủ tiền rồi xác nhận đã nhận tiền");
        }
        if (due.signum() > 0) {
            recordCashPayment(order);
            recordSurchargePayment(order);
            order.setCollectedAmount(due);
        }
        order.setStatus(OrderStatus.COMPLETED);
        order.setDeliveryAt(LocalDateTime.now());
        order.setHandoverConfirmedAt(null);           // quản lý sẽ thấy thông báo "shipper vừa bàn giao"
        orderRepository.updateDeliveryPhoto(order.getId(), photo);
        notifyCustomer(order, "Shipper đã giao đồ cho bạn"
                + (due.signum() > 0 ? " và đã nhận " + formatVnd(due) : "") + ". Cảm ơn bạn đã dùng dịch vụ!");
        return OrderResponse.from(order);
    }

    /** SHIPPER giao không được (khách vắng...): đơn về lại PROCESSING, tiệm sắp xếp giao lại. */
    @Transactional
    public OrderResponse shipperFailed(UserPrincipal principal, Long id) {
        Order order = findShipperOrder(principal, id);
        if (order.getStatus() != OrderStatus.DELIVERING) {
            throw new BadRequestException("Chỉ báo giao không thành công cho đơn đang giao");
        }
        order.setStatus(OrderStatus.PROCESSING);
        return OrderResponse.from(order);
    }

    /** Ảnh bàn giao: khách xem đơn của mình, shipper xem đơn của mình, ADMIN / EMPLOYEE xem mọi đơn. */
    @Transactional(readOnly = true)
    public DeliveryPhotoResponse getDeliveryPhoto(UserPrincipal principal, Long id) {
        Order order = findVisibleOrder(principal, id);
        String photo = orderRepository.findDeliveryPhoto(order.getId());
        if (photo == null || photo.isBlank()) {
            throw new ResourceNotFoundException("Đơn này chưa có ảnh bàn giao");
        }
        return new DeliveryPhotoResponse(order.getId(), photo);
    }

    /** ADMIN: các lần shipper bàn giao mà quản lý chưa xác nhận (thông báo "đã thu tiền"). */
    @Transactional(readOnly = true)
    public List<OrderResponse> pendingHandovers() {
        return orderRepository.findPendingHandovers().stream().map(OrderResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public long countPendingHandovers() {
        return orderRepository.countByDeliveryAtIsNotNullAndHandoverConfirmedAtIsNullAndDeletedFalse();
    }

    /** ADMIN xác nhận đã nhận bàn giao (tiền mặt shipper thu + xác nhận đơn đã giao). */
    @Transactional
    public OrderResponse confirmHandover(Long id) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (order.getDeliveryAt() == null) {
            throw new BadRequestException("Đơn này chưa được shipper bàn giao");
        }
        if (order.getHandoverConfirmedAt() == null) {
            order.setHandoverConfirmedAt(LocalDateTime.now());
        }
        return OrderResponse.from(order);
    }

    private Employee currentShipper(UserPrincipal principal) {
        return employeeRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new BadRequestException("Tài khoản shipper chưa có hồ sơ nhân viên"));
    }

    /** Đơn không giao cho shipper này được báo là "không tìm thấy". */
    private Order findShipperOrder(UserPrincipal principal, Long id) {
        Order order = orderRepository.findDetailedByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        Employee me = currentShipper(principal);
        if (order.getShipper() == null || !order.getShipper().getId().equals(me.getId())) {
            throw new ResourceNotFoundException("Không tìm thấy đơn hàng");
        }
        return order;
    }

    // ----------------------------------------------------------------- hàm phụ

    /** CUSTOMER: chỉ đơn của mình. SHIPPER: chỉ đơn được giao cho mình. ADMIN / EMPLOYEE: mọi đơn. */
    private Order findVisibleOrder(UserPrincipal principal, Long id) {
        if (ROLE_CUSTOMER.equals(principal.getRole())) {
            return findOwnedOrder(principal, id);
        }
        if (ROLE_SHIPPER.equals(principal.getRole())) {
            return findShipperOrder(principal, id);
        }
        return orderRepository.findDetailedByIdAndDeletedFalse(id)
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
