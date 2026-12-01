package com.pomu.kiroku.record;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportRecordRepository extends JpaRepository<SupportRecord, UUID> {

    List<SupportRecord> findByResidentIdAndRecordDateOrderByRecordTimeAsc(UUID residentId, LocalDate recordDate);

    List<SupportRecord> findByRecordDateAndImportantTrueAndCancelledFalseOrderByRecordTimeAsc(LocalDate recordDate);

        List<SupportRecord> findByRecordDateOrderByRecordTimeAsc(LocalDate recordDate);
}