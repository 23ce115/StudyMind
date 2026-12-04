package com.studymind.plan;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A subject with the student's self-rated weakness (1 = strong, 5 = very weak) and syllabus progress. */
@Entity
@jakarta.persistence.Table(name = "subjects")
@Getter
@Setter
public class Subject extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String name;
    private int weakness = 3;
    private int totalUnits = 5;
    private int unitsDone;
    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> topics = new ArrayList<>();
    private int missed;
}
