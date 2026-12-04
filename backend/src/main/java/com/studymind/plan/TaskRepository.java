package com.studymind.plan;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;

public interface TaskRepository extends JpaRepository<Task, String> {
    List<Task> findByUserIdOrderByDateAscStartAsc(String userId);

    List<Task> findByUserIdAndDate(String userId, LocalDate date);

    Optional<Task> findByIdAndUserId(String id, String userId);

    List<Task> findByUserIdAndAutoTrueAndDoneFalseAndDateBefore(String userId, LocalDate date);

    @Modifying
    @Transactional
    void deleteByUserIdAndAutoTrueAndDoneFalseAndDateGreaterThanEqual(String userId, LocalDate date);
}
