package com.studymind.stats;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Activity extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String type;
    private String title;
    private String sub;
    private Instant at;
}
