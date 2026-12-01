package com.pomu.kiroku.staff;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class CurrentStaff {

    private final StaffRepository staffRepository;

    public CurrentStaff(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    public Staff staff() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null) {
            throw notLoggedIn();
        }
        return staffRepository.findByLoginId(authentication.getName())
                .filter(Staff::isEnabled)
                .orElseThrow(this::notLoggedIn);
    }

    public String name() {
        return staff().getName();
    }

    private ResponseStatusException notLoggedIn() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "ログインしていません。");
    }
}