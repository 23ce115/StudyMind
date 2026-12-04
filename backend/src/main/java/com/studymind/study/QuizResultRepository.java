package com.studymind.study;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuizResultRepository extends JpaRepository<QuizResult, String> {
    List<QuizResult> findByUserIdOrderByAtAsc(String userId);

    List<QuizResult> findTop3ByUserIdAndSubjectIgnoreCaseOrderByAtDesc(String userId, String subject);
}
