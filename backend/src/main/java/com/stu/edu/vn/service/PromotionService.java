package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.CheckPromotionRequest;
import com.stu.edu.vn.dto.CheckPromotionResponse;
import com.stu.edu.vn.dto.PromotionRequest;
import com.stu.edu.vn.dto.PromotionResponse;
import com.stu.edu.vn.entity.Promotion;
import com.stu.edu.vn.entity.enums.PromotionType;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.ConflictException;
import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Nơi duy nhất quyết định một mã khuyến mãi có dùng được không và giảm bao nhiêu.
 * Dùng bởi API khuyến mãi VÀ OrderService, nên "kiểm tra" và "đặt đơn" không bao giờ mâu thuẫn nhau.
 */
@Service
@RequiredArgsConstructor
public class PromotionService {

    private final PromotionRepository promotionRepository;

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
    public CheckPromotionResponse check(CheckPromotionRequest request) {
        Promotion promotion;
        try {
            promotion = getUsableByCode(request.code());
        } catch (BadRequestException ex) {
            return CheckPromotionResponse.invalid(ex.getMessage());
        }

        BigDecimal discountAmount = request.subtotal() == null
                ? null
                : calculateDiscount(promotion, request.subtotal());
        return CheckPromotionResponse.valid(
                promotion.getCode(), promotion.getTitle(), promotion.getDiscountPercent(), discountAmount);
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

    /** Phần trăm của tạm tính, làm tròn đến đồng, không bao giờ vượt quá tạm tính. Phí vận chuyển không được giảm. */
    public BigDecimal calculateDiscount(Promotion promotion, BigDecimal subtotal) {
        return subtotal.multiply(promotion.getDiscountPercent())
                .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                .min(subtotal);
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
