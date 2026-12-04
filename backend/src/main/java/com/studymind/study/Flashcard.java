package com.studymind.study;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@jakarta.persistence.Table(name = "flashcards")
@Getter
@Setter
public class Flashcard extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String docId;
    private String front;
    private String back;
    /** Leitner box 1..5. */
    private int box = 1;
    private Instant due = Instant.now();
    private Instant createdAt = Instant.now();
    private Instant reviewedAt;
}
