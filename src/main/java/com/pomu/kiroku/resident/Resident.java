package com.pomu.kiroku.resident;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.util.UUID;

@Entity
public class Resident {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String name;
    private String nameKana;
    private String room;

    @Column(columnDefinition = "boolean not null default true")
    private boolean active = true;

    public Resident() {
    }

    public UUID getId() { return id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getNameKana() { return nameKana; }
    public void setNameKana(String nameKana) { this.nameKana = nameKana; }

    public String getRoom() { return room; }
    public void setRoom(String room) { this.room = room; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}