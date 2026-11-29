package com.marketgrid.vendor;

import com.fasterxml.jackson.databind.JsonNode;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class VendorProfileAndSecurityTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private VendorService vendorService;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private String vendorToken;
    private String buyerToken;

    @BeforeEach
    void setup() {
        vendorRepository.deleteAll();

        Vendor vendor = new Vendor();
        vendor.setName("Alpha Store");
        vendor.setEmail("alpha@vendor.test");
        vendorService.createVendor(vendor);

        vendorToken = buildJwt("alpha@vendor.test", "VENDOR");
        buyerToken = buildJwt("buyer@user.test", "USER");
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

    private byte[] createValidPngBytes() throws Exception {
        BufferedImage img = new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(img, "png", baos);
        return baos.toByteArray();
    }

    @Test
    void vendorProfileCrudAndLogoLifecycle() throws Exception {
        mockMvc.perform(get("/vendors/profile").header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Alpha Store"))
                .andExpect(jsonPath("$.status").value("PENDING"));

        // Update store name only; status cannot be self-approved
        mockMvc.perform(put("/vendors/profile")
                        .header("Authorization", "Bearer " + vendorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Alpha Electronics",
                                "status", "APPROVED"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Alpha Electronics"))
                .andExpect(jsonPath("$.status").value("PENDING"));

        MockMultipartFile validPng = new MockMultipartFile(
                "file", "logo.png", "image/png", createValidPngBytes()
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/vendors/profile/image")
                        .file(validPng)
                        .header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").isNotEmpty())
                .andReturn();

        JsonNode json = objectMapper.readTree(uploadRes.getResponse().getContentAsString());
        String logoUrl = json.get("profileImageUrl").asText();
        assertThat(logoUrl).startsWith("/vendors/profile/images/");

        mockMvc.perform(get(logoUrl)).andExpect(status().isOk());

        mockMvc.perform(delete("/vendors/profile/image")
                        .header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").doesNotExist());

        mockMvc.perform(get(logoUrl)).andExpect(status().isNotFound());
    }

    @Test
    void blocksBuyerAndInvalidUploads() throws Exception {
        mockMvc.perform(get("/vendors/profile")).andExpect(status().isUnauthorized());

        mockMvc.perform(get("/vendors/profile").header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isForbidden());

        MockMultipartFile fakeImage = new MockMultipartFile(
                "file", "bad.jpg", "image/jpeg", "not-jpeg-data".getBytes()
        );
        mockMvc.perform(multipart("/vendors/profile/image")
                        .file(fakeImage)
                        .header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isBadRequest());

        // /vendors/by-email requires matching JWT or ADMIN; buyers / anonymous blocked
        mockMvc.perform(get("/vendors/by-email").param("email", "alpha@vendor.test"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/vendors/by-email")
                        .param("email", "alpha@vendor.test")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/vendors/by-email")
                        .param("email", "alpha@vendor.test")
                        .header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("alpha@vendor.test"));

        // POST /vendors requires VENDOR role
        mockMvc.perform(post("/vendors")
                        .header("Authorization", "Bearer " + buyerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Buyer Store"))))
                .andExpect(status().isForbidden());
    }
}
