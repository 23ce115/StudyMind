package com.studymind.study;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.Instant;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@jakarta.persistence.Table(name = "quizzes")
@Getter
@Setter
public class Quiz extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String docId;
    private String subject;
    private String title;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<Question> questions;
    private Instant createdAt = Instant.now();

    /** Same shape as the frontend: q, options, answer (index), why. */
    public record Question(String q, List<String> options, int answer, String why) {}
}
