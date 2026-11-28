package com.marketgrid.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.repository.AdminInvitationRepository;
import com.marketgrid.admin.repository.AdminRepository;
import com.marketgrid.admin.repository.AuditLogRepository;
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
class AdminSecurityAndAuthTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AdminRepository adminRepository;
    @Autowired private AdminInvitationRepository invitationRepository;
    @Autowired private AuditLogRepository auditLogRepository;

    @Value("${jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void resetDb() {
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
    void bootstrapRequiresSecretAndDisablesAfterFirstAdmin() throws Exception {
        // Wrong secret rejected
        mockMvc.perform(post("/admin/auth/bootstrap")
                        .header("X-Bootstrap-Secret", "wrong-secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Attacker",
                                "email", "bad@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isForbidden());

        // Valid secret succeeds once
        bootstrapOwnerAndGetToken();

        // Second bootstrap attempt fails even with right secret
        mockMvc.perform(post("/admin/auth/bootstrap")
                        .header("X-Bootstrap-Secret", "test-bootstrap-secret-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Second Owner",
                                "email", "second@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isForbidden());
    }

    @Test
    void invitationLifecycleAndDuplicateEmailProtection() throws Exception {
        String ownerToken = bootstrapOwnerAndGetToken();

        // Signup without invitation fails
        mockMvc.perform(post("/admin/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "No Invite",
                                "email", "noinvite@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isBadRequest());

        // Signup with bogus invitation fails
        mockMvc.perform(post("/admin/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "invitationToken", "mgadm_invalid",
                                "name", "Bad Invite",
                                "email", "badinvite@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isForbidden());

        // Owner creates valid invitation
        MvcResult inviteRes = mockMvc.perform(post("/admin/auth/invitations")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "ops@marketgrid.test",
                                "expiresInHours", 12
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String rawInviteToken = objectMapper.readTree(inviteRes.getResponse().getContentAsString())
                .get("invitationToken").asText();

        // Invitation token is NOT stored in plaintext
        assertThat(invitationRepository.findAll().get(0).getInvitationTokenHash())
                .isNotEqualTo(rawInviteToken);

        // Wrong email for targeted invitation fails
        mockMvc.perform(post("/admin/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "invitationToken", rawInviteToken,
                                "name", "Ops Admin",
                                "email", "other@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isForbidden());

        // Valid invitation signup succeeds
        mockMvc.perform(post("/admin/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "invitationToken", rawInviteToken,
                                "name", "Ops Admin",
                                "email", "ops@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.admin.email").value("ops@marketgrid.test"));

        // Reusing one-time invitation fails
        mockMvc.perform(post("/admin/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "invitationToken", rawInviteToken,
                                "name", "Ops Reuse",
                                "email", "ops@marketgrid.test",
                                "password", "StrongPass1"
                        ))))
                .andExpect(status().isForbidden());

        // Audit logs recorded
        assertThat(auditLogRepository.findAll()).isNotEmpty();
    }

    @Test
    void nonAdminAndInactiveAdminAreBlocked() throws Exception {
        String ownerToken = bootstrapOwnerAndGetToken();

        // Unauthenticated blocked
        mockMvc.perform(get("/admin/audit-logs")).andExpect(status().isUnauthorized());

        // USER JWT blocked
        String userJwt = buildNonAdminJwt("buyer@marketgrid.test", "USER");
        mockMvc.perform(get("/admin/audit-logs")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isUnauthorized());

        // VENDOR JWT blocked
        String vendorJwt = buildNonAdminJwt("vendor@marketgrid.test", "VENDOR");
        mockMvc.perform(get("/admin/audit-logs")
                        .header("Authorization", "Bearer " + vendorJwt))
                .andExpect(status().isUnauthorized());

        // Valid Admin succeeds
        mockMvc.perform(get("/admin/audit-logs")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        // Deactivated admin cannot authenticate or call endpoints
        Admin owner = adminRepository.findByEmailIgnoreCase("owner@marketgrid.test").orElseThrow();
        owner.setStatus("INACTIVE");
        adminRepository.save(owner);

        mockMvc.perform(post("/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "owner@marketgrid.test",
                                "password", "OwnerPass123"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/admin/audit-logs")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isUnauthorized());
    }
}
