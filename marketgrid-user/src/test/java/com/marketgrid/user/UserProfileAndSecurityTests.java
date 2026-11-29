package com.marketgrid.user;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.user.entity.User;
import com.marketgrid.user.repository.UserRepository;
import com.marketgrid.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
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
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserProfileAndSecurityTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private UserService userService;

    private String buyerToken;
    private String vendorToken;

    @BeforeEach
    void setup() {
        userRepository.deleteAll();

        User buyer = new User();
        buyer.setName("Buyer One");
        buyer.setEmail("buyer1@test.com");
        buyer.setPassword("BuyerPass123");
        buyer.setRole("USER");
        userService.signup(buyer);
        buyerToken = userService.login("buyer1@test.com", "BuyerPass123");

        User vendor = new User();
        vendor.setName("Vendor One");
        vendor.setEmail("vendor1@test.com");
        vendor.setPassword("VendorPass123");
        vendor.setRole("VENDOR");
        userService.signup(vendor);
        vendorToken = userService.login("vendor1@test.com", "VendorPass123");
    }

    private byte[] createValidPngBytes() throws Exception {
        BufferedImage img = new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(img, "png", baos);
        return baos.toByteArray();
    }

    @Test
    void buyerProfileCrudAndImageLifecycle() throws Exception {
        // View profile
        mockMvc.perform(get("/users/profile").header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("buyer1@test.com"))
                .andExpect(jsonPath("$.password").doesNotExist());

        // Update name only (attempted email change ignored)
        mockMvc.perform(put("/users/profile")
                        .header("Authorization", "Bearer " + buyerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Updated Buyer",
                                "email", "hacked@test.com"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Buyer"))
                .andExpect(jsonPath("$.email").value("buyer1@test.com"));

        // Upload valid PNG
        MockMultipartFile validPng = new MockMultipartFile(
                "file", "avatar.png", "image/png", createValidPngBytes()
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/users/profile/image")
                        .file(validPng)
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").isNotEmpty())
                .andReturn();

        JsonNode json = objectMapper.readTree(uploadRes.getResponse().getContentAsString());
        String firstImageUrl = json.get("profileImageUrl").asText();
        assertThat(firstImageUrl).startsWith("/users/profile/images/");

        // Serve uploaded image
        mockMvc.perform(get(firstImageUrl)).andExpect(status().isOk());

        // Delete image
        mockMvc.perform(delete("/users/profile/image")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profileImageUrl").doesNotExist());

        mockMvc.perform(get(firstImageUrl)).andExpect(status().isNotFound());
    }

    @Test
    void rejectsInvalidImagesOversizedFilesPathTraversalAndUnauthorizedRoles() throws Exception {
        // Unauthenticated rejected
        mockMvc.perform(get("/users/profile")).andExpect(status().isForbidden());

        // VENDOR cannot access Buyer profile endpoints
        mockMvc.perform(get("/users/profile").header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isForbidden());

        // Fake image content with image/png mime rejected
        MockMultipartFile fakePng = new MockMultipartFile(
                "file", "evil.png", "image/png", "not-an-image-script".getBytes()
        );
        mockMvc.perform(multipart("/users/profile/image")
                        .file(fakePng)
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isBadRequest());

        // Oversized (>5MB) rejected
        byte[] tooBig = new byte[(5 * 1024 * 1024) + 1024];
        MockMultipartFile oversized = new MockMultipartFile(
                "file", "huge.png", "image/png", tooBig
        );
        mockMvc.perform(multipart("/users/profile/image")
                        .file(oversized)
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isBadRequest());

        // Path traversal attempt rejected
        mockMvc.perform(get("/users/profile/images/..%2F..%2Fapplication.properties"))
                .andExpect(status().is4xxClientError());

        // IDOR prevention on /users/by-email: unauthenticated and mismatched emails blocked
        mockMvc.perform(get("/users/by-email").param("email", "buyer1@test.com"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/users/by-email")
                        .param("email", "buyer1@test.com")
                        .header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/users/by-email")
                        .param("email", "buyer1@test.com")
                        .header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("buyer1@test.com"));

        // Invalid signup role (e.g. ADMIN self-registration) rejected
        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Fake Admin",
                                "email", "fakeadmin@test.com",
                                "password", "Password123",
                                "role", "ADMIN"
                        ))))
                .andExpect(status().isForbidden());
    }
}
