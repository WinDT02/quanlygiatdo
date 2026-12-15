package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.BestSellerResponse;
import com.stu.edu.vn.dto.ServiceRequest;
import com.stu.edu.vn.dto.ServiceResponse;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.service.ServiceCatalogService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/services")
@RequiredArgsConstructor
public class ServiceController {

    private final ServiceCatalogService serviceCatalogService;

    /**
     * Công khai: chỉ các dịch vụ ACTIVE.
     * ADMIN đã đăng nhập có thể thêm ?all=true để xem cả dịch vụ INACTIVE (để kích hoạt lại).
     */
    @GetMapping
    public List<ServiceResponse> list(@RequestParam(defaultValue = "false") boolean all,
                                      @AuthenticationPrincipal UserPrincipal principal) {
        return serviceCatalogService.list(all && isAdmin(principal));
    }

    /** Công khai: gói bán chạy. GET /api/services/best-sellers?days=90&limit=4 */
    @GetMapping("/best-sellers")
    public List<BestSellerResponse> bestSellers(@RequestParam(defaultValue = "90") int days,
                                                @RequestParam(defaultValue = "4") int limit) {
        return serviceCatalogService.bestSellers(days, limit);
    }

    @GetMapping("/{id}")
    public ServiceResponse get(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return serviceCatalogService.getById(id, isAdmin(principal));
    }

    @PostMapping
    public ResponseEntity<ServiceResponse> create(@Valid @RequestBody ServiceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(serviceCatalogService.create(request));
    }

    @PutMapping("/{id}")
    public ServiceResponse update(@PathVariable Long id, @Valid @RequestBody ServiceRequest request) {
        return serviceCatalogService.update(id, request);
    }

    /** Xóa mềm -> trạng thái INACTIVE. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        serviceCatalogService.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    /** principal là null với request ẩn danh. */
    private boolean isAdmin(UserPrincipal principal) {
        return principal != null && "ADMIN".equals(principal.getRole());
    }
}
