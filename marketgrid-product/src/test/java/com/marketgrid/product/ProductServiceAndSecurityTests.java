package com.marketgrid.product;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.product.entity.Product;
import com.marketgrid.product.repository.ProductRepository;
import com.marketgrid.product.service.ProductService;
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
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProductServiceAndSecurityTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private ProductRepository productRepository;
    @Autowired private ProductService productService;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private Product savedProduct;
    private String buyerToken;
    private String adminToken;

    @BeforeEach
    void setup() {
        productRepository.deleteAll();
        Product p = new Product();
        p.setName("Mechanical Keyboard");
        p.setPrice(2500.0);
        p.setQuantity(10);
        p.setVendorId(1L);
        savedProduct = productService.createProduct(p);

        buyerToken = buildJwt("buyer@test.com", "USER");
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
    void validatesProductPayloadsAndStockReductions() {
        Product badPrice = new Product();
        badPrice.setName("Valid Name");
        badPrice.setPrice(0.0);
        badPrice.setQuantity(5);
        assertThatThrownBy(() -> productService.createProduct(badPrice))
                .isInstanceOf(IllegalArgumentException.class);

        Product badQty = new Product();
        badQty.setName("Valid Name");
        badQty.setPrice(100.0);
        badQty.setQuantity(-1);
        assertThatThrownBy(() -> productService.createProduct(badQty))
                .isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> productService.reduceStock(savedProduct.getId(), 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> productService.reduceStock(savedProduct.getId(), -3))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void enforcesInternalSecretAndRoleChecks() throws Exception {
        mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Mechanical Keyboard"));

        // Spoofed internal header without valid secret must be rejected
        mockMvc.perform(put("/products/" + savedProduct.getId() + "/stock")
                        .header("X-Internal-Service", "order-service")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("quantity", 2))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/products/" + savedProduct.getId() + "/stock")
                        .header("X-Internal-Service", "order-service")
                        .header("X-Internal-Secret", "wrong-secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("quantity", 2))))
                .andExpect(status().isUnauthorized());

        // Buyer JWT cannot mutate vendor stock
        mockMvc.perform(put("/products/" + savedProduct.getId() + "/stock")
                        .header("Authorization", "Bearer " + buyerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("quantity", 2))))
                .andExpect(status().isForbidden());

        // Valid internal secret succeeds
        mockMvc.perform(put("/products/" + savedProduct.getId() + "/stock")
                        .header("X-Internal-Service", "order-service")
                        .header("X-Internal-Secret", "test-internal-secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("quantity", 3))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantity").value(7));

        assertThat(productRepository.findById(savedProduct.getId()).orElseThrow().getQuantity()).isEqualTo(7);

        // Vendor listing endpoint requires ADMIN role
        mockMvc.perform(get("/products/vendor/1").header("Authorization", "Bearer " + buyerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/products/vendor/1").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }
}
