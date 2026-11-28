package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.Employee;
import com.stu.edu.vn.entity.enums.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    Optional<Employee> findByUserId(Long userId);

    boolean existsByUserId(Long userId);

    /** Toàn bộ nhân viên kèm tài khoản được nạp sẵn (không bị N+1), sắp xếp theo tên. */
    @Query("select e from Employee e join fetch e.user u join fetch u.role order by u.fullName asc, e.id asc")
    List<Employee> findAllWithUser();

    /** Nhân viên có tài khoản ở trạng thái cho trước (ví dụ chỉ ACTIVE, để chọn người xử lý đơn). */
    @Query("select e from Employee e join fetch e.user u join fetch u.role where u.status = :status order by u.fullName asc, e.id asc")
    List<Employee> findAllWithUserByStatus(@Param("status") UserStatus status);
}
