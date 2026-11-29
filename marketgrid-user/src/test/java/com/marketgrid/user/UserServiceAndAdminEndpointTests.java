package com.marketgrid.user;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.user.entity.User;
import com.marketgrid.user.repository.UserRepository;
import com.marketgrid.user.service.UserService;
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
class UserServiceAndAdminEndpointTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private UserService userService;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private User buyer;
    private String buyerToken;
    private String adminToken;

    @BeforeEach
    void setup() {
        userRepository.deleteAll();

        User u = new User();
        u.setName("Alice Buyer");
        u.setEmail("alice@test.com");
        u.setPassword("Secret123");
        u.setRole("USER");
        buyer = userService.signup(u);
        buyerToken = userService.login("alice@test.com", "Secret123");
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
    void signupValidatesFieldsDefaultsRoleAndBlocksDuplicates() throws Exception {
        // Blank role defaults to USER and response hides password
        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bob Default",
                                "email", "bob@test.com",
                                "password", "Strong123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.password").doesNotExist());

        // Duplicate email rejected
        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Dup Alice",
                                "email", "alice@test.com",
                                "password", "Strong123",
                                "role", "USER"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Email already exists"));

        // Short name, invalid email, short password, and unknown role rejected
        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "A",
                                "email", "valid@test.com",
                                "password", "Strong123"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Valid Name",
                                "email", "not-an-email",
                                "password", "Strong123"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Valid Name",
                                "email", "shortpass@test.com",
                                "password", "123"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/users/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Valid Name",
                                "email", "role@test.com",
                                "password", "Strong123",
                                "role", "SUPERUSER"
                        ))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void loginRejectsBadPasswordAndSuspendedOrInactiveAccounts() throws Exception {
        // Valid credentials succeed
        mockMvc.perform(post("/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alice@test.com",
                                "password", "Secret123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Wrong password rejected
        mockMvc.perform(post("/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alice@test.com",
                                "password", "WrongPass"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid credentials"));

        // Suspended account blocked with 403
        userService.updateUserStatus(buyer.getId(), "SUSPENDED");
        mockMvc.perform(post("/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alice@test.com",
                                "password", "Secret123"
                        ))))
                .andExpect(status().isForbidden());

        // Inactive account blocked with 403
        userService.updateUserStatus(buyer.getId(), "INACTIVE");
        mockMvc.perform(post("/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alice@test.com",
                                "password", "Secret123"
                        ))))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminEndpointsRequireAdminAndManageStatuses() throws Exception {
        // Non-admin JWT rejected
        mockMvc.perform(get("/users/admin").header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/users/admin/" + buyer.getId() + "/status")
                        .header("Authorization", "Bearer " + buyerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isForbidden());

        // Admin can list and fetch user
        mockMvc.perform(get("/users/admin").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].email").value("alice@test.com"))
                .andExpect(jsonPath("$[0].password").doesNotExist());

        mockMvc.perform(get("/users/admin/" + buyer.getId()).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("alice@test.com"));

        // Admin status transition + validation + 404
        mockMvc.perform(put("/users/admin/" + buyer.getId() + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"));

        assertThat(userRepository.findById(buyer.getId()).orElseThrow().getStatus()).isEqualTo("SUSPENDED");

        mockMvc.perform(put("/users/admin/" + buyer.getId() + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "UNKNOWN"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/users/admin/99999").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());
    }
}
