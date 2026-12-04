package com.studymind.config;

import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import lombok.Getter;
import lombok.Setter;

@MappedSuperclass
@Getter
@Setter
public abstract class BaseEntity {
    @Id
    private String id;

    @PrePersist
    void assignId() {
        if (id == null) id = Ids.next();
    }
}
