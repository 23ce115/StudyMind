package com.studymind.auth;

import com.studymind.config.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User extends BaseEntity {
    private String email;
    private String passwordHash;
    private String name;
    private String fullName;
    private String program;
    private int goalMinutes = 60;
    private int dailyQuestions = 50;
    private int xp;
    private boolean onboarded;
    private LocalDate lastPlannedOn;
    @Column(name = "last_doc_id")
    private String lastDocId;
    @Column(name = "last_doc_at")
    private Instant lastDocAt;
    private boolean emailVerified;
    private String googleSub;
    private String avatarUrl;
    private String plan = "free";
    private Instant createdAt = Instant.now();
}
