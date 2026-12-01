package com.pomu.kiroku.handover;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
public class HandoverNote {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private LocalDate noteDate;

    @Column(columnDefinition = "text")
    private String content;

    private String createdBy;
    private LocalDateTime createdAt;

    protected HandoverNote() {
    }

    public HandoverNote(LocalDate noteDate, String content, String createdBy) {
        this.noteDate = noteDate;
        this.content = content;
        this.createdBy = createdBy;
    }

    @PrePersist
    void beforeFirstSave() {
        createdAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public LocalDate getNoteDate() { return noteDate; }
    public String getContent() { return content; }
    public String getCreatedBy() { return createdBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}