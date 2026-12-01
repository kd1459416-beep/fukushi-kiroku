package com.pomu.kiroku.handover;

import com.pomu.kiroku.record.SupportRecord;
import com.pomu.kiroku.record.SupportRecordRepository;
import com.pomu.kiroku.resident.Resident;
import com.pomu.kiroku.resident.ResidentRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/handover")
public class HandoverController {

    private static final int MAX_HIGHLIGHT_LENGTH = 200;

    private final SupportRecordRepository recordRepository;
    private final ResidentRepository residentRepository;
    private final HandoverNoteRepository noteRepository;
    private final HandoverHighlightRepository highlightRepository;

    public HandoverController(SupportRecordRepository recordRepository,
                              ResidentRepository residentRepository,
                              HandoverNoteRepository noteRepository,
                              HandoverHighlightRepository highlightRepository) {
        this.recordRepository = recordRepository;
        this.residentRepository = residentRepository;
        this.noteRepository = noteRepository;
        this.highlightRepository = highlightRepository;
    }

    @GetMapping
    public HandoverResponse get(@RequestParam LocalDate date) {
        List<SupportRecord> records =
                recordRepository.findByRecordDateAndImportantTrueAndCancelledFalseOrderByRecordTimeAsc(date);

        Map<UUID, Resident> residents = new HashMap<>();
        for (Resident resident : residentRepository.findAll()) {
            residents.put(resident.getId(), resident);
        }

        List<HandoverItem> items = new ArrayList<>();
        for (SupportRecord record : records) {
            Resident resident = residents.get(record.getResidentId());
            items.add(new HandoverItem(
                    record.getId(),
                    resident == null ? "" : resident.getRoom(),
                    resident == null ? "（不明な利用者）" : resident.getName(),
                    record.getRecordTime(),
                    record.getCategory().getLabel(),
                    record.getContent(),
                    record.getCreatedBy(),
                    record.getUpdatedBy()));
        }
        items.sort(Comparator
                .comparing(HandoverItem::room, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(HandoverItem::recordTime));

        List<HandoverNote> notes = noteRepository.findByNoteDateOrderByCreatedAtAsc(date);

        List<UUID> targetIds = new ArrayList<>();
        for (HandoverItem item : items) {
            targetIds.add(item.recordId());
        }
        for (HandoverNote note : notes) {
            targetIds.add(note.getId());
        }
        List<HandoverHighlight> highlights =
                targetIds.isEmpty() ? List.of() : highlightRepository.findByTargetIdIn(targetIds);

        return new HandoverResponse(date, items, notes, highlights);
    }

    @PostMapping("/notes")
    public HandoverNote addNote(@RequestBody HandoverNoteRequest request) {
        if (request.noteDate() == null) {
            throw badRequest("日付が指定されていません。");
        }
        if (isBlank(request.content())) {
            throw badRequest("申し送りの内容を入れてください。");
        }
        if (isBlank(request.createdBy())) {
            throw badRequest("記入者の名前を入れてください。");
        }
        HandoverNote note = new HandoverNote(
                request.noteDate(), request.content().trim(), request.createdBy().trim());
        return noteRepository.save(note);
    }

    @PostMapping("/highlights")
    public void addHighlight(@RequestBody HandoverHighlightRequest request) {
        if (request.targetType() == null || request.targetId() == null) {
            throw badRequest("マーカーを引く相手が指定されていません。");
        }
        if (isBlank(request.text())) {
            throw badRequest("マーカーを引く文字を選んでください。");
        }
        if (isBlank(request.createdBy())) {
            throw badRequest("記入者の名前を入れてください。");
        }
        String text = request.text().trim();
        if (text.length() > MAX_HIGHLIGHT_LENGTH) {
            throw badRequest("マーカーは" + MAX_HIGHLIGHT_LENGTH + "文字までにしてください。");
        }

        String content = switch (request.targetType()) {
            case RECORD -> recordRepository.findById(request.targetId())
                    .map(SupportRecord::getContent)
                    .orElse(null);
            case NOTE -> noteRepository.findById(request.targetId())
                    .map(HandoverNote::getContent)
                    .orElse(null);
        };
        if (content == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "マーカーを引く記録が見つかりません。");
        }
        if (!content.contains(text)) {
            throw badRequest("選んだ文字が見つかりません。画面を読み込み直してから、もう一度選んでください。");
        }
        if (highlightRepository.existsByTargetIdAndText(request.targetId(), text)) {
            return;
        }
        highlightRepository.save(
                new HandoverHighlight(request.targetType(), request.targetId(), text, request.createdBy().trim()));
    }

    @DeleteMapping("/highlights/{id}")
    public void removeHighlight(@PathVariable UUID id) {
        highlightRepository.deleteById(id);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}