package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.UpdateUserStatusRequest;
import com.stu.edu.vn.dto.UserStatusResponse;
import com.stu.edu.vn.security.UserPrincipal;
import com.stu.edu.vn.service.UserManagementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Chỉ ADMIN (được ép bởi luật /api/admin/** trong SecurityConfig). */
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

    private final UserManagementService userManagementService;

    /** {id} là id USER (EmployeeResponse.userId), không phải id nhân viên. */
    @PutMapping("/{id}/status")
    public UserStatusResponse updateStatus(@AuthenticationPrincipal UserPrincipal admin,
                                           @PathVariable Long id,
                                           @Valid @RequestBody UpdateUserStatusRequest request) {
        return userManagementService.updateStatus(admin, id, request);
    }
}
