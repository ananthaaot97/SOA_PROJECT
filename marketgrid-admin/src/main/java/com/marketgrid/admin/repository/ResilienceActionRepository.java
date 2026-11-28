package com.marketgrid.admin.repository;

import com.marketgrid.admin.entity.ResilienceAction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResilienceActionRepository extends JpaRepository<ResilienceAction, Long> {
    List<ResilienceAction> findAllByOrderByTimestampDesc();
}
