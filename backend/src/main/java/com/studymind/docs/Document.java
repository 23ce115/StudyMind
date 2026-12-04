package com.studymind.docs;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.studymind.config.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@jakarta.persistence.Table(name = "documents")
@Getter
@Setter
public class Document extends BaseEntity {
    @JsonIgnore
    private String userId;
    private String name;
    private String subject;
    @Column(name = "size_mb")
    @JsonProperty("size")
    private double sizeMb;
    private int pages;
    @Column(name = "read_pages")
    @JsonProperty("read")
    private int readPages;
    private String status = "processing";
    private String error;
    @JsonIgnore
    private String filePath;
    private Instant addedAt = Instant.now();
}
