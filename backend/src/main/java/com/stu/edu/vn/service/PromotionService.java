package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.CheckPromotionRequest;
import com.stu.edu.vn.dto.CheckPromotionResponse;
import com.stu.edu.vn.dto.PromotionLine;
import com.stu.edu.vn.dto.PromotionRequest;
import com.stu.edu.vn.dto.PromotionResponse;
import com.stu.edu.vn.dto.PromotionSuggestionResponse;
import com.stu.edu.vn.entity.LaundryService;
import com.stu.edu.vn.entity.Promotion;
import com.stu.edu.vn.entity.enums.PromotionType;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.ConflictException;
import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.repository.CustomerRepository;
import com.stu.edu.vn.repository.LaundryServiceRepository;
import com.stu.edu.vn.repository.OrderRepository;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Nơi duy nhất quyết định một mã khuyến mãi có dùng được không và giảm bao nhiêu.
 * Dùng bởi API khuyến mãi VÀ OrderService, nên "kiểm tra", "gợi ý" và "đặt đơn" không bao giờ mâu thuẫn nhau.
 * <p>
 * Mã có thể gắn với một số gói (bảng promotion_services). Khi đó tiền giảm chỉ tính trên các dòng đơn thuộc những gói
 * đó; mã không gắn gói nào thì áp dụng cho cả đơn. Phí vận chuyển không bao giờ được giảm.
 */
@Service
@RequiredArgsConstructor
public class PromotionService {

    private final PromotionRepository promotionRepository;
    private final LaundryServiceRepository serviceRepository;
    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;

    // ------------------------------------------------------------ phía công khai

    /** Danh sách công khai: chỉ các khuyến mãi đang bật và đang nằm trong khoảng ngày hiệu lực. */
    @Transactional(readOnly = true)
    public List<PromotionResponse> listUsable() {
        LocalDateTime now = LocalDateTime.now();
        return promotionRepository.findUsableAt(now).stream()
                .map(p -> PromotionResponse.from(p, now))
                .toList();
    }

    /** Danh sách của admin: tất cả, kể cả khuyến mãi đã tắt và đã hết hạn. */
    @Transactional(readOnly = true)
    public List<PromotionResponse> listAll() {
        LocalDateTime now = LocalDateTime.now();
        return promotionRepository.findAllByOrderByIdDesc().stream()
                .map(p -> PromotionResponse.from(p, now))
                .toList();
    }

    /** Người không phải admin chỉ "thấy" những khuyến mãi họ thực sự dùng được; còn lại là 404. */
    @Transactional(readOnly = true)
    public PromotionResponse getById(Long id, boolean admin) {
        LocalDateTime now = LocalDateTime.now();
        Promotion promotion = findById(id);
        if (!admin && !promotion.isUsableAt(now)) {
            throw new ResourceNotFoundException("Không tìm thấy khuyến mãi");
        }
        return PromotionResponse.from(promotion, now);
    }

    /**
     * Khách hỏi "mã này dùng được không?" trước khi đặt. Không bao giờ ném lỗi vì mã sai:
     * kết quả là {@code valid=false} kèm lý do.
     */
    @Transactional(readOnly = true)
    public CheckPromotionResponse check(CheckPromotionRequest request, UserPrincipal principal) {
        Promotion promotion;
        try {
            promotion = getUsableByCode(request.code());
        } catch (BadRequestException ex) {
            return CheckPromotionResponse.invalid(ex.getMessage());
        }
        if (usedPromotionIds(principal).contains(promotion.getId())) {
            return CheckPromotionResponse.invalid(alreadyUsedMessage(promotion));
        }

        BigDecimal discountAmount = null;
        if (request.lines() != null && !request.lines().isEmpty()) {
            Map<Long, BigDecimal> amounts = toAmountMap(request.lines());
            if (amounts.keySet().stream().noneMatch(promotion::appliesTo)) {
                return CheckPromotionResponse.invalid("Mã " + promotion.getCode() + " chỉ áp dụng cho: "
                        + String.join(", ", serviceNames(promotion)));
            }
            discountAmount = calculateDiscount(promotion, amounts);
        } else if (request.subtotal() != null) {
            discountAmount = percentOf(promotion, request.subtotal());
        }
        return CheckPromotionResponse.valid(
                promotion.getCode(), promotion.getTitle(), promotion.getDiscountPercent(), discountAmount);
    }

    /**
     * Gợi ý mã cho giỏ hàng: mọi mã đang dùng được mà giảm được ít nhất một gói trong giỏ, đã tính sẵn tiền giảm,
     * mã giảm nhiều nhất đứng đầu và được đánh dấu {@code best}.
     */
    @Transactional(readOnly = true)
    public List<PromotionSuggestionResponse> suggest(List<PromotionLine> lines, UserPrincipal principal) {
        if (lines == null || lines.isEmpty()) {
            return List.of();
        }
        Set<Long> used = usedPromotionIds(principal);   // mã khách đã dùng thì không gợi ý nữa
        Map<Long, BigDecimal> amounts = toAmountMap(lines);
        Map<Long, String> namesById = new LinkedHashMap<>();
        serviceRepository.findAllById(amounts.keySet()).forEach(s -> namesById.put(s.getId(), s.getName()));

        List<PromotionSuggestionResponse> result = new ArrayList<>();
        for (Promotion promotion : promotionRepository.findUsableAt(LocalDateTime.now())) {
            if (used.contains(promotion.getId())) {
                continue;
            }
            List<String> applicable = amounts.keySet().stream()
                    .filter(promotion::appliesTo)
                    .map(id -> namesById.getOrDefault(id, "Gói #" + id))
                    .toList();
            if (applicable.isEmpty()) {
                continue;
            }
            result.add(new PromotionSuggestionResponse(
                    promotion.getCode(),
                    promotion.getTitle(),
                    promotion.getDescription(),
                    promotion.getDiscountPercent(),
                    calculateDiscount(promotion, amounts),
                    promotion.getServices().isEmpty(),
                    promotion.getServices().isEmpty() ? List.of() : applicable,
                    false));
        }
        result.sort(Comparator.comparing(PromotionSuggestionResponse::discountAmount).reversed());
        if (!result.isEmpty() && result.get(0).discountAmount().signum() > 0) {
            PromotionSuggestionResponse first = result.get(0);
            result.set(0, new PromotionSuggestionResponse(first.code(), first.title(), first.description(),
                    first.discountPercent(), first.discountAmount(), first.allServices(),
                    first.applicableServiceNames(), true));
        }
        return result;
    }

    // ------------------------------------------------- dùng chung với OrderService

    /**
     * Trả về khuyến mãi của mã này, hoặc ném BadRequestException giải thích vì sao không dùng được.
     * Mã không phân biệt hoa thường (lưu dạng chữ hoa).
     */
    @Transactional(readOnly = true)
    public Promotion getUsableByCode(String rawCode) {
        String code = normalizeCode(rawCode);
        Promotion promotion = promotionRepository.findByCode(code)
                .orElseThrow(() -> new BadRequestException("Mã khuyến mãi không tồn tại"));

        LocalDateTime now = LocalDateTime.now();
        if (!promotion.isActive()) {
            throw new BadRequestException("Mã khuyến mãi không còn được áp dụng");
        }
        if (now.isBefore(promotion.getStartDate())) {
            throw new BadRequestException("Mã khuyến mãi chưa có hiệu lực");
        }
        if (now.isAfter(promotion.getEndDate())) {
            throw new BadRequestException("Mã khuyến mãi đã hết hạn");
        }
        return promotion;
    }

    /**
     * Tiền giảm cho một đơn: phần trăm của tổng thành tiền các dòng thuộc gói được áp dụng,
     * làm tròn đến đồng, không vượt quá phần đó.
     *
     * @param amountByService thành tiền theo từng gói (serviceId -> tiền, đã gồm phần kg vượt)
     */
    public BigDecimal calculateDiscount(Promotion promotion, Map<Long, BigDecimal> amountByService) {
        BigDecimal eligible = amountByService.entrySet().stream()
                .filter(e -> promotion.appliesTo(e.getKey()))
                .map(Map.Entry::getValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return percentOf(promotion, eligible);
    }

    /**
     * Mỗi tài khoản dùng mỗi mã một lần: id các mã khách đang đăng nhập đã dùng ở đơn chưa bị hủy.
     * Người không có hồ sơ khách (nhân viên...) hoặc chưa đăng nhập -> rỗng.
     */
    @Transactional(readOnly = true)
    public Set<Long> usedPromotionIds(UserPrincipal principal) {
        if (principal == null) {
            return Set.of();
        }
        return customerRepository.findByUserId(principal.getId())
                .map(c -> (Set<Long>) new LinkedHashSet<>(orderRepository.findUsedPromotionIds(c.getId(), OrderStatus.CANCELLED)))
                .orElse(Set.of());
    }

    /** Ném lỗi khi khách đã dùng mã này ở một đơn chưa bị hủy (dùng lúc tạo đơn). */
    public void requireNotUsedBy(Promotion promotion, Long customerId) {
        if (orderRepository.findUsedPromotionIds(customerId, OrderStatus.CANCELLED).contains(promotion.getId())) {
            throw new BadRequestException(alreadyUsedMessage(promotion));
        }
    }

    private static String alreadyUsedMessage(Promotion promotion) {
        return "Bạn đã dùng mã " + promotion.getCode() + " rồi. Mỗi tài khoản chỉ dùng mỗi mã một lần.";
    }

    /** Ném lỗi khi mã không giảm được gói nào trong đơn (dùng lúc tạo đơn). */
    public void requireApplicable(Promotion promotion, Set<Long> serviceIds) {
        if (serviceIds.stream().noneMatch(promotion::appliesTo)) {
            throw new BadRequestException("Mã " + promotion.getCode() + " không áp dụng cho các gói trong đơn. Mã này dùng cho: "
                    + String.join(", ", serviceNames(promotion)));
        }
    }

    private BigDecimal percentOf(Promotion promotion, BigDecimal amount) {
        return amount.multiply(promotion.getDiscountPercent())
                .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                .min(amount);
    }

    // ------------------------------------------------------------- CRUD của admin

    @Transactional
    public PromotionResponse create(PromotionRequest request) {
        String code = normalizeCode(request.code());
        validatePeriod(request);
        if (promotionRepository.existsByCode(code)) {
            throw new ConflictException("Mã khuyến mãi \"" + code + "\" đã tồn tại");
        }

        Promotion promotion = Promotion.builder()
                .code(code)
                .title(blankToNull(request.title()))
                .subtitle(blankToNull(request.subtitle()))
                .description(blankToNull(request.description()))
                .type(request.type() != null ? request.type() : PromotionType.PROMOTION)
                .discountPercent(request.discountPercent())
                .startDate(request.startDate())
                .endDate(request.endDate())
                .active(request.active() == null || request.active())
                .services(loadServices(request.serviceIds()))
                .build();
        return PromotionResponse.from(promotionRepository.save(promotion), LocalDateTime.now());
    }

    @Transactional
    public PromotionResponse update(Long id, PromotionRequest request) {
        Promotion promotion = findById(id);
        String code = normalizeCode(request.code());
        validatePeriod(request);
        if (promotionRepository.existsByCodeAndIdNot(code, id)) {
            throw new ConflictException("Mã khuyến mãi \"" + code + "\" đã tồn tại");
        }

        // Đơn hàng giữ số tiền giảm riêng của nó, nên sửa khuyến mãi không bao giờ làm đổi các đơn cũ.
        promotion.setCode(code);
        promotion.setTitle(blankToNull(request.title()));
        promotion.setSubtitle(blankToNull(request.subtitle()));
        promotion.setDescription(blankToNull(request.description()));
        if (request.type() != null) {
            promotion.setType(request.type());
        }
        promotion.setDiscountPercent(request.discountPercent());
        promotion.setStartDate(request.startDate());
        promotion.setEndDate(request.endDate());
        if (request.active() != null) {
            promotion.setActive(request.active());
        }
        if (request.serviceIds() != null) {          // null = giữ nguyên danh sách gói; [] = áp dụng mọi gói
            promotion.getServices().clear();
            promotion.getServices().addAll(loadServices(request.serviceIds()));
        }
        return PromotionResponse.from(promotion, LocalDateTime.now());
    }

    /** Xóa mềm: các đơn cũ tham chiếu tới khuyến mãi, nên dòng được giữ lại và chỉ bị tắt. */
    @Transactional
    public void deactivate(Long id) {
        findById(id).setActive(false);
    }

    // ----------------------------------------------------------------- hàm phụ

    private Promotion findById(Long id) {
        return promotionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khuyến mãi"));
    }

    /** Danh sách gói admin chọn; id không tồn tại thì báo lỗi để admin biết chọn nhầm. */
    private Set<LaundryService> loadServices(List<Long> serviceIds) {
        Set<LaundryService> result = new LinkedHashSet<>();
        if (serviceIds == null || serviceIds.isEmpty()) {
            return result;
        }
        Set<Long> wanted = new LinkedHashSet<>(serviceIds);
        List<LaundryService> found = serviceRepository.findAllById(wanted);
        if (found.size() != wanted.size()) {
            throw new BadRequestException("Có gói dịch vụ không tồn tại trong danh sách áp dụng");
        }
        found.stream().sorted(Comparator.comparing(LaundryService::getId)).forEach(result::add);
        return result;
    }

    private static List<String> serviceNames(Promotion promotion) {
        return promotion.getServices().stream()
                .sorted(Comparator.comparing(LaundryService::getId))
                .map(LaundryService::getName)
                .toList();
    }

    /** Gộp các dòng cùng gói lại (serviceId -> tổng thành tiền). */
    private static Map<Long, BigDecimal> toAmountMap(List<PromotionLine> lines) {
        Map<Long, BigDecimal> amounts = new LinkedHashMap<>();
        for (PromotionLine line : lines) {
            amounts.merge(line.serviceId(), line.amount(), BigDecimal::add);
        }
        return amounts;
    }

    private void validatePeriod(PromotionRequest request) {
        if (request.endDate().isBefore(request.startDate())) {
            throw new BadRequestException("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu");
        }
    }

    private String normalizeCode(String code) {
        return code.trim().toUpperCase();
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
