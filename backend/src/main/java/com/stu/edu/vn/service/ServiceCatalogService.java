package com.stu.edu.vn.service;

import com.stu.edu.vn.dto.BestSellerResponse;
import com.stu.edu.vn.dto.ServiceRequest;
import com.stu.edu.vn.dto.ServiceResponse;
import com.stu.edu.vn.entity.LaundryService;
import com.stu.edu.vn.entity.enums.OrderStatus;
import com.stu.edu.vn.entity.enums.ServiceStatus;
import com.stu.edu.vn.exception.ResourceNotFoundException;
import com.stu.edu.vn.repository.LaundryServiceRepository;
import com.stu.edu.vn.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/** Danh mục dịch vụ giặt (entity LaundryService, bảng "services"). */
@Service
@RequiredArgsConstructor
public class ServiceCatalogService {

    private final LaundryServiceRepository repository;
    private final OrderRepository orderRepository;

    /**
     * Gói bán chạy (công khai, cho trang chủ): xếp theo số đơn không bị hủy trong {@code days} ngày gần nhất,
     * chỉ lấy các gói đang bán. Không lộ doanh thu, chỉ có số đơn.
     */
    @Transactional(readOnly = true)
    public List<BestSellerResponse> bestSellers(int days, int limit) {
        int safeDays = Math.min(Math.max(days, 7), 365);
        int safeLimit = Math.min(Math.max(limit, 1), 10);
        LocalDateTime now = LocalDateTime.now();
        java.util.Set<Long> activeIds = repository.findByStatusOrderByIdAsc(ServiceStatus.ACTIVE).stream()
                .map(LaundryService::getId)
                .collect(java.util.stream.Collectors.toSet());
        return orderRepository.findServiceUsage(OrderStatus.CANCELLED, now.minusDays(safeDays), now.plusMinutes(1)).stream()
                .filter(row -> activeIds.contains(row.getServiceId()))
                .limit(safeLimit)
                .map(row -> new BestSellerResponse(row.getServiceId(), row.getServiceName(),
                        row.getOrderCount() != null ? row.getOrderCount() : 0L))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ServiceResponse> list(boolean includeInactive) {
        List<LaundryService> services = includeInactive
                ? repository.findAllByOrderByIdAsc()
                : repository.findByStatusOrderByIdAsc(ServiceStatus.ACTIVE);
        return services.stream().map(ServiceResponse::from).toList();
    }

    /** Người dùng ẩn danh không bao giờ thấy dịch vụ INACTIVE (họ nhận 404). */
    @Transactional(readOnly = true)
    public ServiceResponse getById(Long id, boolean includeInactive) {
        LaundryService service = findOrThrow(id);
        if (!includeInactive && service.getStatus() != ServiceStatus.ACTIVE) {
            throw new ResourceNotFoundException("Không tìm thấy dịch vụ");
        }
        return ServiceResponse.from(service);
    }

    @Transactional
    public ServiceResponse create(ServiceRequest request) {
        LaundryService service = LaundryService.builder()
                .name(request.name().trim())
                .price(request.price())
                .unit(request.unit().trim())
                .maxKg(request.maxKg())
                .description(blankToNull(request.description()))
                .imageUrl(blankToNull(request.imageUrl()))
                .status(request.status() != null ? request.status() : ServiceStatus.ACTIVE)
                .build();
        return ServiceResponse.from(repository.save(service));
    }

    /**
     * Đổi giá chỉ ảnh hưởng các đơn sau này:
     * các dòng đơn cũ giữ nguyên unit_price đã chụp lại lúc tạo.
     */
    @Transactional
    public ServiceResponse update(Long id, ServiceRequest request) {
        LaundryService service = findOrThrow(id);
        service.setName(request.name().trim());
        service.setPrice(request.price());
        service.setUnit(request.unit().trim());
        service.setMaxKg(request.maxKg());
        service.setDescription(blankToNull(request.description()));
        service.setImageUrl(blankToNull(request.imageUrl()));
        if (request.status() != null) {
            service.setStatus(request.status());
        }
        return ServiceResponse.from(service);
    }

    /** Xóa mềm: dòng được giữ lại (order_items tham chiếu tới nó) và chỉ bị đánh dấu INACTIVE. */
    @Transactional
    public void deactivate(Long id) {
        findOrThrow(id).setStatus(ServiceStatus.INACTIVE);
    }

    private LaundryService findOrThrow(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dịch vụ"));
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
