package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.ChaosExperiment;
import com.marketgrid.admin.entity.ResilienceAutopilotState;
import com.marketgrid.admin.repository.ChaosExperimentRepository;
import com.marketgrid.admin.repository.ResilienceAutopilotStateRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class MonitoringService {

    private static final List<String> TRACKED_SERVICES = List.of(
            "marketgrid-gateway",
            "marketgrid-user",
            "marketgrid-vendor",
            "marketgrid-product",
            "marketgrid-order",
            "marketgrid-admin"
    );

    private static final int MAX_CHECK_HISTORY = 8;

    private final DiscoveryClient discoveryClient;
    private final RestClient loadBalancedClient;
    private final RestClient plainClient;
    private final DataSource dataSource;
    private final ChaosExperimentRepository chaosRepository;
    private final ResilienceAutopilotStateRepository autopilotStateRepository;
    private final Map<String, Deque<Map<String, Object>>> probeHistory = new ConcurrentHashMap<>();

    @Value("${eureka.client.service-url.defaultZone:http://localhost:8761/eureka/}")
    private String eurekaDefaultZone;

    public MonitoringService(
            DiscoveryClient discoveryClient,
            @Qualifier("loadBalancedRestClientBuilder") RestClient.Builder lbBuilder,
            RestClient.Builder plainBuilder,
            DataSource dataSource,
            ChaosExperimentRepository chaosRepository,
            ResilienceAutopilotStateRepository autopilotStateRepository
    ) {
        this.discoveryClient = discoveryClient;
        this.loadBalancedClient = lbBuilder.build();
        this.plainClient = plainBuilder.build();
        this.dataSource = dataSource;
        this.chaosRepository = chaosRepository;
        this.autopilotStateRepository = autopilotStateRepository;
    }

    public Map<String, Object> getPlatformHealth(String authHeader) {
        String checkedAt = Instant.now().toString();
        List<Map<String, Object>> services = new ArrayList<>();

        services.add(checkEurekaRegistry(checkedAt));

        for (String serviceId : TRACKED_SERVICES) {
            services.add(checkMicroservice(serviceId, authHeader, checkedAt));
        }

        Map<String, Object> adminDb = checkAdminDatabase(checkedAt);

        long upCount = services.stream().filter(s -> "UP".equals(s.get("status"))).count();
        long downCount = services.stream().filter(s -> "DOWN".equals(s.get("status"))).count();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("checkedAt", checkedAt);
        response.put("totalServices", services.size());
        response.put("upCount", upCount);
        response.put("downCount", downCount);
        response.put("adminDatabase", adminDb);
        response.put("services", services);
        return response;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getDigitalTwinTopology(String authHeader) {
        Map<String, Object> health = getPlatformHealth(authHeader);
        String checkedAt = String.valueOf(health.get("checkedAt"));
        List<Map<String, Object>> rawServices = (List<Map<String, Object>>) health.get("services");

        List<ChaosExperiment> runningChaos = chaosRepository.findByStatus("RUNNING");
        ResilienceAutopilotState autopilotState = autopilotStateRepository.findByStateKey("DEFAULT").orElse(null);

        Map<String, ChaosExperiment> chaosByTarget = new LinkedHashMap<>();
        for (ChaosExperiment exp : runningChaos) {
            chaosByTarget.put(exp.getTargetService(), exp);
        }

        List<Map<String, Object>> nodes = new ArrayList<>();
        Map<String, String> statusByService = new LinkedHashMap<>();

        for (Map<String, Object> svc : rawServices) {
            String serviceId = String.valueOf(svc.get("serviceName"));
            String status = String.valueOf(svc.get("status"));
            statusByService.put(serviceId, status);

            Map<String, Object> node = new LinkedHashMap<>(svc);
            node.put("port", resolveDefaultPort(serviceId));
            node.put("nodeType", resolveNodeType(serviceId));
            node.put("connectionState", "UP".equals(status) ? "CONNECTED" : ("DEGRADED".equals(status) ? "DEGRADED" : "DISCONNECTED"));
            node.put("recentChecks", new ArrayList<>(probeHistory.getOrDefault(serviceId, new ArrayDeque<>())));

            if ("marketgrid-order".equals(serviceId)) {
                boolean stressed = chaosByTarget.containsKey("marketgrid-product") || chaosByTarget.containsKey("marketgrid-order");
                String cbState = stressed ? "OPEN" : (autopilotState != null ? autopilotState.getCircuitBreakerState() : "CLOSED");
                node.put("circuitBreakerState", cbState);
                node.put("circuitBreakerName", "productService");
            }

            ChaosExperiment chaos = chaosByTarget.get(serviceId);
            if (chaos != null) {
                node.put("chaosOverlay", Map.of(
                        "experimentId", chaos.getExperimentId(),
                        "name", chaos.getName(),
                        "failureType", chaos.getFailureType(),
                        "latencyMs", chaos.getLatencyMs(),
                        "intensityPercent", chaos.getFailureIntensityPercent(),
                        "simulationMode", true
                ));
            }
            nodes.add(node);
        }

        List<Map<String, Object>> databases = buildDatabaseNodes(
                (Map<String, Object>) health.get("adminDatabase"),
                statusByService,
                checkedAt
        );

        List<Map<String, Object>> edges = buildMeshEdges(statusByService, chaosByTarget);

        long upCount = ((Number) health.get("upCount")).longValue();
        long totalServices = ((Number) health.get("totalServices")).longValue();
        double clusterHealth = totalServices > 0 ? Math.round((upCount * 1000.0) / totalServices) / 10.0 : 0.0;

        Runtime rt = Runtime.getRuntime();
        long usedBytes = rt.totalMemory() - rt.freeMemory();
        long totalBytes = rt.totalMemory();
        long maxBytes = rt.maxMemory();
        double usedMb = Math.round((usedBytes / (1024.0 * 1024.0)) * 10.0) / 10.0;
        double maxMb = Math.round((maxBytes / (1024.0 * 1024.0)) * 10.0) / 10.0;
        double jvmUsagePercent = maxBytes > 0 ? Math.round((usedBytes * 1000.0 / maxBytes)) / 10.0 : 0.0;

        boolean cbStressed = chaosByTarget.containsKey("marketgrid-product") || chaosByTarget.containsKey("marketgrid-order");
        String cbStatus = cbStressed ? "OPEN (SIM)" : (autopilotState != null ? autopilotState.getCircuitBreakerState() : "CLOSED");

        Map<String, Object> topology = new LinkedHashMap<>();
        topology.put("clusterName", "marketgrid-prod-mesh-01");
        topology.put("checkedAt", checkedAt);
        topology.put("clusterHealthPercent", clusterHealth);
        topology.put("activeNodes", upCount);
        topology.put("totalNodes", totalServices);
        topology.put("gatewayStatus", statusByService.getOrDefault("marketgrid-gateway", "DOWN"));
        topology.put("activeGatewayRoutes", 5);
        topology.put("circuitBreakerStatus", cbStatus);
        topology.put("circuitBreakerConfig", Map.of(
                "instance", "productService",
                "slidingWindowSize", 10,
                "failureRateThreshold", 50,
                "waitDurationInOpenStateMs", 10000
        ));
        topology.put("jvmMemory", Map.of(
                "sourceService", "marketgrid-admin",
                "usedMb", usedMb,
                "allocatedMb", Math.round((totalBytes / (1024.0 * 1024.0)) * 10.0) / 10.0,
                "maxMb", maxMb,
                "usagePercent", jvmUsagePercent,
                "telemetrySource", "LIVE_ADMIN_JVM",
                "note", "Live JVM heap metrics from marketgrid-admin; remote microservices expose /actuator/health only."
        ));
        topology.put("trafficSheddingEnabled", autopilotState != null && autopilotState.isTrafficSheddingEnabled());
        topology.put("fallbackCacheEngaged", autopilotState != null && autopilotState.isFallbackCacheEngaged());
        topology.put("services", nodes);
        topology.put("databases", databases);
        topology.put("edges", edges);
        return topology;
    }

    private Map<String, Object> checkEurekaRegistry(String checkedAt) {
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("serviceName", "marketgrid-eureka");
        entry.put("displayName", "Eureka Discovery Server");
        entry.put("instanceId", "localhost:marketgrid-eureka:8761");
        entry.put("lastChecked", checkedAt);
        long start = System.nanoTime();
        try {
            String base = eurekaDefaultZone.endsWith("/") ? eurekaDefaultZone : eurekaDefaultZone + "/";
            plainClient.get()
                    .uri(base + "apps")
                    .retrieve()
                    .toBodilessEntity();
            long latencyMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
            List<String> registered = discoveryClient.getServices();
            entry.put("status", "UP");
            entry.put("instances", 1);
            entry.put("latencyMs", latencyMs);
            entry.put("telemetrySource", "LIVE");
            entry.put("details", registered.size() + " service group(s) registered");
            recordCheck("marketgrid-eureka", checkedAt, "UP", latencyMs);
        } catch (Exception e) {
            long latencyMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
            entry.put("status", "DOWN");
            entry.put("instances", 0);
            entry.put("latencyMs", latencyMs);
            entry.put("telemetrySource", "LIVE");
            entry.put("error", "Eureka server unreachable");
            recordCheck("marketgrid-eureka", checkedAt, "DOWN", latencyMs);
        }
        return entry;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> checkMicroservice(String serviceId, String authHeader, String checkedAt) {
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("serviceName", serviceId);
        entry.put("displayName", formatServiceName(serviceId));
        entry.put("lastChecked", checkedAt);

        List<ServiceInstance> instances = collectionsSafe(discoveryClient.getInstances(serviceId));
        entry.put("instances", instances.size());
        entry.put("instanceId", instances.isEmpty()
                ? serviceId + ":" + resolveDefaultPort(serviceId)
                : instances.get(0).getInstanceId() != null
                        ? instances.get(0).getInstanceId()
                        : (instances.get(0).getHost() + ":" + instances.get(0).getPort()));

        if ("marketgrid-admin".equals(serviceId)) {
            entry.put("status", "UP");
            entry.put("latencyMs", 1L);
            entry.put("telemetrySource", "LIVE");
            entry.put("details", "Serving active control-plane requests");
            recordCheck(serviceId, checkedAt, "UP", 1L);
            return entry;
        }

        if (instances.isEmpty()) {
            entry.put("status", "DOWN");
            entry.put("latencyMs", null);
            entry.put("telemetrySource", "LIVE");
            entry.put("error", "No active instances found in Eureka registry");
            recordCheck(serviceId, checkedAt, "DOWN", null);
            return entry;
        }

        long start = System.nanoTime();
        try {
            var requestSpec = loadBalancedClient.get()
                    .uri("http://" + serviceId + "/actuator/health");
            if (authHeader != null && !authHeader.isBlank()) {
                requestSpec = requestSpec.header(HttpHeaders.AUTHORIZATION, authHeader);
            }
            Map<String, Object> health = requestSpec.retrieve().body(Map.class);
            long latencyMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
            String actuatorStatus = health != null && health.get("status") != null
                    ? health.get("status").toString().toUpperCase()
                    : "UNKNOWN";
            String normalized = normalizeHealthStatus(actuatorStatus);

            entry.put("status", normalized);
            entry.put("latencyMs", latencyMs);
            entry.put("telemetrySource", "LIVE");
            entry.put("details", "Actuator health: " + actuatorStatus);
            recordCheck(serviceId, checkedAt, normalized, latencyMs);
        } catch (Exception e) {
            long latencyMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
            entry.put("status", "DEGRADED");
            entry.put("latencyMs", latencyMs);
            entry.put("telemetrySource", "LIVE");
            entry.put("error", "Registered in Eureka, health probe failed");
            recordCheck(serviceId, checkedAt, "DEGRADED", latencyMs);
        }
        return entry;
    }

    private Map<String, Object> checkAdminDatabase(String checkedAt) {
        Map<String, Object> db = new LinkedHashMap<>();
        db.put("name", "marketgrid_admin (PostgreSQL)");
        db.put("lastChecked", checkedAt);
        long start = System.nanoTime();
        try (Connection conn = dataSource.getConnection()) {
            boolean valid = conn.isValid(2);
            long latencyMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
            db.put("status", valid ? "UP" : "DOWN");
            db.put("latencyMs", latencyMs);
        } catch (Exception e) {
            long latencyMs = Math.max(1L, (System.nanoTime() - start) / 1_000_000L);
            db.put("status", "DOWN");
            db.put("latencyMs", latencyMs);
            db.put("error", "Database connectivity check failed");
        }
        return db;
    }

    private List<Map<String, Object>> buildDatabaseNodes(
            Map<String, Object> adminDb,
            Map<String, String> statusByService,
            String checkedAt
    ) {
        List<Map<String, Object>> dbs = new ArrayList<>();
        dbs.add(dbNode("db-user", "marketgrid_user", "marketgrid-user", statusByService.get("marketgrid-user"), "INFERRED_FROM_OWNING_SERVICE", null, checkedAt));
        dbs.add(dbNode("db-vendor", "marketgrid_vendor", "marketgrid-vendor", statusByService.get("marketgrid-vendor"), "INFERRED_FROM_OWNING_SERVICE", null, checkedAt));
        dbs.add(dbNode("db-product", "marketgrid_product", "marketgrid-product", statusByService.get("marketgrid-product"), "INFERRED_FROM_OWNING_SERVICE", null, checkedAt));
        dbs.add(dbNode("db-order", "marketgrid_order", "marketgrid-order", statusByService.get("marketgrid-order"), "INFERRED_FROM_OWNING_SERVICE", null, checkedAt));

        Object adminLatency = adminDb != null ? adminDb.get("latencyMs") : null;
        String adminStatus = adminDb != null ? String.valueOf(adminDb.get("status")) : "UNKNOWN";
        dbs.add(dbNode("db-admin", "marketgrid_admin", "marketgrid-admin", adminStatus, "DIRECT_JDBC", adminLatency, checkedAt));
        return dbs;
    }

    private static Map<String, Object> dbNode(
            String id,
            String dbName,
            String ownerService,
            String status,
            String probeType,
            Object latencyMs,
            String checkedAt
    ) {
        Map<String, Object> db = new LinkedHashMap<>();
        db.put("id", id);
        db.put("dbName", dbName);
        db.put("engine", "PostgreSQL 17");
        db.put("port", 5432);
        db.put("ownerService", ownerService);
        db.put("status", status != null ? status : "UNKNOWN");
        db.put("probeType", probeType);
        db.put("latencyMs", latencyMs);
        db.put("lastChecked", checkedAt);
        return db;
    }

    private static List<Map<String, Object>> buildMeshEdges(
            Map<String, String> statusByService,
            Map<String, ChaosExperiment> chaosByTarget
    ) {
        List<Map<String, Object>> edges = new ArrayList<>();
        edges.add(edge("marketgrid-gateway", "marketgrid-eureka", "Discovery", statusByService, chaosByTarget));
        edges.add(edge("marketgrid-gateway", "marketgrid-user", "/users/**", statusByService, chaosByTarget));
        edges.add(edge("marketgrid-gateway", "marketgrid-vendor", "/vendors/**", statusByService, chaosByTarget));
        edges.add(edge("marketgrid-gateway", "marketgrid-product", "/products/**", statusByService, chaosByTarget));
        edges.add(edge("marketgrid-gateway", "marketgrid-order", "/orders/**", statusByService, chaosByTarget));
        edges.add(edge("marketgrid-gateway", "marketgrid-admin", "/admin/**", statusByService, chaosByTarget));
        edges.add(edge("marketgrid-order", "marketgrid-product", "Resilience4j CircuitBreaker", statusByService, chaosByTarget));
        return edges;
    }

    private static Map<String, Object> edge(
            String source,
            String target,
            String label,
            Map<String, String> statusByService,
            Map<String, ChaosExperiment> chaosByTarget
    ) {
        String sStatus = statusByService.getOrDefault(source, "UNKNOWN");
        String tStatus = statusByService.getOrDefault(target, "UNKNOWN");
        boolean chaos = chaosByTarget.containsKey(source) || chaosByTarget.containsKey(target);
        String state = chaos
                ? "SIMULATED_STRESS"
                : ("UP".equals(sStatus) && "UP".equals(tStatus) ? "HEALTHY" : "DEGRADED");

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("from", source);
        map.put("to", target);
        map.put("label", label);
        map.put("state", state);
        return map;
    }

    private void recordCheck(String serviceId, String timestamp, String status, Long latencyMs) {
        Deque<Map<String, Object>> deque = probeHistory.computeIfAbsent(serviceId, k -> new ArrayDeque<>());
        synchronized (deque) {
            deque.addFirst(Map.of(
                    "timestamp", timestamp,
                    "status", status,
                    "latencyMs", latencyMs != null ? latencyMs : -1
            ));
            while (deque.size() > MAX_CHECK_HISTORY) {
                deque.removeLast();
            }
        }
    }

    private static int resolveDefaultPort(String serviceId) {
        return switch (serviceId) {
            case "marketgrid-eureka" -> 8761;
            case "marketgrid-gateway" -> 8080;
            case "marketgrid-user" -> 8081;
            case "marketgrid-vendor" -> 8082;
            case "marketgrid-product" -> 8083;
            case "marketgrid-order" -> 8084;
            case "marketgrid-admin" -> 8085;
            default -> 0;
        };
    }

    private static String resolveNodeType(String serviceId) {
        return switch (serviceId) {
            case "marketgrid-gateway" -> "API_GATEWAY";
            case "marketgrid-eureka" -> "SERVICE_DISCOVERY";
            case "marketgrid-admin" -> "CONTROL_PLANE";
            default -> "MICROSERVICE";
        };
    }

    private static List<ServiceInstance> collectionsSafe(List<ServiceInstance> list) {
        return list == null ? List.of() : list;
    }

    private static String normalizeHealthStatus(String raw) {
        return switch (raw) {
            case "UP" -> "UP";
            case "DOWN", "OUT_OF_SERVICE" -> "DOWN";
            case "UNKNOWN" -> "UNKNOWN";
            default -> "DEGRADED";
        };
    }

    private static String formatServiceName(String id) {
        return switch (id) {
            case "marketgrid-gateway" -> "API Gateway Edge";
            case "marketgrid-user" -> "Identity & Auth Service";
            case "marketgrid-vendor" -> "Merchant / Vendor Service";
            case "marketgrid-product" -> "Catalog & Inventory Service";
            case "marketgrid-order" -> "Transaction & Order Service";
            case "marketgrid-admin" -> "Admin Control Plane";
            default -> id;
        };
    }
}
