package com.pomu.kiroku.record;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SupportRecordController {

    private final SupportRecordRepository repository;
    private final SupportRecordService service;

    public SupportRecordController(SupportRecordRepository repository, SupportRecordService service) {
        this.repository = repository;
        this.service = service;
    }

    @GetMapping("/api/residents/{residentId}/records")
    public List<SupportRecord> listByDate(
            @PathVariable UUID residentId,
            @RequestParam LocalDate date) {
        return repository.findByResidentIdAndRecordDateOrderByRecordTimeAsc(residentId, date);
    }

    @GetMapping("/api/records")
    public List<SupportRecord> listAllByDate(@RequestParam LocalDate date) {
        return repository.findByRecordDateOrderByRecordTimeAsc(date);
    }

    @PostMapping("/api/records")
    public SupportRecord create(@RequestBody SupportRecord record) {
        return service.create(record);
    }

    @PostMapping("/api/records/bulk")
    public List<SupportRecord> createBulk(@RequestBody RecordBulkCreateRequest request) {
        return service.createBulk(request);
    }

    @PutMapping("/api/records/{id}")
    public SupportRecord update(@PathVariable UUID id, @RequestBody RecordUpdateRequest request) {
        return service.update(id, request);
    }

    @PostMapping("/api/records/{id}/cancel")
    public SupportRecord cancel(@PathVariable UUID id, @RequestBody RecordCancelRequest request) {
        return service.cancel(id, request);
    }

    @GetMapping("/api/records/{id}/history")
    public List<SupportRecordHistory> history(@PathVariable UUID id) {
        return service.history(id);
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String, String> handleConflict() {
        return Map.of("message", "他の職員がほぼ同時にこの記録を修正しました。最新の内容を確認してから、もう一度修正してください。");
    }
}