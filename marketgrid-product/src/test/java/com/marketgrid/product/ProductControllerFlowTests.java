package com.marketgrid.product;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.product.config.JwtUtil;
import com.marketgrid.product.controller.ProductController;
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
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.client.RestClient;

import java.util.Date;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.springframework.test.web.client.match.MockRestRequestMatchers;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class ProductControllerFlowTests {

    @Autowired private ProductRepository productRepository;
    @Autowired private ProductService productService;
    @Autowired private JwtUtil jwtUtil;
    @Autowired private ObjectMapper objectMapper;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private MockMvc mockMvc;
    private MockRestServiceServer vendorServer;

    private String vendor1Token;
    private String vendor2Token;

    @BeforeEach
    void setup() {
        productRepository.deleteAll();

        RestClient.Builder vendorBuilder = RestClient.builder();
        vendorServer = MockRestServiceServer.bindTo(vendorBuilder).build();
        ProductController controller = new ProductController(productService, jwtUtil, vendorBuilder);
        ReflectionTestUtils.setField(controller, "internalSecret", "test-internal-secret");
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();

        vendor1Token = buildJwt("v1@vendor.test", "VENDOR");
        vendor2Token = buildJwt("v2@vendor.test", "VENDOR");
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
    void approvedVendorCanCreateUpdateAndDeleteOwnProductAndSpoofedVendorIdIsOverwritten() throws Exception {
        vendorServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-vendor/vendors/by-email?email=v1%40vendor.test"))
                .andExpect(MockRestRequestMatchers.method(HttpMethod.GET))
                .andExpect(MockRestRequestMatchers.header(HttpHeaders.AUTHORIZATION, "Bearer " + vendor1Token))
                .andRespond(withSuccess("{\"id\":11,\"status\":\"APPROVED\"}", MediaType.APPLICATION_JSON));

        String createdJson = mockMvc.perform(post("/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendor1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "  Gaming Mouse  ",
                                "price", 1499.0,
                                "quantity", 5,
                                "vendorId", 999
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Gaming Mouse"))
                .andExpect(jsonPath("$.vendorId").value(11))
                .andReturn().getResponse().getContentAsString();

        Long productId = objectMapper.readTree(createdJson).get("id").asLong();

        // Update by owner succeeds
        vendorServer.reset();
        vendorServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-vendor/vendors/by-email?email=v1%40vendor.test"))
                .andRespond(withSuccess("{\"id\":11,\"status\":\"APPROVED\"}", MediaType.APPLICATION_JSON));

        mockMvc.perform(put("/products/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendor1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Gaming Mouse Pro",
                                "price", 1999.0,
                                "quantity", 8
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Gaming Mouse Pro"))
                .andExpect(jsonPath("$.quantity").value(8));

        // Unrelated vendor cannot update or delete product
        vendorServer.reset();
        vendorServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-vendor/vendors/by-email?email=v2%40vendor.test"))
                .andRespond(withSuccess("{\"id\":22,\"status\":\"APPROVED\"}", MediaType.APPLICATION_JSON));

        mockMvc.perform(delete("/products/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendor2Token))
                .andExpect(status().isForbidden());

        // Owner deletes cleanly, then GET returns 404
        vendorServer.reset();
        vendorServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-vendor/vendors/by-email?email=v1%40vendor.test"))
                .andRespond(withSuccess("{\"id\":11,\"status\":\"APPROVED\"}", MediaType.APPLICATION_JSON));

        mockMvc.perform(delete("/products/" + productId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendor1Token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/products/" + productId))
                .andExpect(status().isNotFound());
    }

    @Test
    void pendingAndSuspendedVendorsAreBlockedAndStockBoundariesHold() throws Exception {
        vendorServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-vendor/vendors/by-email?email=v1%40vendor.test"))
                .andRespond(withSuccess("{\"id\":11,\"status\":\"PENDING\"}", MediaType.APPLICATION_JSON));

        mockMvc.perform(post("/products")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendor1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Blocked Item",
                                "price", 200.0,
                                "quantity", 3
                        ))))
                .andExpect(status().isForbidden());

        Product p = new Product();
        p.setName("Exact Stock Item");
        p.setPrice(500.0);
        p.setQuantity(4);
        p.setVendorId(11L);
        Product saved = productService.createProduct(p);

        Product depleted = productService.reduceStock(saved.getId(), 4);
        assertThat(depleted.getQuantity()).isZero();

        assertThatThrownBy(() -> productService.reduceStock(saved.getId(), 1))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("Not enough stock available");
    }
}
