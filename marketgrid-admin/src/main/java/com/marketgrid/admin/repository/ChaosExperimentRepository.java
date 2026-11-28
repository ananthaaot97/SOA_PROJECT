package com.marketgrid.admin.repository;

import com.marketgrid.admin.entity.ChaosExperiment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ChaosExperimentRepository extends JpaRepository<ChaosExperiment, Long> {
    List<ChaosExperiment> findAllByOrderByStartTimeDesc();
    List<ChaosExperiment> findByStatus(String status);
    Optional<ChaosExperiment> findByExperimentId(String experimentId);
}
