package com.pomu.kiroku.staff;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class InitialStaffCreator implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(InitialStaffCreator.class);

    private final StaffRepository staffRepository;
    private final PasswordEncoder passwordEncoder;
    private final String loginId;
    private final String name;
    private final String password;

    public InitialStaffCreator(StaffRepository staffRepository,
                               PasswordEncoder passwordEncoder,
                               @Value("${app.initial-staff.login-id:}") String loginId,
                               @Value("${app.initial-staff.name:}") String name,
                               @Value("${app.initial-staff.password:}") String password) {
        this.staffRepository = staffRepository;
        this.passwordEncoder = passwordEncoder;
        this.loginId = loginId;
        this.name = name;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (staffRepository.count() > 0) {
            return;
        }
        if (loginId.isBlank() || name.isBlank() || password.isBlank()) {
            log.warn("職員が1人もいません。application.properties に app.initial-staff の設定を入れてください。");
            return;
        }
                staffRepository.save(new Staff(loginId, name, passwordEncoder.encode(password), StaffRole.ADMIN));
        log.info("最初の職員を作りました（ログインID: {}）", loginId);
    }
}