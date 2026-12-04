package com.studymind.plan;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Entity
@jakarta.persistence.Table(name = "exams")
@Getter
@Setter
public class Exam extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String name;
    private String subject;
    private LocalDate date;
}
