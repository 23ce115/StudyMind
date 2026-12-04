package com.studymind.plan;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalTime;
import lombok.Getter;
import lombok.Setter;

/** A weekly free slot. day: 1 = Monday ... 7 = Sunday. */
@Entity
@Table(name = "time_slots")
@Getter
@Setter
public class TimeSlot extends BaseEntity {
    @JsonIgnore
    private String userId;
    private int day;
    @Column(name = "start_time")
    @JsonFormat(pattern = "HH:mm")
    private LocalTime start;
    @Column(name = "end_time")
    @JsonFormat(pattern = "HH:mm")
    private LocalTime end;
}
