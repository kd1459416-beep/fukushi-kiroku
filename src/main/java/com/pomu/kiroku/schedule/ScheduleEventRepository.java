package com.pomu.kiroku.schedule;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ScheduleEventRepository extends JpaRepository<ScheduleEvent, UUID> {

  @Query("""
      select e from ScheduleEvent e
      where e.cancelled = false
        and e.startDate <= :rangeEnd
        and coalesce(e.endDate, e.startDate) >= :rangeStart
      """)
  List<ScheduleEvent> findOverlapping(@Param("rangeStart") LocalDate rangeStart,
      @Param("rangeEnd") LocalDate rangeEnd);

  List<ScheduleEvent> findBySourceRecordIdAndCancelledFalse(UUID sourceRecordId);
}