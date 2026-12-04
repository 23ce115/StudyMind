package com.studymind.study;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MindMapRepository extends JpaRepository<MindMap, String> {
    List<MindMap> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<MindMap> findByIdAndUserId(String id, String userId);
}
