package com.pomu.kiroku.handover;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HandoverHighlightRepository extends JpaRepository<HandoverHighlight, UUID> {

    List<HandoverHighlight> findByTargetIdIn(Collection<UUID> targetIds);

    boolean existsByTargetIdAndText(UUID targetId, String text);
}