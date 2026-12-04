package com.studymind.plan;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import java.time.LocalDate;
import java.time.LocalTime;
import lombok.Getter;
import lombok.Setter;

/** A study task. Planner tasks have auto = true plus a time block, kind and unit. */
@Entity
@jakarta.persistence.Table(name = "tasks")
@Getter
@Setter
public class Task extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String title;
    private String detail;
    private String subject;
    private LocalDate date;
    @Column(name = "start_time")
    @JsonFormat(pattern = "HH:mm")
    private LocalTime start;
    @Column(name = "end_time")
    @JsonFormat(pattern = "HH:mm")
    private LocalTime end;
    private Integer minutes;
    private String kind;
    private Integer unit;
    private boolean completesUnit;
    private boolean done;
    private boolean auto;
}
