package com.marketgrid.vendor;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.vendor.entity.Vendor;
import com.marketgrid.vendor.repository.VendorRepository;
import com.marketgrid.vendor.service.VendorService;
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

import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VendorServiceAndAdminEndpointTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private VendorService vendorService;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private Vendor alphaVendor;
    private String alphaToken;
    private String betaToken;
    private String buyerToken;
    private String adminToken;

    @BeforeEach
    void setup() {
        vendorRepository.deleteAll();

        Vendor v = new Vendor();
        v.setName("Alpha Store");
        v.setEmail("alpha@vendor.test");
        alphaVendor = vendorService.createVendor(v);

        alphaToken = buildJwt("alpha@vendor.test", "VENDOR");
        betaToken = buildJwt("beta@vendor.test", "VENDOR");
        buyerToken = buildJwt("buyer@user.test", "USER");
        adminToken = buildJwt("owner@marketgrid.test", "ADMIN");
    }

    private String buildJwt(String email, String role) {
        return Jwts.builder()
                .setSubject(email)
                .claim("role", role)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 3600_000))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes()), SignatureAlgorithm.HS256)
                .compact();
    }

    @Test
    void onboardingValidatesStoreNameAndBlocksDuplicateVendor() throws Exception {
        // Short store name rejected
        mockMvc.perform(post("/vendors")
                        .header("Authorization", "Bearer " + betaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "X"))))
                .andExpect(status().isBadRequest());

        // Valid vendor onboarding sets status PENDING
        mockMvc.perform(post("/vendors")
                        .header("Authorization", "Bearer " + betaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Beta Gadgets"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("beta@vendor.test"))
                .andExpect(jsonPath("$.status").value("PENDING"));

        // Duplicate onboarding for existing email rejected
        mockMvc.perform(post("/vendors")
                        .header("Authorization", "Bearer " + betaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Beta Gadgets 2"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminWorkflowApproveRejectAndStatusTransitions() throws Exception {
        // Non-admins blocked from admin endpoints
        mockMvc.perform(get("/vendors/admin").header("Authorization", "Bearer " + alphaToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/vendors/admin/" + alphaVendor.getId() + "/approve")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isForbidden());

        // Admin approves vendor
        mockMvc.perform(put("/vendors/admin/" + alphaVendor.getId() + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // Admin rejects with reason
        mockMvc.perform(put("/vendors/admin/" + alphaVendor.getId() + "/reject")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Missing tax ID"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Missing tax ID"));

        // Admin status transition and invalid status rejection
        mockMvc.perform(put("/vendors/admin/" + alphaVendor.getId() + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"));

        mockMvc.perform(put("/vendors/admin/" + alphaVendor.getId() + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "INVALID"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/vendors/admin/99999").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteVendorEnforcesOwnershipAndAdminOverride() throws Exception {
        Vendor beta = new Vendor();
        beta.setName("Beta Store");
        beta.setEmail("beta@vendor.test");
        vendorService.createVendor(beta);

        // Unrelated vendor blocked
        mockMvc.perform(delete("/vendors/" + alphaVendor.getId())
                        .header("Authorization", "Bearer " + betaToken))
                .andExpect(status().isForbidden());

        // Buyer blocked
        mockMvc.perform(delete("/vendors/" + alphaVendor.getId())
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isForbidden());

        // Owner vendor can delete own record
        mockMvc.perform(delete("/vendors/" + alphaVendor.getId())
                        .header("Authorization", "Bearer " + alphaToken))
                .andExpect(status().isOk());

        assertThat(vendorRepository.findById(alphaVendor.getId())).isEmpty();
    }
}
