package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.CreateReviewRequest;
import com.stu.edu.vn.dto.PageResponse;
import com.stu.edu.vn.dto.ReplyReviewRequest;
import com.stu.edu.vn.dto.StaffReviewResponse;
import com.stu.edu.vn.dto.WalkInCustomers;
import com.stu.edu.vn.dto.ReviewResponse;
import com.stu.edu.vn.dto.ServiceReviewsResponse;
import com.stu.edu.vn.entity.Customer;
import com.stu.edu.vn.entity.Order;
import com.stu.edu.vn.entity.Review;
import com.stu.edu.vn.entity.User;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.exception.BadRequestException;
import com.stu.edu.vn.exception.ConflictException;
import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.repository.CustomerRepository;
import com.stu.edu.vn.repository.LaundryServiceRepository;
import com.stu.edu.vn.repository.OrderRepository;
import com.stu.edu.vn.repository.ReviewRepository;
import com.stu.edu.vn.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;
    private final LaundryServiceRepository serviceRepository;
    private final EmailService emailService;

    /**
     * Khách đánh giá một trong các đơn CỦA CHÍNH MÌNH, đơn phải COMPLETED, và tối đa một lần.
     * Đánh dấu orders.is_reviewed = true để giao diện ẩn nút "Đánh giá".
     */
    @Transactional
    public ReviewResponse create(UserPrincipal principal, CreateReviewRequest request) {
        Customer customer = customerRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new BadRequestException("Chỉ tài khoản khách hàng mới có thể đánh giá"));

        // đơn của người khác (hoặc không tồn tại / đã xóa mềm) đều báo là "không tìm thấy"
        Order order = orderRepository.findById(request.orderId())
                .filter(o -> !o.isDeleted() && o.getCustomer().getId().equals(customer.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));

        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw new BadRequestException("Chỉ có thể đánh giá đơn hàng đã hoàn thành (COMPLETED)");
        }
        if (order.isReviewed() || reviewRepository.existsByOrderId(order.getId())) {
            throw new ConflictException("Đơn hàng này đã được đánh giá");
        }

        Review review = reviewRepository.save(Review.builder()
                .order(order)
                .customer(customer)
                .rating(request.rating())
                .comment(request.comment().trim())
                .build());

        order.setReviewed(true);
        return ReviewResponse.from(review);
    }

    /** ADMIN / EMPLOYEE: danh sách đánh giá để trả lời, mới nhất trước. */
    @Transactional(readOnly = true)
    public PageResponse<StaffReviewResponse> searchForStaff(boolean onlyUnreplied, Integer rating, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);
        Integer safeRating = (rating != null && rating >= 1 && rating <= 5) ? rating : null;
        Page<Review> reviews = reviewRepository.searchForStaff(onlyUnreplied, safeRating,
                PageRequest.of(safePage, safeSize,
                        Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))));
        return PageResponse.of(reviews.map(StaffReviewResponse::from));
    }

    /** Số đánh giá chưa được trả lời (hiện trên nút lọc của trang quản lý). */
    @Transactional(readOnly = true)
    public long countUnreplied() {
        return reviewRepository.countByReplyContentIsNull();
    }

    /**
     * ADMIN / EMPLOYEE trả lời (hoặc sửa câu trả lời của) một đánh giá; để trống = xóa câu trả lời.
     * Câu trả lời hiện công khai dưới đánh giá; khách nhận email báo (trừ khách vãng lai).
     */
    @Transactional
    public StaffReviewResponse reply(Long id, ReplyReviewRequest request) {
        Review review = reviewRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đánh giá"));
        String content = request.content() == null ? "" : request.content().trim();
        if (content.isEmpty()) {
            review.setReplyContent(null);
            review.setRepliedAt(null);
        } else {
            boolean firstReply = review.getReplyContent() == null;
            review.setReplyContent(content);
            review.setRepliedAt(LocalDateTime.now());
            User user = review.getCustomer().getUser();
            if (firstReply && !WalkInCustomers.isWalkInEmail(user.getEmail())) {
                emailService.sendOrderUpdate(user.getEmail(), user.getFullName(), review.getOrder().getId(),
                        "Tiệm đã trả lời đánh giá của bạn: \"" + content + "\"");
            }
        }
        return StaffReviewResponse.from(review);
    }

    /** Công khai: các đánh giá đang hiển thị của một dịch vụ (mới nhất trước) + điểm trung bình. */
    @Transactional(readOnly = true)
    public ServiceReviewsResponse getByService(Long serviceId, int page, int size) {
        if (!serviceRepository.existsById(serviceId)) {
            throw new ResourceNotFoundException("Không tìm thấy dịch vụ");
        }
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        Page<Review> reviews = reviewRepository.findVisibleByServiceId(serviceId,
                PageRequest.of(safePage, safeSize,
                        Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))));

        Double average = reviewRepository.averageRatingByServiceId(serviceId);
        double averageRating = average == null ? 0.0
                : BigDecimal.valueOf(average).setScale(1, RoundingMode.HALF_UP).doubleValue();

        return new ServiceReviewsResponse(
                serviceId,
                averageRating,
                reviews.getTotalElements(),
                reviews.getNumber(),
                reviews.getSize(),
                reviews.getTotalPages(),
                reviews.getContent().stream().map(ReviewResponse::from).toList());
    }
}
