package com.pomu.kiroku.staff;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class MeController {

    private final StaffRepository staffRepository;

    public MeController(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    @GetMapping("/api/me")
    public MeResponse me(Authentication authentication) {
        Staff staff = staffRepository.findByLoginId(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "ログインしていません。"));
        return new MeResponse(staff.getLoginId(), staff.getName());
    }
}