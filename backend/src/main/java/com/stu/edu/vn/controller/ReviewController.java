package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.CreateReviewRequest;
import com.stu.edu.vn.dto.PageResponse;
import com.stu.edu.vn.dto.ReplyReviewRequest;
import com.stu.edu.vn.dto.StaffReviewResponse;
import com.stu.edu.vn.dto.ReviewResponse;
import com.stu.edu.vn.dto.ServiceReviewsResponse;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    /** Chỉ CUSTOMER (SecurityConfig). */
    @PostMapping
    public ResponseEntity<ReviewResponse> create(@AuthenticationPrincipal UserPrincipal principal,
                                                 @Valid @RequestBody CreateReviewRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reviewService.create(principal, request));
    }

    /** ADMIN / EMPLOYEE: GET /api/reviews/manage?unreplied=true&rating=5&page=0&size=20 */
    @GetMapping("/manage")
    public PageResponse<StaffReviewResponse> manage(@RequestParam(defaultValue = "false") boolean unreplied,
                                                    @RequestParam(required = false) Integer rating,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size) {
        return reviewService.searchForStaff(unreplied, rating, page, size);
    }

    /** ADMIN / EMPLOYEE: số đánh giá chưa trả lời. */
    @GetMapping("/manage/unreplied-count")
    public java.util.Map<String, Long> unrepliedCount() {
        return java.util.Map.of("count", reviewService.countUnreplied());
    }

    /** ADMIN / EMPLOYEE trả lời một đánh giá (để trống = xóa câu trả lời). */
    @PutMapping("/{id}/reply")
    public StaffReviewResponse reply(@PathVariable Long id, @Valid @RequestBody ReplyReviewRequest request) {
        return reviewService.reply(id, request);
    }

    /** Công khai. GET /api/reviews/service/1?page=0&size=10 */
    @GetMapping("/service/{serviceId}")
    public ServiceReviewsResponse byService(@PathVariable Long serviceId,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return reviewService.getByService(serviceId, page, size);
    }
}
