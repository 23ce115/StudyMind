package com.studymind.plan;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;

public interface SubjectRepository extends JpaRepository<Subject, String> {
    List<Subject> findByUserIdOrderByName(String userId);

    Optional<Subject> findByUserIdAndNameIgnoreCase(String userId, String name);
}
