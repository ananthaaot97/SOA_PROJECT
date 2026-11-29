package com.marketgrid.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.admin.repository.AdminInvitationRepository;
import com.marketgrid.admin.repository.AdminRepository;
import com.marketgrid.admin.repository.AuditLogRepository;
import com.marketgrid.admin.repository.PlatformConfigRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PlatformConfigAndAuditTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PlatformConfigRepository configRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private AdminInvitationRepository invitationRepository;
    @Autowired private AdminRepository adminRepository;

    private String adminToken;

    @BeforeEach
    void setup() throws Exception {
        auditLogRepository.deleteAll();
        configRepository.deleteAll();
        invitationRepository.deleteAll();
        adminRepository.deleteAll();

        MvcResult res = mockMvc.perform(post("/admin/auth/bootstrap")
                        .header("X-Bootstrap-Secret", "test-bootstrap-secret-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Config Owner",
                                "email", "config-owner@marketgrid.test",
                                "password", "OwnerPass123"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        adminToken = json.get("token").asText();
    }

    @Test
    void publicStatusIsOpenWhileConfigAndAuditRequireAdmin() throws Exception {
        mockMvc.perform(get("/admin/system/public-status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maintenanceMode").value(false));

        mockMvc.perform(get("/admin/system/config")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/admin/audit-logs")).andExpect(status().isUnauthorized());

        // Valid admin config update succeeds and appends audit entry
        mockMvc.perform(put("/admin/system/config")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "platformName", "MarketGrid Enterprise",
                                "supportEmail", "ops@marketgrid.test",
                                "maintenanceMode", true,
                                "maintenanceMessage", "Scheduled upgrade",
                                "announcementEnabled", true,
                                "announcementText", "Window at 02:00 UTC"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platformName").value("MarketGrid Enterprise"))
                .andExpect(jsonPath("$.maintenanceMode").value(true))
                .andExpect(jsonPath("$.updatedBy").value("config-owner@marketgrid.test"));

        mockMvc.perform(get("/admin/system/public-status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platformName").value("MarketGrid Enterprise"))
                .andExpect(jsonPath("$.maintenanceMode").value(true))
                .andExpect(jsonPath("$.announcementText").value("Window at 02:00 UTC"));

        mockMvc.perform(get("/admin/audit-logs").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].action", hasItem("SYSTEM_CONFIG_UPDATED")));

        // Invalid platformName and invalid supportEmail rejected
        mockMvc.perform(put("/admin/system/config")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("platformName", "A"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/admin/system/config")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("supportEmail", "invalid-email"))))
                .andExpect(status().isBadRequest());
    }
}
