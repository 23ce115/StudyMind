package com.studymind.study;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;

public interface FlashcardRepository extends JpaRepository<Flashcard, String> {
    List<Flashcard> findByUserIdOrderByCreatedAtAsc(String userId);

    Optional<Flashcard> findByIdAndUserId(String id, String userId);

    @Modifying
    @Transactional
    void deleteByDocId(String docId);
}
