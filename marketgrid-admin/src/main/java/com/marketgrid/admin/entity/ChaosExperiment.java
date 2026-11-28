package com.marketgrid.admin.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "chaos_experiments")
public class ChaosExperiment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String experimentId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String targetService;

    @Column(nullable = false)
    private String failureType;

    @Column(nullable = false)
    private int latencyMs;

    @Column(nullable = false)
    private int failureIntensityPercent;

    @Column(nullable = false)
    private int durationSeconds;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private LocalDateTime startTime;

    @Column(nullable = false)
    private LocalDateTime endTime;

    private LocalDateTime stoppedAt;

    @Column(nullable = false)
    private String status;

    @Column(nullable = false)
    private String initiatingAdmin;

    @Column(nullable = false)
    private String cleanupStatus = "PENDING";

    @Column(nullable = false)
    private boolean simulationMode = true;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getExperimentId() { return experimentId; }
    public void setExperimentId(String experimentId) { this.experimentId = experimentId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getTargetService() { return targetService; }
    public void setTargetService(String targetService) { this.targetService = targetService; }

    public String getFailureType() { return failureType; }
    public void setFailureType(String failureType) { this.failureType = failureType; }

    public int getLatencyMs() { return latencyMs; }
    public void setLatencyMs(int latencyMs) { this.latencyMs = latencyMs; }

    public int getFailureIntensityPercent() { return failureIntensityPercent; }
    public void setFailureIntensityPercent(int failureIntensityPercent) { this.failureIntensityPercent = failureIntensityPercent; }

    public int getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(int durationSeconds) { this.durationSeconds = durationSeconds; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public LocalDateTime getStartTime() { return startTime; }
    public void setStartTime(LocalDateTime startTime) { this.startTime = startTime; }

    public LocalDateTime getEndTime() { return endTime; }
    public void setEndTime(LocalDateTime endTime) { this.endTime = endTime; }

    public LocalDateTime getStoppedAt() { return stoppedAt; }
    public void setStoppedAt(LocalDateTime stoppedAt) { this.stoppedAt = stoppedAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getInitiatingAdmin() { return initiatingAdmin; }
    public void setInitiatingAdmin(String initiatingAdmin) { this.initiatingAdmin = initiatingAdmin; }

    public String getCleanupStatus() { return cleanupStatus; }
    public void setCleanupStatus(String cleanupStatus) { this.cleanupStatus = cleanupStatus; }

    public boolean isSimulationMode() { return simulationMode; }
    public void setSimulationMode(boolean simulationMode) { this.simulationMode = simulationMode; }
}
