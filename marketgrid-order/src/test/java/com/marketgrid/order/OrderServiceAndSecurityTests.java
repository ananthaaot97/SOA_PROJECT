package com.marketgrid.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.order.entity.Order;
import com.marketgrid.order.repository.OrderRepository;
import com.marketgrid.order.service.OrderService;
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

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrderServiceAndSecurityTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private OrderRepository orderRepository;
    @Autowired private OrderService orderService;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private String vendorToken;
    private String adminToken;

    @BeforeEach
    void setup() {
        orderRepository.deleteAll();
        vendorToken = buildJwt("vendor@test.com", "VENDOR");
        adminToken = buildJwt("admin@test.com", "ADMIN");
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
    void validatesOrderQuantitiesAndProductIds() {
        Order missingProduct = new Order();
        missingProduct.setQuantity(1);
        assertThatThrownBy(() -> orderService.createOrder(missingProduct))
                .isInstanceOf(IllegalArgumentException.class);

        Order zeroQty = new Order();
        zeroQty.setProductId(1L);
        zeroQty.setQuantity(0);
        assertThatThrownBy(() -> orderService.createOrder(zeroQty))
                .isInstanceOf(IllegalArgumentException.class);

        Order negativeQty = new Order();
        negativeQty.setProductId(1L);
        negativeQty.setQuantity(-2);
        assertThatThrownBy(() -> orderService.createOrder(negativeQty))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void enforcesAuthAndRoleAccessOnOrderEndpoints() throws Exception {
        mockMvc.perform(get("/orders")).andExpect(status().isUnauthorized());

        mockMvc.perform(post("/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("productId", 1, "quantity", 1))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/orders").header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/orders")
                        .header("Authorization", "Bearer " + vendorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("productId", 1, "quantity", 1))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/orders/admin/all").header("Authorization", "Bearer " + vendorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/orders/admin/all").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }
}
