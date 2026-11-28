package com.marketgrid.admin.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "resilience_autopilot_state")
public class ResilienceAutopilotState {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String stateKey = "DEFAULT";

    @Column(nullable = false)
    private String operatingMode = "RECOMMEND";

    @Column(nullable = false)
    private boolean fallbackCacheEngaged = false;

    @Column(nullable = false)
    private boolean trafficSheddingEnabled = false;

    @Column(nullable = false)
    private String circuitBreakerState = "CLOSED";

    @Column(nullable = false)
    private int circuitBreakerResetCount = 0;

    private LocalDateTime lastCircuitBreakerTransition;

    private String lastUpdatedBy;

    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void onSave() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getStateKey() { return stateKey; }
    public void setStateKey(String stateKey) { this.stateKey = stateKey; }

    public String getOperatingMode() { return operatingMode; }
    public void setOperatingMode(String operatingMode) { this.operatingMode = operatingMode; }

    public boolean isFallbackCacheEngaged() { return fallbackCacheEngaged; }
    public void setFallbackCacheEngaged(boolean fallbackCacheEngaged) { this.fallbackCacheEngaged = fallbackCacheEngaged; }

    public boolean isTrafficSheddingEnabled() { return trafficSheddingEnabled; }
    public void setTrafficSheddingEnabled(boolean trafficSheddingEnabled) { this.trafficSheddingEnabled = trafficSheddingEnabled; }

    public String getCircuitBreakerState() { return circuitBreakerState; }
    public void setCircuitBreakerState(String circuitBreakerState) { this.circuitBreakerState = circuitBreakerState; }

    public int getCircuitBreakerResetCount() { return circuitBreakerResetCount; }
    public void setCircuitBreakerResetCount(int circuitBreakerResetCount) { this.circuitBreakerResetCount = circuitBreakerResetCount; }

    public LocalDateTime getLastCircuitBreakerTransition() { return lastCircuitBreakerTransition; }
    public void setLastCircuitBreakerTransition(LocalDateTime lastCircuitBreakerTransition) { this.lastCircuitBreakerTransition = lastCircuitBreakerTransition; }

    public String getLastUpdatedBy() { return lastUpdatedBy; }
    public void setLastUpdatedBy(String lastUpdatedBy) { this.lastUpdatedBy = lastUpdatedBy; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
