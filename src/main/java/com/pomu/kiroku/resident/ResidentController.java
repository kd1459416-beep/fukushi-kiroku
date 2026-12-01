package com.pomu.kiroku.resident;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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
    public Resident create(@RequestBody Resident resident) {
        return repository.save(resident);
    }
}