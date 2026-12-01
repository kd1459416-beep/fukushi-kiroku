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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/handover")
public class HandoverController {

    private final SupportRecordRepository recordRepository;
    private final ResidentRepository residentRepository;
    private final HandoverNoteRepository noteRepository;

    public HandoverController(SupportRecordRepository recordRepository,
                              ResidentRepository residentRepository,
                              HandoverNoteRepository noteRepository) {
        this.recordRepository = recordRepository;
        this.residentRepository = residentRepository;
        this.noteRepository = noteRepository;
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
        return new HandoverResponse(date, items, notes);
    }

    @PostMapping("/notes")
    public HandoverNote addNote(@RequestBody HandoverNoteRequest request) {
        if (request.noteDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "日付が指定されていません。");
        }
        if (request.content() == null || request.content().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "申し送りの内容を入れてください。");
        }
        if (request.createdBy() == null || request.createdBy().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "記入者の名前を入れてください。");
        }
        HandoverNote note = new HandoverNote(
                request.noteDate(), request.content().trim(), request.createdBy().trim());
        return noteRepository.save(note);
    }
}