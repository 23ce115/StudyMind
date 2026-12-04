package com.studymind.study;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@jakarta.persistence.Table(name = "quiz_results")
@Getter
@Setter
public class QuizResult extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String quizId;
    private String subject;
    private int score;
    private int total;
    private Instant at = Instant.now();
}
