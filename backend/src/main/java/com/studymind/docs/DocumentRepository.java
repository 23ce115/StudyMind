package com.studymind.docs;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentRepository extends JpaRepository<Document, String> {
    List<Document> findByUserIdOrderByAddedAtDesc(String userId);

    List<Document> findByUserIdAndSubjectIgnoreCase(String userId, String subject);

    Optional<Document> findByIdAndUserId(String id, String userId);
}
