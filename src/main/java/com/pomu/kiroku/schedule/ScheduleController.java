package com.pomu.kiroku.schedule;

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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/schedule")
public class ScheduleController {

    private final ScheduleEventRepository eventRepository;
    private final ResidentRepository residentRepository;

    public ScheduleController(ScheduleEventRepository eventRepository,
                              ResidentRepository residentRepository) {
        this.eventRepository = eventRepository;
        this.residentRepository = residentRepository;
    }

    @GetMapping
    public List<ScheduleEventView> list(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return toViews(eventRepository.findOverlapping(from, to));
    }

    @GetMapping("/day")
    public List<ScheduleEventView> day(@RequestParam LocalDate date) {
        return toViews(eventRepository.findOverlapping(date, date));
    }

    @PostMapping
    public ScheduleEventView create(@RequestBody ScheduleEventRequest request) {
        if (request.startDate() == null) {
            throw badRequest("日付が指定されていません。");
        }
        if (request.type() == null) {
            throw badRequest("予定の種類を選んでください。");
        }
        if (isBlank(request.title())) {
            throw badRequest("予定の内容を入れてください。");
        }
        if (isBlank(request.createdBy())) {
            throw badRequest("記入者の名前を入れてください。");
        }
        if (request.endDate() != null && request.endDate().isBefore(request.startDate())) {
            throw badRequest("終わりの日は、始まりの日と同じか、それより後にしてください。");
        }

        ScheduleEvent event = new ScheduleEvent(
                request.startDate(),
                request.endDate(),
                request.startTime(),
                request.type(),
                request.title().trim(),
                request.residentId(),
                isBlank(request.note()) ? null : request.note().trim(),
                request.createdBy().trim());
        ScheduleEvent saved = eventRepository.save(event);
        return toViews(List.of(saved)).get(0);
    }

        @PostMapping("/{id}/cancel")
    public void cancel(@PathVariable UUID id, @RequestBody ScheduleCancelRequest request) {
        if (request == null || isBlank(request.cancelledBy())) {
            throw badRequest("記入者の名前を入れてください。");
        }
        ScheduleEvent event = eventRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "予定が見つかりません。"));
        if (event.isCancelled()) {
            return;
        }
        event.cancel(request.cancelledBy().trim());
        eventRepository.save(event);
    }

    private List<ScheduleEventView> toViews(List<ScheduleEvent> events) {
        Map<UUID, Resident> residents = new HashMap<>();
        for (Resident resident : residentRepository.findAll()) {
            residents.put(resident.getId(), resident);
        }

        List<ScheduleEventView> views = new ArrayList<>();
        for (ScheduleEvent event : events) {
            views.add(new ScheduleEventView(
                    event.getId(),
                    event.getStartDate(),
                    event.getEndDate(),
                    event.getStartTime(),
                    event.getType(),
                    event.getType().getLabel(),
                    event.getTitle(),
                    event.getResidentId(),
                    residentLabel(residents, event.getResidentId()),
                    event.getNote(),
                    event.getCreatedBy()));
        }
        views.sort(Comparator
                .comparing(ScheduleEventView::startDate)
                .thenComparing(ScheduleEventView::startTime, Comparator.nullsFirst(Comparator.naturalOrder())));
        return views;
    }

    private String residentLabel(Map<UUID, Resident> residents, UUID residentId) {
        if (residentId == null) {
            return null;
        }
        Resident resident = residents.get(residentId);
        if (resident == null) {
            return "（不明な利用者）";
        }
        String room = resident.getRoom() == null ? "" : resident.getRoom();
        return (room + " " + resident.getName()).trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}