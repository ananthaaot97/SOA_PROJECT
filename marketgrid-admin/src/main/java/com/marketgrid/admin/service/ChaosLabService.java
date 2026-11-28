package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.entity.ChaosExperiment;
import com.marketgrid.admin.entity.IncidentRecord;
import com.marketgrid.admin.repository.ChaosExperimentRepository;
import com.marketgrid.admin.repository.IncidentRecordRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class ChaosLabService {

    public static final Set<String> ALLOWED_TARGETS = Set.of(
            "marketgrid-gateway",
            "marketgrid-user",
            "marketgrid-vendor",
            "marketgrid-product",
            "marketgrid-order",
            "marketgrid-eureka"
    );

    public static final Set<String> ALLOWED_FAILURE_TYPES = Set.of(
            "LATENCY_INJECTION",
            "SERVICE_UNAVAILABLE_SIM",
            "ERROR_RESPONSE_SIM",
            "CIRCUIT_BREAKER_STRESS"
    );

    public static final int MAX_LATENCY_MS = 10000;
    public static final int MIN_DURATION_SEC = 5;
    public static final int MAX_DURATION_SEC = 120;
    public static final int MAX_CONCURRENT_EXPERIMENTS = 2;

    private final ChaosExperimentRepository experimentRepository;
    private final IncidentRecordRepository incidentRepository;
    private final AuditLogService auditLogService;
    private final TrustLedgerService trustLedgerService;

    public ChaosLabService(
            ChaosExperimentRepository experimentRepository,
            IncidentRecordRepository incidentRepository,
            AuditLogService auditLogService,
            TrustLedgerService trustLedgerService
    ) {
        this.experimentRepository = experimentRepository;
        this.incidentRepository = incidentRepository;
        this.auditLogService = auditLogService;
        this.trustLedgerService = trustLedgerService;
    }

    @Scheduled(fixedDelay = 3000)
    @Transactional
    public void expireOverdueExperiments() {
        LocalDateTime now = LocalDateTime.now();
        List<ChaosExperiment> running = experimentRepository.findByStatus("RUNNING");
        for (ChaosExperiment exp : running) {
            if (!exp.getEndTime().isAfter(now)) {
                exp.setStatus("EXPIRED");
                exp.setStoppedAt(now);
                exp.setCleanupStatus("AUTO_EXPIRED");
                experimentRepository.save(exp);

                resolveSimulatedIncidentForExperiment(exp.getTargetService(), "Simulation auto-expired after safe TTL (" + exp.getDurationSeconds() + "s)");

                auditLogService.saveAuditLogOnly(
                        null,
                        "autopilot-safety-timer",
                        "CHAOS_EXPERIMENT_EXPIRED",
                        "CHAOS_EXPERIMENT",
                        exp.getExperimentId(),
                        "Auto-expired simulated chaos experiment '" + exp.getName() + "' on " + exp.getTargetService(),
                        "localhost"
                );
                trustLedgerService.appendEvent(
                        "CHAOS_EXPERIMENT_EXPIRED",
                        exp.getExperimentId(),
                        "autopilot-safety-timer",
                        exp.getTargetService(),
                        "Auto-expired simulated " + exp.getFailureType() + " experiment '" + exp.getName() + "' cleanly."
                );
            }
        }
    }

    @Transactional
    public Map<String, Object> getOverview() {
        expireOverdueExperiments();
        List<ChaosExperiment> all = experimentRepository.findAllByOrderByStartTimeDesc();
        LocalDateTime now = LocalDateTime.now();

        List<Map<String, Object>> active = all.stream()
                .filter(e -> "RUNNING".equals(e.getStatus()))
                .map(e -> toDto(e, now))
                .toList();

        List<Map<String, Object>> history = all.stream()
                .map(e -> toDto(e, now))
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("simulationMode", true);
        result.put("simulationNotice", "SIMULATION MODE: Experiments simulate failure telemetry, latency envelopes, and circuit-breaker stress safely inside the Admin Control Plane without disrupting customer traffic.");
        result.put("allowedTargets", ALLOWED_TARGETS.stream().sorted().toList());
        result.put("allowedFailureTypes", ALLOWED_FAILURE_TYPES.stream().sorted().toList());
        result.put("safetyLimits", Map.of(
                "maxLatencyMs", MAX_LATENCY_MS,
                "minDurationSeconds", MIN_DURATION_SEC,
                "maxDurationSeconds", MAX_DURATION_SEC,
                "maxIntensityPercent", 100,
                "maxConcurrentExperiments", MAX_CONCURRENT_EXPERIMENTS
        ));
        result.put("activeExperiments", active);
        result.put("history", history);
        return result;
    }

    @Transactional
    public Map<String, Object> launchExperiment(Map<String, Object> body, Admin admin, String ip) {
        expireOverdueExperiments();

        String name = body.get("name") != null ? body.get("name").toString().trim() : "";
        String target = body.get("targetService") != null ? body.get("targetService").toString().trim() : "";
        String failureType = body.get("failureType") != null ? body.get("failureType").toString().trim().toUpperCase() : "";
        String description = body.get("description") != null ? body.get("description").toString().trim() : "";
        int latencyMs = parseBoundedInt(body.get("latencyMs"), 0, 0, MAX_LATENCY_MS, "latencyMs");
        int intensity = parseBoundedInt(body.get("failureIntensityPercent"), 50, 1, 100, "failureIntensityPercent");
        int duration = parseBoundedInt(body.get("durationSeconds"), 20, MIN_DURATION_SEC, MAX_DURATION_SEC, "durationSeconds");

        if (name.length() < 3 || name.length() > 120) {
            throw new IllegalArgumentException("Experiment name must be between 3 and 120 characters.");
        }
        if (!ALLOWED_TARGETS.contains(target)) {
            throw new IllegalArgumentException("Target microservice '" + target + "' is not in the Chaos Lab safe allowlist.");
        }
        if (!ALLOWED_FAILURE_TYPES.contains(failureType)) {
            throw new IllegalArgumentException("Unsupported chaos failure type: " + failureType);
        }

        List<ChaosExperiment> active = experimentRepository.findByStatus("RUNNING");
        if (active.size() >= MAX_CONCURRENT_EXPERIMENTS) {
            throw new IllegalStateException("Blast-radius safety limit reached (" + MAX_CONCURRENT_EXPERIMENTS + " active experiments max). Stop an active experiment first.");
        }
        boolean targetAlreadyActive = active.stream().anyMatch(e -> e.getTargetService().equals(target));
        if (targetAlreadyActive) {
            throw new IllegalStateException("An active experiment is already targeting " + target + ".");
        }

        LocalDateTime now = LocalDateTime.now();
        String experimentId = "CHX-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        ChaosExperiment exp = new ChaosExperiment();
        exp.setExperimentId(experimentId);
        exp.setName(name);
        exp.setTargetService(target);
        exp.setFailureType(failureType);
        exp.setLatencyMs(latencyMs);
        exp.setFailureIntensityPercent(intensity);
        exp.setDurationSeconds(duration);
        exp.setDescription(description.isBlank() ? "Controlled simulated resilience test targeting " + target : description);
        exp.setStartTime(now);
        exp.setEndTime(now.plusSeconds(duration));
        exp.setStatus("RUNNING");
        exp.setInitiatingAdmin(admin.getEmail());
        exp.setCleanupStatus("PENDING");
        exp.setSimulationMode(true);

        ChaosExperiment saved = experimentRepository.save(exp);

        // Create correlated simulated incident for Diagnostics & Mitigation pipeline visibility
        IncidentRecord incident = new IncidentRecord();
        incident.setIncidentId("INC-" + experimentId);
        incident.setSeverity(intensity >= 75 || "SERVICE_UNAVAILABLE_SIM".equals(failureType) ? "HIGH" : "MEDIUM");
        incident.setAffectedService(target);
        incident.setDescription("[SIMULATED] Chaos experiment '" + name + "' injecting " + failureType + " (" + intensity + "% intensity, " + latencyMs + "ms latency).");
        incident.setDetectionTime(now);
        incident.setRootCause("Simulated Chaos Lab fault injection (" + experimentId + ")");
        incident.setRecommendedMitigation("Engage fallback cache, monitor Resilience4j circuit breaker, or abort experiment " + experimentId);
        incident.setSlaStatus(intensity >= 80 ? "AT_RISK" : "WITHIN_SLA");
        incident.setStatus("ACTIVE");
        incident.setSource("SIMULATED_CHAOS");
        incidentRepository.save(incident);

        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                "CHAOS_EXPERIMENT_STARTED",
                "CHAOS_EXPERIMENT",
                experimentId,
                "Launched simulated chaos '" + name + "' on " + target + " (" + failureType + ", " + duration + "s)",
                ip
        );
        trustLedgerService.appendEvent(
                "CHAOS_EXPERIMENT_STARTED",
                experimentId,
                admin.getEmail(),
                target,
                "Launched SIMULATION MODE experiment '" + name + "' [" + failureType + ", latency=" + latencyMs + "ms, intensity=" + intensity + "%, duration=" + duration + "s]"
        );

        return toDto(saved, now);
    }

    @Transactional
    public Map<String, Object> stopExperiment(String experimentId, Admin admin, String ip) {
        expireOverdueExperiments();

        ChaosExperiment exp = experimentRepository.findByExperimentId(experimentId)
                .orElseThrow(() -> new IllegalArgumentException("Chaos experiment not found: " + experimentId));

        if (!"RUNNING".equals(exp.getStatus())) {
            return toDto(exp, LocalDateTime.now());
        }

        LocalDateTime now = LocalDateTime.now();
        exp.setStatus("ABORTED");
        exp.setStoppedAt(now);
        exp.setCleanupStatus("CLEANED");
        ChaosExperiment saved = experimentRepository.save(exp);

        resolveSimulatedIncidentForExperiment(exp.getTargetService(), "Stopped by administrator " + admin.getEmail());

        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                "CHAOS_EXPERIMENT_ABORTED",
                "CHAOS_EXPERIMENT",
                experimentId,
                "Emergency-stopped simulated chaos experiment '" + exp.getName() + "' on " + exp.getTargetService(),
                ip
        );
        trustLedgerService.appendEvent(
                "CHAOS_EXPERIMENT_ABORTED",
                experimentId,
                admin.getEmail(),
                exp.getTargetService(),
                "Admin emergency stop triggered for simulated experiment '" + exp.getName() + "'."
        );

        return toDto(saved, now);
    }

    @Transactional
    public List<ChaosExperiment> getActiveExperimentsSnapshot() {
        expireOverdueExperiments();
        return experimentRepository.findByStatus("RUNNING");
    }

    private void resolveSimulatedIncidentForExperiment(String targetService, String reason) {
        List<IncidentRecord> active = incidentRepository.findByStatusOrderByDetectionTimeDesc("ACTIVE");
        for (IncidentRecord inc : active) {
            if ("SIMULATED_CHAOS".equals(inc.getSource()) && targetService.equals(inc.getAffectedService())) {
                inc.setStatus("RESOLVED");
                inc.setResolutionTime(LocalDateTime.now());
                inc.setRecommendedMitigation(inc.getRecommendedMitigation() + " — " + reason);
                incidentRepository.save(inc);
            }
        }
    }

    private static int parseBoundedInt(Object raw, int defaultVal, int min, int max, String fieldName) {
        if (raw == null || raw.toString().isBlank()) return defaultVal;
        int parsed;
        try {
            parsed = Integer.parseInt(raw.toString().trim());
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(fieldName + " must be a valid integer.");
        }
        if (parsed < min || parsed > max) {
            throw new IllegalArgumentException(fieldName + " must be between " + min + " and " + max + ".");
        }
        return parsed;
    }

    private static Map<String, Object> toDto(ChaosExperiment exp, LocalDateTime now) {
        long remaining = 0L;
        if ("RUNNING".equals(exp.getStatus()) && exp.getEndTime().isAfter(now)) {
            remaining = Math.max(0L, Duration.between(now, exp.getEndTime()).getSeconds());
        }
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", exp.getId());
        map.put("experimentId", exp.getExperimentId());
        map.put("name", exp.getName());
        map.put("targetService", exp.getTargetService());
        map.put("failureType", exp.getFailureType());
        map.put("latencyMs", exp.getLatencyMs());
        map.put("failureIntensityPercent", exp.getFailureIntensityPercent());
        map.put("durationSeconds", exp.getDurationSeconds());
        map.put("description", exp.getDescription());
        map.put("startTime", exp.getStartTime());
        map.put("endTime", exp.getEndTime());
        map.put("stoppedAt", exp.getStoppedAt());
        map.put("remainingSeconds", remaining);
        map.put("status", exp.getStatus());
        map.put("initiatingAdmin", exp.getInitiatingAdmin());
        map.put("cleanupStatus", exp.getCleanupStatus());
        map.put("simulationMode", exp.isSimulationMode());
        return map;
    }
}
