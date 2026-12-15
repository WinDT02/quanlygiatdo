package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.CheckPromotionRequest;
import com.stu.edu.vn.dto.CheckPromotionResponse;
import com.stu.edu.vn.dto.PromotionRequest;
import com.stu.edu.vn.dto.PromotionResponse;
import com.stu.edu.vn.dto.PromotionSuggestRequest;
import com.stu.edu.vn.dto.PromotionSuggestionResponse;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.service.PromotionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Quy tắc truy cập nằm trong SecurityConfig:
 * GET = công khai, POST /check = mọi người đã đăng nhập, các POST/PUT/DELETE khác = ADMIN.
 */
@RestController
@RequestMapping("/api/promotions")
@RequiredArgsConstructor
public class PromotionController {

    private final PromotionService promotionService;

    /**
     * Công khai: chỉ các khuyến mãi đang bật và còn hiệu lực.
     * ADMIN đã đăng nhập có thể thêm ?all=true để xem mọi khuyến mãi (cả đã hết hạn / đã tắt).
     */
    @GetMapping
    public List<PromotionResponse> list(@RequestParam(defaultValue = "false") boolean all,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return (all && isAdmin(principal)) ? promotionService.listAll() : promotionService.listUsable();
    }

    @GetMapping("/{id}")
    public PromotionResponse get(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return promotionService.getById(id, isAdmin(principal));
    }

    /** Khách kiểm tra mã trước khi đặt. Luôn trả 200; đọc cờ {@code valid}. */
    @PostMapping("/check")
    public CheckPromotionResponse check(@Valid @RequestBody CheckPromotionRequest request,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return promotionService.check(request, principal);
    }

    /** Gợi ý mã cho giỏ hàng hiện tại (mọi người đã đăng nhập): mã giảm nhiều nhất đứng đầu, có cờ best. */
    @PostMapping("/suggest")
    public List<PromotionSuggestionResponse> suggest(@Valid @RequestBody PromotionSuggestRequest request,
                                                     @AuthenticationPrincipal UserPrincipal principal) {
        return promotionService.suggest(request.lines(), principal);
    }

    @PostMapping
    public ResponseEntity<PromotionResponse> create(@Valid @RequestBody PromotionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(promotionService.create(request));
    }

    @PutMapping("/{id}")
    public PromotionResponse update(@PathVariable Long id, @Valid @RequestBody PromotionRequest request) {
        return promotionService.update(id, request);
    }

    /** Xóa mềm -> is_active = false (các đơn cũ vẫn tham chiếu tới khuyến mãi). */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        promotionService.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    /** principal là null với request ẩn danh. */
    private boolean isAdmin(UserPrincipal principal) {
        return principal != null && "ADMIN".equals(principal.getRole());
    }
}
