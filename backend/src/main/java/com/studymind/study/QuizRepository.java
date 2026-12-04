package com.studymind.study;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuizRepository extends JpaRepository<Quiz, String> {
    List<Quiz> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<Quiz> findByIdAndUserId(String id, String userId);
}
