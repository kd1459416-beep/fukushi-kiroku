package com.pomu.kiroku.staff;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.util.UUID;

@Entity
public class Staff {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String loginId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String passwordHash;

    @Column(columnDefinition = "boolean not null default true")
    private boolean enabled = true;

    protected Staff() {
    }

    public Staff(String loginId, String name, String passwordHash) {
        this.loginId = loginId;
        this.name = name;
        this.passwordHash = passwordHash;
    }

    public UUID getId() { return id; }
    public String getLoginId() { return loginId; }
    public String getName() { return name; }
    public String getPasswordHash() { return passwordHash; }
    public boolean isEnabled() { return enabled; }
}