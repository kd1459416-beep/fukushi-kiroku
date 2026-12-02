package com.pomu.kiroku.schedule;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

@Entity
public class ScheduleEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private LocalDate startDate;
    private LocalDate endDate;
    private LocalTime startTime;

    @Enumerated(EnumType.STRING)
    private EventType type;

    private String title;
    private UUID residentId;
    private UUID sourceRecordId;

    @Column(columnDefinition = "text")
    private String note;

    private String createdBy;
    private LocalDateTime createdAt;

    private String updatedBy;
    private LocalDateTime updatedAt;

    @Column(columnDefinition = "boolean not null default false")
    private boolean cancelled;

    private String cancelledBy;
    private LocalDateTime cancelledAt;

    protected ScheduleEvent() {
    }

    public ScheduleEvent(LocalDate startDate, LocalDate endDate, LocalTime startTime, EventType type,
            String title, UUID residentId, String note, String createdBy) {
        this.startDate = startDate;
        this.endDate = endDate;
        this.startTime = startTime;
        this.type = type;
        this.title = title;
        this.residentId = residentId;
        this.note = note;
        this.createdBy = createdBy;
    }

    @PrePersist
    void beforeFirstSave() {
        createdAt = LocalDateTime.now();
    }

    public void update(LocalDate startDate, LocalDate endDate, LocalTime startTime, EventType type,
            String title, UUID residentId, String note, String updatedBy) {
        this.startDate = startDate;
        this.endDate = endDate;
        this.startTime = startTime;
        this.type = type;
        this.title = title;
        this.residentId = residentId;
        this.note = note;
        this.updatedBy = updatedBy;
        this.updatedAt = LocalDateTime.now();
    }

    public void cancel(String cancelledBy) {
        this.cancelled = true;
        this.cancelledBy = cancelledBy;
        this.cancelledAt = LocalDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public LocalTime getStartTime() {
        return startTime;
    }

    public EventType getType() {
        return type;
    }

    public String getTitle() {
        return title;
    }

    public UUID getResidentId() {
        return residentId;
    }

    public String getNote() {
        return note;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public String getUpdatedBy() {
        return updatedBy;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public boolean isCancelled() {
        return cancelled;
    }

    public String getCancelledBy() {
        return cancelledBy;
    }

    public LocalDateTime getCancelledAt() {
        return cancelledAt;
    }

    public UUID getSourceRecordId() {
        return sourceRecordId;
    }

    public void setSourceRecordId(UUID sourceRecordId) {
        this.sourceRecordId = sourceRecordId;
    }
}