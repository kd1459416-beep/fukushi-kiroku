package com.pomu.kiroku.handover;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HandoverNoteRepository extends JpaRepository<HandoverNote, UUID> {

    List<HandoverNote> findByNoteDateOrderByCreatedAtAsc(LocalDate noteDate);
}