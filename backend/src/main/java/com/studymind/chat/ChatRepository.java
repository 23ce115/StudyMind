package com.studymind.chat;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatRepository extends JpaRepository<Chat, String> {
    List<Chat> findByUserIdOrderByUpdatedAtDesc(String userId);

    Optional<Chat> findByIdAndUserId(String id, String userId);

    long countByUserId(String userId);
}
