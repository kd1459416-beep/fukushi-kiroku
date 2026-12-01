package com.pomu.kiroku.staff;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffRepository extends JpaRepository<Staff, UUID> {

    Optional<Staff> findByLoginId(String loginId);

    boolean existsByLoginId(String loginId);

    List<Staff> findAllByOrderByLoginIdAsc();
}