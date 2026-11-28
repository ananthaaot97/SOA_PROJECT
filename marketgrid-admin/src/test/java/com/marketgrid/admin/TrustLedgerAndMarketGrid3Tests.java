package com.marketgrid.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.admin.entity.TrustLedgerEvent;
import com.marketgrid.admin.repository.AdminInvitationRepository;
import com.marketgrid.admin.repository.AdminRepository;
import com.marketgrid.admin.repository.AuditLogRepository;
import com.marketgrid.admin.repository.ChaosExperimentRepository;
import com.marketgrid.admin.repository.IncidentRecordRepository;
import com.marketgrid.admin.repository.ResilienceActionRepository;
import com.marketgrid.admin.repository.ResilienceAutopilotStateRepository;
import com.marketgrid.admin.repository.TrustLedgerEventRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TrustLedgerAndMarketGrid3Tests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AdminRepository adminRepository;
    @Autowired private AdminInvitationRepository invitationRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private TrustLedgerEventRepository ledgerRepository;
    @Autowired private ChaosExperimentRepository chaosRepository;
    @Autowired private ResilienceActionRepository resilienceActionRepository;
    @Autowired private ResilienceAutopilotStateRepository autopilotStateRepository;
    @Autowired private IncidentRecordRepository incidentRepository;

    @Value("${jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void resetDb() {
        incidentRepository.deleteAll();
        chaosRepository.deleteAll();
        resilienceActionRepository.deleteAll();
        autopilotStateRepository.deleteAll();
        ledgerRepository.deleteAll();
        auditLogRepository.deleteAll();
        invitationRepository.deleteAll();
        adminRepository.deleteAll();
    }

    private String bootstrapOwnerAndGetToken() throws Exception {
        MvcResult res = mockMvc.perform(post("/admin/auth/bootstrap")
                        .header("X-Bootstrap-Secret", "test-bootstrap-secret-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Platform Owner",
                                "email", "owner@marketgrid.test",
                                "password", "OwnerPass123"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    private String buildNonAdminJwt(String email, String role) {
        return Jwts.builder()
                .setSubject(email)
                .claim("role", role)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 3600_000))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes()), SignatureAlgorithm.HS256)
                .compact();
    }

    @Test
    void endpointsRejectUnauthenticatedAndNonAdminTokens() throws Exception {
        mockMvc.perform(get("/admin/monitoring/topology")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/admin/resilience/autopilot")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/admin/chaos/experiments")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/admin/ledger/events")).andExpect(status().isUnauthorized());

        String buyerToken = buildNonAdminJwt("buyer@marketgrid.test", "USER");
        String vendorToken = buildNonAdminJwt("vendor@marketgrid.test", "VENDOR");

        mockMvc.perform(post("/admin/chaos/experiments")
                        .header("Authorization", "Bearer " + buyerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/admin/ledger/verify")
                        .header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void trustLedgerChainsHashesAndDetectsTampering() throws Exception {
        String adminToken = bootstrapOwnerAndGetToken();

        // Trigger a second ledger event by switching Autopilot mode
        mockMvc.perform(put("/admin/resilience/mode")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("operatingMode", "APPROVED_AUTO"))))
                .andExpect(status().isOk());

        // Chain verifies cleanly at 100%
        mockMvc.perform(post("/admin/ledger/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"))
                .andExpect(jsonPath("$.chainIntegrityPercent").value(100.0))
                .andExpect(jsonPath("$.blocksSequenced").value(2));

        // Simulate database tampering on block #1
        TrustLedgerEvent firstBlock = ledgerRepository.findAllByOrderBySequenceNumberAsc().get(0);
        firstBlock.setEventDetails("TAMPERED_PAYLOAD_BY_ATTACKER");
        ledgerRepository.save(firstBlock);

        mockMvc.perform(post("/admin/ledger/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TAMPER_DETECTED"))
                .andExpect(jsonPath("$.tamperedBlocks[0].sequenceNumber").value(1));
    }

    @Test
    void chaosLabValidatesAllowlistBoundsAndLifecycle() throws Exception {
        String adminToken = bootstrapOwnerAndGetToken();

        // Reject non-allowlisted target (e.g. marketgrid-admin)
        mockMvc.perform(post("/admin/chaos/experiments")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Disallowed Target",
                                "targetService", "marketgrid-admin",
                                "failureType", "LATENCY_INJECTION",
                                "latencyMs", 1000,
                                "failureIntensityPercent", 50,
                                "durationSeconds", 15
                        ))))
                .andExpect(status().isBadRequest());

        // Reject excessive duration > 120s
        mockMvc.perform(post("/admin/chaos/experiments")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Too Long",
                                "targetService", "marketgrid-product",
                                "failureType", "LATENCY_INJECTION",
                                "latencyMs", 1000,
                                "failureIntensityPercent", 50,
                                "durationSeconds", 999
                        ))))
                .andExpect(status().isBadRequest());

        // Launch valid experiment
        MvcResult launchRes = mockMvc.perform(post("/admin/chaos/experiments")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Product Service Latency Surge",
                                "targetService", "marketgrid-product",
                                "failureType", "LATENCY_INJECTION",
                                "latencyMs", 3200,
                                "failureIntensityPercent", 65,
                                "durationSeconds", 20
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RUNNING"))
                .andExpect(jsonPath("$.simulationMode").value(true))
                .andReturn();

        String experimentId = objectMapper.readTree(launchRes.getResponse().getContentAsString())
                .get("experimentId").asText();

        // Stop experiment cleanly
        mockMvc.perform(post("/admin/chaos/experiments/" + experimentId + "/stop")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ABORTED"))
                .andExpect(jsonPath("$.cleanupStatus").value("CLEANED"));

        assertThat(ledgerRepository.findAllByOrderBySequenceNumberAsc())
                .extracting(TrustLedgerEvent::getEventType)
                .contains("CHAOS_EXPERIMENT_STARTED", "CHAOS_EXPERIMENT_ABORTED");
    }

    @Test
    void resilienceAutopilotEnforcesObserveModeAndAuditsActions() throws Exception {
        String adminToken = bootstrapOwnerAndGetToken();

        // Fresh empty state dashboard load must succeed cleanly even before any recovery action ran
        mockMvc.perform(get("/admin/resilience/autopilot")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.operatingMode").value("RECOMMEND"))
                .andExpect(jsonPath("$.controls.fallbackCache.engaged").value(false));

        // Switch to OBSERVE mode
        mockMvc.perform(put("/admin/resilience/mode")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("operatingMode", "OBSERVE"))))
                .andExpect(status().isOk());

        // Execution must be blocked while in OBSERVE mode
        mockMvc.perform(post("/admin/resilience/actions/fallback-cache")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("engaged", true))))
                .andExpect(status().isBadRequest());

        // Switch to RECOMMEND mode -> recovery actions succeed and log audit + ledger
        mockMvc.perform(put("/admin/resilience/mode")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("operatingMode", "RECOMMEND"))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/admin/resilience/actions/fallback-cache")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("engaged", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.simulated").value(true))
                .andExpect(jsonPath("$.actionProtocol").value("FALLBACK_CACHE"));

        mockMvc.perform(post("/admin/resilience/actions/reset-circuit-breaker")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("breakerName", "productService"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actionProtocol").value("CIRCUIT_BREAKER_RESET"));

        mockMvc.perform(post("/admin/resilience/actions/traffic-shedding")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("enabled", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actionProtocol").value("TRAFFIC_SHEDDING"));

        mockMvc.perform(get("/admin/monitoring/topology")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clusterName").value("marketgrid-prod-mesh-01"))
                .andExpect(jsonPath("$.services").isArray())
                .andExpect(jsonPath("$.databases").isArray());
    }
}
