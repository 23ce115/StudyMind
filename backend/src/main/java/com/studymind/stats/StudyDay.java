package com.studymind.stats;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/** Minutes studied and questions asked, per user per day. */
@Entity
@Table(name = "study_days")
@IdClass(StudyDay.Key.class)
@Getter
@Setter
public class StudyDay {
    @Id
    private String userId;
    @Id
    private LocalDate day;
    private int minutes;
    private int questions;

    public record Key(String userId, LocalDate day) implements Serializable {
        public Key() {
            this(null, null);
        }
    }
}
