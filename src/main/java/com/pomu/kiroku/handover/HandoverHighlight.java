package com.pomu.kiroku.handover;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
public class HandoverHighlight {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    private HighlightTarget targetType;

    private UUID targetId;

    @Column(columnDefinition = "text")
    private String text;

    private String createdBy;
    private LocalDateTime createdAt;

    protected HandoverHighlight() {
    }

    public HandoverHighlight(HighlightTarget targetType, UUID targetId, String text, String createdBy) {
        this.targetType = targetType;
        this.targetId = targetId;
        this.text = text;
        this.createdBy = createdBy;
    }

    @PrePersist
    void beforeFirstSave() {
        createdAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public HighlightTarget getTargetType() { return targetType; }
    public UUID getTargetId() { return targetId; }
    public String getText() { return text; }
    public String getCreatedBy() { return createdBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}