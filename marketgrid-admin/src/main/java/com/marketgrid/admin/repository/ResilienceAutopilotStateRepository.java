package com.marketgrid.admin.repository;

import com.marketgrid.admin.entity.ResilienceAutopilotState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ResilienceAutopilotStateRepository extends JpaRepository<ResilienceAutopilotState, Long> {
    Optional<ResilienceAutopilotState> findByStateKey(String stateKey);
}
