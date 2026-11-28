package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.entity.ChaosExperiment;
import com.marketgrid.admin.entity.IncidentRecord;
import com.marketgrid.admin.entity.ResilienceAction;
import com.marketgrid.admin.entity.ResilienceAutopilotState;
import com.marketgrid.admin.repository.IncidentRecordRepository;
import com.marketgrid.admin.repository.ResilienceActionRepository;
import com.marketgrid.admin.repository.ResilienceAutopilotStateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class ResilienceAutopilotService {

    public static final Set<String> VALID_MODES = Set.of("OBSERVE", "RECOMMEND", "APPROVED_AUTO");
    private static final Set<String> SAFE_TARGETS = Set.of(
            "marketgrid-gateway",
            "marketgrid-user",
            "marketgrid-vendor",
            "marketgrid-product",
            "marketgrid-order"
    );

    private final ResilienceAutopilotStateRepository stateRepository;
    private final ResilienceActionRepository actionRepository;
    private final IncidentRecordRepository incidentRepository;
    private final MonitoringService monitoringService;
    private final ChaosLabService chaosLabService;
    private final AuditLogService auditLogService;
    private final TrustLedgerService trustLedgerService;

    public ResilienceAutopilotService(
            ResilienceAutopilotStateRepository stateRepository,
            ResilienceActionRepository actionRepository,
            IncidentRecordRepository incidentRepository,
            MonitoringService monitoringService,
            ChaosLabService chaosLabService,
            AuditLogService auditLogService,
            TrustLedgerService trustLedgerService
    ) {
        this.stateRepository = stateRepository;
        this.actionRepository = actionRepository;
        this.incidentRepository = incidentRepository;
        this.monitoringService = monitoringService;
        this.chaosLabService = chaosLabService;
        this.auditLogService = auditLogService;
        this.trustLedgerService = trustLedgerService;
    }

    @Transactional
    public ResilienceAutopilotState getOrCreateState() {
        return stateRepository.findByStateKey("DEFAULT").orElseGet(() -> {
            ResilienceAutopilotState state = new ResilienceAutopilotState();
            state.setStateKey("DEFAULT");
            state.setOperatingMode("RECOMMEND");
            state.setFallbackCacheEngaged(false);
            state.setTrafficSheddingEnabled(false);
            state.setCircuitBreakerState("CLOSED");
            state.setCircuitBreakerResetCount(0);
            state.setLastCircuitBreakerTransition(LocalDateTime.now());
            return stateRepository.save(state);
        });
    }

    @SuppressWarnings("unchecked")
    @Transactional
    public Map<String, Object> getDashboard(String authHeader) {
        ResilienceAutopilotState state = getOrCreateState();
        Map<String, Object> platformHealth = monitoringService.getPlatformHealth(authHeader);
        List<ChaosExperiment> activeChaos = chaosLabService.getActiveExperimentsSnapshot();

        List<Map<String, Object>> services = (List<Map<String, Object>>) platformHealth.getOrDefault("services", List.of());
        long totalServices = services.size();
        long upCount = ((Number) platformHealth.getOrDefault("upCount", 0L)).longValue();
        long downCount = ((Number) platformHealth.getOrDefault("downCount", 0L)).longValue();
        long degradedCount = services.stream().filter(s -> "DEGRADED".equals(s.get("status"))).count();

        // Sync live-probe incidents only when real services change status cleanly
        syncLiveProbeIncidents(services);

        List<IncidentRecord> allIncidents = incidentRepository.findAllByOrderByDetectionTimeDesc();
        List<IncidentRecord> activeIncidents = allIncidents.stream()
                .filter(i -> "ACTIVE".equalsIgnoreCase(i.getStatus()))
                .toList();

        // Derive health index from actual probed services + active chaos simulations
        double baseScore = totalServices > 0 ? (upCount * 100.0) / totalServices : 100.0;
        double degradedPenalty = degradedCount * 8.0;
        double chaosPenalty = activeChaos.stream()
                .mapToDouble(c -> Math.min(18.0, c.getFailureIntensityPercent() * 0.15))
                .sum();
        double healthIndex = Math.max(10.0, Math.min(100.0, Math.round((baseScore - degradedPenalty * 0.3 - chaosPenalty) * 10.0) / 10.0));

        // Update circuit breaker visual state when chaos targets product/order
        boolean cbStressed = activeChaos.stream().anyMatch(c ->
                ("CIRCUIT_BREAKER_STRESS".equals(c.getFailureType()) || "SERVICE_UNAVAILABLE_SIM".equals(c.getFailureType()))
                        && ("marketgrid-product".equals(c.getTargetService()) || "marketgrid-order".equals(c.getTargetService()))
        );
        String effectiveCbState = cbStressed ? "OPEN" : state.getCircuitBreakerState();
        double simulatedFailureRate = cbStressed ? 62.5 : (downCount > 0 ? 12.0 : 0.0);

        List<Map<String, Object>> recommendations = buildRuleBasedDiagnostics(activeIncidents, activeChaos, state);
        List<ResilienceAction> actionHistory = actionRepository.findAllByOrderByTimestampDesc();

        ResilienceAction lastFallbackAction = actionHistory.stream()
                .filter(a -> "FALLBACK_CACHE".equals(a.getActionProtocol()))
                .findFirst().orElse(null);

        Map<String, Object> circuitBreakerInfo = new LinkedHashMap<>();
        circuitBreakerInfo.put("name", "productService (marketgrid-order -> marketgrid-product)");
        circuitBreakerInfo.put("state", effectiveCbState);
        circuitBreakerInfo.put("failureRatePercent", simulatedFailureRate);
        circuitBreakerInfo.put("failureRateThresholdPercent", 50);
        circuitBreakerInfo.put("slidingWindowSize", 10);
        circuitBreakerInfo.put("waitDurationInOpenStateMs", 10000);
        circuitBreakerInfo.put("permittedCallsInHalfOpenState", 3);
        circuitBreakerInfo.put("resetCount", state.getCircuitBreakerResetCount());
        circuitBreakerInfo.put("lastTransitionAt", state.getLastCircuitBreakerTransition());
        circuitBreakerInfo.put("telemetryMode", "SIMULATED_WITH_REAL_CONFIG");
        circuitBreakerInfo.put("actuatorNote", "Reflects real Resilience4j config in marketgrid-order; runtime reset is simulated (actuator circuitbreakers endpoint not exposed).");

        Map<String, Object> fallbackCacheInfo = new LinkedHashMap<>();
        fallbackCacheInfo.put("engaged", state.isFallbackCacheEngaged());
        fallbackCacheInfo.put("simulated", true);
        fallbackCacheInfo.put("targetService", "marketgrid-product");
        fallbackCacheInfo.put("lastExecutionTime", lastFallbackAction != null ? lastFallbackAction.getTimestamp() : null);
        fallbackCacheInfo.put("lastResult", lastFallbackAction != null ? lastFallbackAction.getResult() : "Standby (simulated)");

        Map<String, Object> trafficSheddingInfo = new LinkedHashMap<>();
        trafficSheddingInfo.put("enabled", state.isTrafficSheddingEnabled());
        trafficSheddingInfo.put("simulated", true);
        trafficSheddingInfo.put("targetService", "marketgrid-gateway");
        trafficSheddingInfo.put("gatewayTrafficState", state.isTrafficSheddingEnabled() ? "SHEDDING_NON_CRITICAL_SIM" : "NORMAL_INGRESS");

        Map<String, Object> controlsMap = new LinkedHashMap<>();
        controlsMap.put("fallbackCache", fallbackCacheInfo);
        controlsMap.put("circuitBreaker", circuitBreakerInfo);
        controlsMap.put("trafficShedding", trafficSheddingInfo);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("diagnosticsEngine", "RULE-BASED DIAGNOSTICS");
        response.put("lastUpdated", Instant.now().toString());
        response.put("healthIndexPercent", healthIndex);
        response.put("systemStatus", downCount == 0 && activeIncidents.isEmpty() ? "RESILIENT" : (downCount > 0 ? "DEGRADED" : "MITIGATION_ADVISORY"));
        response.put("operatingMode", state.getOperatingMode());
        response.put("automationStatus", "APPROVED_AUTO".equals(state.getOperatingMode())
                ? "ACTIVE (SAFE GUARDRAILS)"
                : ("RECOMMEND".equals(state.getOperatingMode()) ? "ADVISORY (APPROVAL REQUIRED)" : "PASSIVE OBSERVE ONLY"));
        response.put("probedServicesSummary", Map.of(
                "total", totalServices,
                "up", upCount,
                "down", downCount,
                "degraded", degradedCount
        ));
        response.put("controls", controlsMap);
        response.put("activeIncidents", activeIncidents);
        response.put("recentIncidents", allIncidents.stream().limit(20).toList());
        response.put("ruleBasedMitigations", recommendations);
        response.put("actionHistory", actionHistory.stream().limit(30).toList());
        return response;
    }

    @Transactional
    public ResilienceAutopilotState updateOperatingMode(String mode, Admin admin, String ip) {
        long start = System.nanoTime();
        String normalized = mode != null ? mode.trim().toUpperCase() : "";
        if (!VALID_MODES.contains(normalized)) {
            throw new IllegalArgumentException("Invalid operating mode. Allowed: OBSERVE, RECOMMEND, APPROVED_AUTO.");
        }
        ResilienceAutopilotState state = getOrCreateState();
        String previous = state.getOperatingMode();
        state.setOperatingMode(normalized);
        state.setLastUpdatedBy(admin.getEmail());
        ResilienceAutopilotState saved = stateRepository.save(state);

        long durationMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
        saveResilienceAction(
                "MODE_CHANGE",
                "marketgrid-admin",
                normalized,
                admin.getEmail(),
                "Switched operating mode from " + previous + " to " + normalized,
                "Operating mode set to " + normalized,
                true,
                false,
                durationMs
        );
        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                "AUTOPILOT_MODE_CHANGED",
                "RESILIENCE_AUTOPILOT",
                normalized,
                "Changed Resilience Autopilot mode from " + previous + " to " + normalized,
                ip
        );
        trustLedgerService.appendEvent(
                "AUTOPILOT_MODE_CHANGED",
                "AUTO-MODE-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(),
                admin.getEmail(),
                "marketgrid-admin",
                "Autopilot operating mode changed: " + previous + " -> " + normalized
        );
        return saved;
    }

    @Transactional
    public ResilienceAction toggleFallbackCache(boolean engage, String targetService, Admin admin, String ip) {
        long start = System.nanoTime();
        ResilienceAutopilotState state = getOrCreateState();
        ensureExecutionAllowed(state);

        String target = resolveSafeTarget(targetService, "marketgrid-product");
        state.setFallbackCacheEngaged(engage);
        state.setLastUpdatedBy(admin.getEmail());
        stateRepository.save(state);

        String msg = engage
                ? "SIMULATED: Fallback catalog cache engaged for " + target
                : "SIMULATED: Fallback catalog cache disengaged for " + target;

        long durationMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
        ResilienceAction action = saveResilienceAction(
                "FALLBACK_CACHE",
                target,
                state.getOperatingMode(),
                admin.getEmail(),
                "engage=" + engage,
                msg,
                true,
                true,
                durationMs
        );

        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                "FALLBACK_CACHE_ENGAGED",
                "RESILIENCE_ACTION",
                action.getActionId(),
                msg,
                ip
        );
        trustLedgerService.appendEvent(
                "FALLBACK_CACHE_ENGAGED",
                action.getActionId(),
                admin.getEmail(),
                target,
                msg
        );
        return action;
    }

    @Transactional
    public ResilienceAction resetCircuitBreaker(String breakerName, Admin admin, String ip) {
        long start = System.nanoTime();
        ResilienceAutopilotState state = getOrCreateState();
        ensureExecutionAllowed(state);

        String name = (breakerName != null && !breakerName.isBlank()) ? breakerName.trim() : "productService";
        state.setCircuitBreakerState("CLOSED");
        state.setCircuitBreakerResetCount(state.getCircuitBreakerResetCount() + 1);
        state.setLastCircuitBreakerTransition(LocalDateTime.now());
        state.setLastUpdatedBy(admin.getEmail());
        stateRepository.save(state);

        String msg = "SIMULATED: Reset Resilience4j circuit breaker '" + name + "' to CLOSED state (audit count=" + state.getCircuitBreakerResetCount() + ")";
        long durationMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);

        ResilienceAction action = saveResilienceAction(
                "CIRCUIT_BREAKER_RESET",
                "marketgrid-order",
                state.getOperatingMode(),
                admin.getEmail(),
                "breaker=" + name,
                msg,
                true,
                true,
                durationMs
        );

        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                "CIRCUIT_BREAKER_RESET",
                "RESILIENCE_ACTION",
                action.getActionId(),
                msg,
                ip
        );
        trustLedgerService.appendEvent(
                "CIRCUIT_BREAKER_RESET",
                action.getActionId(),
                admin.getEmail(),
                "marketgrid-order",
                msg
        );
        return action;
    }

    @Transactional
    public ResilienceAction toggleTrafficShedding(boolean enable, Admin admin, String ip) {
        long start = System.nanoTime();
        ResilienceAutopilotState state = getOrCreateState();
        ensureExecutionAllowed(state);

        state.setTrafficSheddingEnabled(enable);
        state.setLastUpdatedBy(admin.getEmail());
        stateRepository.save(state);

        String msg = enable
                ? "SIMULATED: Non-critical gateway ingress shedding enabled (20% load shed cap, admin & checkout paths preserved)"
                : "SIMULATED: Gateway ingress traffic restored to normal";
        long durationMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);

        ResilienceAction action = saveResilienceAction(
                "TRAFFIC_SHEDDING",
                "marketgrid-gateway",
                state.getOperatingMode(),
                admin.getEmail(),
                "enable=" + enable,
                msg,
                true,
                true,
                durationMs
        );

        String ledgerType = enable ? "TRAFFIC_SHEDDING_ENABLED" : "TRAFFIC_SHEDDING_DISABLED";
        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                ledgerType,
                "RESILIENCE_ACTION",
                action.getActionId(),
                msg,
                ip
        );
        trustLedgerService.appendEvent(
                ledgerType,
                action.getActionId(),
                admin.getEmail(),
                "marketgrid-gateway",
                msg
        );
        return action;
    }

    @Transactional
    public ResilienceAction mitigateIncident(String incidentId, Admin admin, String ip) {
        long start = System.nanoTime();
        ResilienceAutopilotState state = getOrCreateState();
        ensureExecutionAllowed(state);

        IncidentRecord inc = incidentRepository.findByIncidentId(incidentId)
                .orElseThrow(() -> new IllegalArgumentException("Incident not found: " + incidentId));

        inc.setStatus("RESOLVED");
        inc.setResolutionTime(LocalDateTime.now());
        incidentRepository.save(inc);

        String msg = "Rule-based mitigation acknowledged & marked resolved for " + inc.getAffectedService() + " (" + incidentId + ")";
        long durationMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);

        ResilienceAction action = saveResilienceAction(
                "INCIDENT_MITIGATION",
                inc.getAffectedService(),
                state.getOperatingMode(),
                admin.getEmail(),
                "incidentId=" + incidentId,
                msg,
                true,
                "SIMULATED_CHAOS".equals(inc.getSource()),
                durationMs
        );

        auditLogService.saveAuditLogOnly(
                admin.getId(),
                admin.getEmail(),
                "INCIDENT_MITIGATED",
                "RESILIENCE_INCIDENT",
                incidentId,
                msg,
                ip
        );
        trustLedgerService.appendEvent(
                "INCIDENT_MITIGATED",
                incidentId,
                admin.getEmail(),
                inc.getAffectedService(),
                msg
        );
        return action;
    }

    private void syncLiveProbeIncidents(List<Map<String, Object>> services) {
        List<IncidentRecord> activeLive = incidentRepository.findByStatusOrderByDetectionTimeDesc("ACTIVE").stream()
                .filter(i -> "LIVE_PROBE".equals(i.getSource()))
                .toList();

        for (Map<String, Object> svc : services) {
            String serviceName = String.valueOf(svc.get("serviceName"));
            String status = String.valueOf(svc.get("status"));
            boolean isDownOrDegraded = "DOWN".equals(status) || "DEGRADED".equals(status);
            IncidentRecord existing = activeLive.stream()
                    .filter(i -> serviceName.equals(i.getAffectedService()))
                    .findFirst().orElse(null);

            if (isDownOrDegraded && existing == null) {
                IncidentRecord inc = new IncidentRecord();
                inc.setIncidentId("INC-LIVE-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
                inc.setSeverity("DOWN".equals(status) ? "CRITICAL" : "HIGH");
                inc.setAffectedService(serviceName);
                inc.setDescription("Live telemetry probe reported status " + status + " for " + serviceName);
                inc.setDetectionTime(LocalDateTime.now());
                inc.setRootCause(svc.get("error") != null ? svc.get("error").toString() : "Actuator health probe unreachable");
                inc.setRecommendedMitigation("Inspect Eureka registration, verify container/JVM process health, and engage fallback cache if customer-facing.");
                inc.setSlaStatus("DOWN".equals(status) ? "AT_RISK" : "WITHIN_SLA");
                inc.setStatus("ACTIVE");
                inc.setSource("LIVE_PROBE");
                incidentRepository.save(inc);
            } else if ("UP".equals(status) && existing != null) {
                existing.setStatus("RESOLVED");
                existing.setResolutionTime(LocalDateTime.now());
                incidentRepository.save(existing);
            }
        }
    }

    private List<Map<String, Object>> buildRuleBasedDiagnostics(
            List<IncidentRecord> activeIncidents,
            List<ChaosExperiment> activeChaos,
            ResilienceAutopilotState state
    ) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (IncidentRecord inc : activeIncidents) {
            Map<String, Object> rec = new LinkedHashMap<>();
            rec.put("incidentId", inc.getIncidentId());
            rec.put("detectedIssue", inc.getDescription());
            rec.put("affectedService", inc.getAffectedService());
            rec.put("rootCauseAnalysis", inc.getRootCause());
            rec.put("suggestedRecovery", inc.getRecommendedMitigation());
            rec.put("engine", "RULE-BASED DIAGNOSTICS");
            rec.put("status", state.isFallbackCacheEngaged() && "marketgrid-product".equals(inc.getAffectedService())
                    ? "MITIGATION_APPLIED"
                    : "PENDING_ACTION");
            items.add(rec);
        }
        return items;
    }

    private ResilienceAction saveResilienceAction(
            String protocol,
            String target,
            String mode,
            String executor,
            String requestDetails,
            String result,
            boolean success,
            boolean simulated,
            long durationMs
    ) {
        ResilienceAction action = new ResilienceAction();
        action.setActionId("ACT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        action.setActionProtocol(protocol);
        action.setTargetService(target);
        action.setExecutionMode(mode);
        action.setExecutor(executor);
        action.setRequestDetails(requestDetails);
        action.setResult(result);
        action.setSuccess(success);
        action.setSimulated(simulated);
        action.setDurationMs(durationMs);
        return actionRepository.save(action);
    }

    private static void ensureExecutionAllowed(ResilienceAutopilotState state) {
        if ("OBSERVE".equalsIgnoreCase(state.getOperatingMode())) {
            throw new IllegalStateException("Autopilot is in OBSERVE mode. Switch to RECOMMEND or APPROVED_AUTO before executing recovery controls.");
        }
    }

    private static String resolveSafeTarget(String candidate, String defaultTarget) {
        if (candidate == null || candidate.isBlank()) return defaultTarget;
        String trimmed = candidate.trim();
        if (!SAFE_TARGETS.contains(trimmed)) {
            throw new IllegalArgumentException("Target service '" + trimmed + "' is not authorized for Autopilot actions.");
        }
        return trimmed;
    }
}
