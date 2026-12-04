package com.pomu.kiroku.record;

import com.pomu.kiroku.staff.CurrentStaff;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.ArrayList;
import java.util.LinkedHashSet;

@Service
public class SupportRecordService {

    private final SupportRecordRepository recordRepository;
    private final SupportRecordHistoryRepository historyRepository;
    private final CurrentStaff currentStaff;

    public SupportRecordService(SupportRecordRepository recordRepository,
            SupportRecordHistoryRepository historyRepository,
            CurrentStaff currentStaff) {
        this.recordRepository = recordRepository;
        this.historyRepository = historyRepository;
        this.currentStaff = currentStaff;
    }

    @Transactional
    public SupportRecord create(SupportRecord record) {
        if (record.getId() == null || record.getResidentId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "利用者を選んでください。");
        }
        if (record.getRecordDate() == null || record.getRecordTime() == null || record.getCategory() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "日付・時刻・種類が足りません。");
        }
        if (record.getContent() == null || record.getContent().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "内容を入れてください。");
        }
        record.setContent(record.getContent().trim());
        record.setCreatedBy(currentStaff.name());
        SupportRecord saved = recordRepository.save(record);
        historyRepository.save(
                SupportRecordHistory.of(saved, HistoryAction.CREATED, 0L, saved.getCreatedBy(), null));
        return saved;
    }

    @Transactional
    public List<SupportRecord> createBulk(RecordBulkCreateRequest request) {
        if (request.residentIds() == null || request.residentIds().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "利用者を1人以上選んでください。");
        }
        if (request.recordDate() == null || request.recordTime() == null || request.category() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "日付・時刻・種類が足りません。");
        }
        if (request.content() == null || request.content().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "内容を入れてください。");
        }

        String staffName = currentStaff.name();
        List<SupportRecord> savedRecords = new ArrayList<>();
        for (UUID residentId : new LinkedHashSet<>(request.residentIds())) {
            SupportRecord record = new SupportRecord();
            record.setResidentId(residentId);
            record.setRecordDate(request.recordDate());
            record.setRecordTime(request.recordTime());
            record.setCategory(request.category());
            record.setContent(request.content().trim());
            record.setImportant(request.important());
            record.setCreatedBy(staffName);

            SupportRecord saved = recordRepository.save(record);
            historyRepository.save(
                    SupportRecordHistory.of(saved, HistoryAction.CREATED, 0L, staffName, null));
            savedRecords.add(saved);
        }
        return savedRecords;
    }

    @Transactional
    public SupportRecord update(UUID id, RecordUpdateRequest request) {
        SupportRecord record = findOrThrow(id);
        checkVersion(record, request.version());
        if (record.isCancelled()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "取り消し済みの記録は修正できません。");
        }
        String staffName = currentStaff.name();
        record.applyUpdate(request.recordTime(), request.category(),
                request.content(), request.important(), staffName);
        historyRepository.save(
                SupportRecordHistory.of(record, HistoryAction.UPDATED,
                        request.version() + 1, staffName, request.reason()));
        return record;
    }

    @Transactional
    public SupportRecord cancel(UUID id, RecordCancelRequest request) {
        SupportRecord record = findOrThrow(id);
        checkVersion(record, request.version());
        if (record.isCancelled()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "この記録はすでに取り消されています。");
        }
        String staffName = currentStaff.name();
        record.cancel(staffName, request.reason());
        historyRepository.save(
                SupportRecordHistory.of(record, HistoryAction.CANCELLED,
                        request.version() + 1, staffName, request.reason()));
        return record;
    }

    public List<SupportRecordHistory> history(UUID id) {
        findOrThrow(id);
        return historyRepository.findByRecordIdOrderByVersionNumberAsc(id);
    }

    private SupportRecord findOrThrow(UUID id) {
        return recordRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "記録が見つかりません。"));
    }

    private void checkVersion(SupportRecord record, Long version) {
        if (!record.getVersion().equals(version)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "他の職員が先にこの記録を修正しました。最新の内容を確認してから、もう一度修正してください。");
        }
    }
}