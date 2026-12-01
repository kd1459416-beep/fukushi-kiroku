package com.pomu.kiroku.schedule;

import com.pomu.kiroku.resident.Resident;
import com.pomu.kiroku.resident.ResidentRepository;
import com.pomu.kiroku.staff.CurrentStaff;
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
import org.springframework.web.bind.annotation.PutMapping;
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
    private final CurrentStaff currentStaff;

    public ScheduleController(ScheduleEventRepository eventRepository,
                              ResidentRepository residentRepository,
                              CurrentStaff currentStaff) {
        this.eventRepository = eventRepository;
        this.residentRepository = residentRepository;
        this.currentStaff = currentStaff;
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
        validate(request);
        ScheduleEvent event = new ScheduleEvent(
                request.startDate(),
                request.endDate(),
                request.startTime(),
                request.type(),
                request.title().trim(),
                request.residentId(),
                trimToNull(request.note()),
                currentStaff.name());
        return toView(eventRepository.save(event));
    }

    @PutMapping("/{id}")
    public ScheduleEventView update(@PathVariable UUID id, @RequestBody ScheduleEventRequest request) {
        validate(request);
        ScheduleEvent event = findOrThrow(id);
        if (event.isCancelled()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "取り消した予定は直せません。");
        }
        event.update(
                request.startDate(),
                request.endDate(),
                request.startTime(),
                request.type(),
                request.title().trim(),
                request.residentId(),
                trimToNull(request.note()),
                currentStaff.name());
        return toView(eventRepository.save(event));
    }

    @PostMapping("/{id}/cancel")
    public void cancel(@PathVariable UUID id) {
        ScheduleEvent event = findOrThrow(id);
        if (event.isCancelled()) {
            return;
        }
        event.cancel(currentStaff.name());
        eventRepository.save(event);
    }

    private void validate(ScheduleEventRequest request) {
        if (request.startDate() == null) {
            throw badRequest("日付を入れてください。");
        }
        if (request.type() == null) {
            throw badRequest("予定の種類を選んでください。");
        }
        if (isBlank(request.title())) {
            throw badRequest("予定の内容を入れてください。");
        }
        if (request.endDate() != null && request.endDate().isBefore(request.startDate())) {
            throw badRequest("終わりの日は、始まりの日と同じか、それより後にしてください。");
        }
    }

    private ScheduleEvent findOrThrow(UUID id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "予定が見つかりません。"));
    }

    private ScheduleEventView toView(ScheduleEvent event) {
        return toViews(List.of(event)).get(0);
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
                    event.getCreatedBy(),
                    event.getUpdatedBy()));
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

    private String trimToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}