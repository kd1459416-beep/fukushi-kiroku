package com.pomu.kiroku.staff;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MeController {

    private final CurrentStaff currentStaff;

    public MeController(CurrentStaff currentStaff) {
        this.currentStaff = currentStaff;
    }

    @GetMapping("/api/me")
    public MeResponse me() {
        Staff staff = currentStaff.staff();
        return new MeResponse(staff.getLoginId(), staff.getName(), staff.getRole());
    }
}