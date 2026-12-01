package com.pomu.kiroku.record;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

@Entity
public class SupportRecord {

    @Id
    private UUID id;

    private UUID residentId;
    private LocalDate recordDate;
    private LocalTime recordTime;

    @Enumerated(EnumType.STRING)
    private RecordCategory category;

    @Column(columnDefinition = "text")
    private String content;

    private boolean important;

    @Version
    private Long version;

    private String createdBy;
    private LocalDateTime createdAt;
    private String updatedBy;
    private LocalDateTime updatedAt;

    private boolean cancelled;
    private String cancelReason;

    public SupportRecord() {
    }

    @PrePersist
    void beforeFirstSave() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        createdAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getResidentId() { return residentId; }
    public void setResidentId(UUID residentId) { this.residentId = residentId; }

    public LocalDate getRecordDate() { return recordDate; }
    public void setRecordDate(LocalDate recordDate) { this.recordDate = recordDate; }

    public LocalTime getRecordTime() { return recordTime; }
    public void setRecordTime(LocalTime recordTime) { this.recordTime = recordTime; }

    public RecordCategory getCategory() { return category; }
    public void setCategory(RecordCategory category) { this.category = category; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public boolean isImportant() { return important; }
    public void setImportant(boolean important) { this.important = important; }

    public Long getVersion() { return version; }

    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }

    public String getUpdatedBy() { return updatedBy; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    public boolean isCancelled() { return cancelled; }
    public String getCancelReason() { return cancelReason; }

        public void applyUpdate(java.time.LocalTime recordTime, RecordCategory category,
                            String content, boolean important, String updatedBy) {
        this.recordTime = recordTime;
        this.category = category;
        this.content = content;
        this.important = important;
        this.updatedBy = updatedBy;
        this.updatedAt = LocalDateTime.now();
    }
    public void cancel(String cancelledBy, String reason) {
        this.cancelled = true;
        this.cancelReason = reason;
        this.updatedBy = cancelledBy;
        this.updatedAt = LocalDateTime.now();
    }
}