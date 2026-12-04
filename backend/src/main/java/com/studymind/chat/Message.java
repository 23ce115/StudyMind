package com.studymind.chat;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Entity;
import java.time.Instant;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A chat message. Assistant answers use heading/body/snippet/citation like the frontend expects. */
@Entity
@jakarta.persistence.Table(name = "messages")
@Getter
@Setter
public class Message extends BaseEntity {
    @JsonIgnore
    private String chatId;
    private String role;
    private String kind;
    private String text;
    private String heading;
    private String body;
    @JdbcTypeCode(SqlTypes.JSON)
    private Map<String, Object> snippet;
    private String citation;
    private Instant createdAt = Instant.now();
}
