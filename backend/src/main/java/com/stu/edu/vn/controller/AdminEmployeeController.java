package com.stu.edu.vn.controller;

import com.stu.edu.vn.dto.CreateEmployeeRequest;
import com.stu.edu.vn.dto.UpdateEmployeeRequest;
import com.stu.edu.vn.dto.EmployeeCreatedResponse;
import com.stu.edu.vn.dto.EmployeeResponse;
import com.stu.edu.vn.entity.enums.UserStatus;
import com.stu.edu.vn.service.EmployeeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Chỉ ADMIN (được ép bởi luật /api/admin/** trong SecurityConfig). */
@RestController
@RequestMapping("/api/admin/employees")
@RequiredArgsConstructor
public class AdminEmployeeController {

    private final EmployeeService employeeService;

    /** GET /api/admin/employees  hoặc  ?status=ACTIVE để chỉ liệt kê nhân viên có thể nhận đơn. */
    @GetMapping
    public List<EmployeeResponse> list(@RequestParam(required = false) UserStatus status) {
        return employeeService.list(status);
    }

    @PostMapping
    public ResponseEntity<EmployeeCreatedResponse> create(@Valid @RequestBody CreateEmployeeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(employeeService.create(request));
    }

    /** Sửa thông tin nhân viên; {id} là id nhân viên (EmployeeResponse.id). Có resetPassword thì trả kèm mật khẩu tạm. */
    @PutMapping("/{id}")
    public EmployeeCreatedResponse update(@PathVariable Long id, @Valid @RequestBody UpdateEmployeeRequest request) {
        return employeeService.update(id, request);
    }
}
