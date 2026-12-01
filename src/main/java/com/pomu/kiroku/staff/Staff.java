package com.pomu.kiroku.staff;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(20) not null default 'STAFF'")
    private StaffRole role = StaffRole.STAFF;

    protected Staff() {
    }

    public Staff(String loginId, String name, String passwordHash, StaffRole role) {
        this.loginId = loginId;
        this.name = name;
        this.passwordHash = passwordHash;
        this.role = role;
    }

    public UUID getId() { return id; }
    public String getLoginId() { return loginId; }
    public String getName() { return name; }
    public String getPasswordHash() { return passwordHash; }
    public boolean isEnabled() { return enabled; }
    public StaffRole getRole() { return role; }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public void changePassword(String passwordHash) {
        this.passwordHash = passwordHash;
    }
}