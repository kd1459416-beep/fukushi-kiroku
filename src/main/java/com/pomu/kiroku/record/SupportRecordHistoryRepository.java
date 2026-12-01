package com.pomu.kiroku.record;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportRecordHistoryRepository extends JpaRepository<SupportRecordHistory, UUID> {

    List<SupportRecordHistory> findByRecordIdOrderByVersionNumberAsc(UUID recordId);
}