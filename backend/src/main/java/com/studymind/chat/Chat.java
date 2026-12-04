package com.studymind.chat;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@jakarta.persistence.Table(name = "chats")
@Getter
@Setter
public class Chat extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String title;
    private String docId;
    private Instant updatedAt = Instant.now();
}
