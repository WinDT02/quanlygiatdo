package com.stu.edu.vn.repository;

import com.stu.edu.vn.entity.LaundryService;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import java.math.BigDecimal;
import java.util.List;

/**
 * Bảng giá chỉ để đọc cho chatbot. Cố ý dùng truy vấn native: nó chỉ phụ thuộc vào bảng
 * {@code services} (schema.sql), không phụ thuộc tên trường hay enum của entity.
 */
public interface ChatbotCatalogRepository extends Repository<LaundryService, Long> {

    interface ServiceRow {
        String getName();

        BigDecimal getPrice();

        String getUnit();
    }

    @Query(value = "select s.name as name, s.price as price, s.unit as unit "
            + "from services s where s.status = 'ACTIVE' order by s.name asc, s.id asc", nativeQuery = true)
    List<ServiceRow> findActiveServices();
}
