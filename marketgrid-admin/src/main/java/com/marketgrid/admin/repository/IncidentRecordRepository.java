package com.marketgrid.admin.repository;

import com.marketgrid.admin.entity.IncidentRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IncidentRecordRepository extends JpaRepository<IncidentRecord, Long> {
    List<IncidentRecord> findAllByOrderByDetectionTimeDesc();
    List<IncidentRecord> findByStatusOrderByDetectionTimeDesc(String status);
    Optional<IncidentRecord> findByIncidentId(String incidentId);
}
