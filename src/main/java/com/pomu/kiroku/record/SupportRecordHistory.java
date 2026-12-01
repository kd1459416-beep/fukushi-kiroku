package com.pomu.kiroku.record;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
public class SupportRecordHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID recordId;
    private Long versionNumber;

    @Enumerated(EnumType.STRING)
    private HistoryAction action;

    private LocalTime recordTime;

    @Enumerated(EnumType.STRING)
    private RecordCategory category;

    @Column(columnDefinition = "text")
    private String content;

    private boolean important;

    private String changedBy;
    private LocalDateTime changedAt;
    private String reason;

    protected SupportRecordHistory() {
    }

    public static SupportRecordHistory of(SupportRecord record, HistoryAction action,
                                          Long versionNumber, String changedBy, String reason) {
        SupportRecordHistory history = new SupportRecordHistory();
        history.recordId = record.getId();
        history.versionNumber = versionNumber;
        history.action = action;
        history.recordTime = record.getRecordTime();
        history.category = record.getCategory();
        history.content = record.getContent();
        history.important = record.isImportant();
        history.changedBy = changedBy;
        history.changedAt = LocalDateTime.now();
        history.reason = reason;
        return history;
    }

    public UUID getId() { return id; }
    public UUID getRecordId() { return recordId; }
    public Long getVersionNumber() { return versionNumber; }
    public HistoryAction getAction() { return action; }
    public LocalTime getRecordTime() { return recordTime; }
    public RecordCategory getCategory() { return category; }
    public String getContent() { return content; }
    public boolean isImportant() { return important; }
    public String getChangedBy() { return changedBy; }
    public LocalDateTime getChangedAt() { return changedAt; }
    public String getReason() { return reason; }
}