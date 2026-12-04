package com.studymind.study;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.databind.JsonNode;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A mind map as a JSON tree: {"label", "page"?, "children": [...]}. */
@Entity
@Table(name = "mind_maps")
@Getter
@Setter
public class MindMap extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String docId;
    private String title;
    @JdbcTypeCode(SqlTypes.JSON)
    private JsonNode data;
    private Instant createdAt = Instant.now();
}
