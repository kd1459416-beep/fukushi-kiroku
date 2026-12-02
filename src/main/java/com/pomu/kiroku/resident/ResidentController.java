package com.pomu.kiroku.resident;

import java.util.List;
import java.util.UUID;
import java.text.Normalizer;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/residents")
public class ResidentController {

    private final ResidentRepository repository;

    public ResidentController(ResidentRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Resident> list() {
        return repository.findAll();
    }

    @PostMapping
    public Resident create(@RequestBody ResidentRequest request) {
        Resident resident = new Resident();
        apply(resident, request);
        return repository.save(resident);
    }

    @PutMapping("/{id}")
    public Resident update(@PathVariable UUID id, @RequestBody ResidentRequest request) {
        Resident resident = findOrThrow(id);
        apply(resident, request);
        return repository.save(resident);
    }

    @PostMapping("/{id}/active")
    public Resident changeActive(@PathVariable UUID id, @RequestBody ResidentActiveRequest request) {
        Resident resident = findOrThrow(id);
        resident.setActive(request.active());
        return repository.save(resident);
    }

    private void apply(Resident resident, ResidentRequest request) {
        String name = normalize(request.name());
        if (name == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "名前を入れてください。");
        }
        resident.setName(name);
        resident.setNameKana(normalize(request.nameKana()));
        resident.setRoom(normalize(request.room()));
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFKC).strip();
        return normalized.isEmpty() ? null : normalized;
    }

    private Resident findOrThrow(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "利用者が見つかりません。"));
    }
}