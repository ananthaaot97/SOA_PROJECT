package com.marketgrid.order;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketgrid.order.config.JwtUtil;
import com.marketgrid.order.controller.OrderController;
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
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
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
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class OrderServiceAndControllerFlowTests {

    @Autowired private OrderRepository orderRepository;
    @Autowired private JwtUtil jwtUtil;
    @Autowired private ObjectMapper objectMapper;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private OrderService orderService;
    private MockMvc mockMvc;
    private MockRestServiceServer productServer;
    private MockRestServiceServer userServer;

    private String buyer1Token;
    private String buyer2Token;
    private String adminToken;

    @BeforeEach
    void setup() {
        orderRepository.deleteAll();

        RestClient.Builder productBuilder = RestClient.builder();
        productServer = MockRestServiceServer.bindTo(productBuilder).build();
        orderService = new OrderService(orderRepository, productBuilder);
        ReflectionTestUtils.setField(orderService, "internalSecret", "test-internal-secret");

        RestClient.Builder userBuilder = RestClient.builder();
        userServer = MockRestServiceServer.bindTo(userBuilder).build();
        OrderController controller = new OrderController(orderService, jwtUtil, userBuilder);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();

        buyer1Token = buildJwt("b1@test.com", "USER");
        buyer2Token = buildJwt("b2@test.com", "USER");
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
    void createOrderVerifiesUserProductStockSendsInternalSecretAndPersistsOrder() throws Exception {
        userServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-user/users/by-email?email=b1%40test.com"))
                .andExpect(MockRestRequestMatchers.method(HttpMethod.GET))
                .andExpect(MockRestRequestMatchers.header(HttpHeaders.AUTHORIZATION, "Bearer " + buyer1Token))
                .andRespond(withSuccess("{\"id\":42,\"email\":\"b1@test.com\"}", MediaType.APPLICATION_JSON));

        productServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-product/products/7"))
                .andExpect(MockRestRequestMatchers.method(HttpMethod.GET))
                .andRespond(withSuccess("{\"id\":7,\"name\":\"Desk Lamp\",\"price\":350.0,\"quantity\":10}", MediaType.APPLICATION_JSON));

        productServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-product/products/7/stock"))
                .andExpect(MockRestRequestMatchers.method(HttpMethod.PUT))
                .andExpect(MockRestRequestMatchers.header("X-Internal-Service", "order-service"))
                .andExpect(MockRestRequestMatchers.header("X-Internal-Secret", "test-internal-secret"))
                .andExpect(MockRestRequestMatchers.content().json("{\"quantity\":3}"))
                .andRespond(withSuccess("{\"id\":7,\"quantity\":7}", MediaType.APPLICATION_JSON));

        String res = mockMvc.perform(post("/orders")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + buyer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", 7,
                                "quantity", 3,
                                "userId", 999
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(42))
                .andExpect(jsonPath("$.productName").value("Desk Lamp"))
                .andExpect(jsonPath("$.totalPrice").value(1050.0))
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andReturn().getResponse().getContentAsString();

        Long orderId = objectMapper.readTree(res).get("id").asLong();
        userServer.verify();
        productServer.verify();

        // Owner can fetch order; different buyer gets 403; missing order gets 404
        userServer.reset();
        userServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-user/users/by-email?email=b1%40test.com"))
                .andRespond(withSuccess("{\"id\":42}", MediaType.APPLICATION_JSON));
        mockMvc.perform(get("/orders/" + orderId).header(HttpHeaders.AUTHORIZATION, "Bearer " + buyer1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(orderId));

        userServer.reset();
        userServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-user/users/by-email?email=b2%40test.com"))
                .andRespond(withSuccess("{\"id\":99}", MediaType.APPLICATION_JSON));
        mockMvc.perform(get("/orders/" + orderId).header(HttpHeaders.AUTHORIZATION, "Bearer " + buyer2Token))
                .andExpect(status().isForbidden());

        userServer.reset();
        userServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-user/users/by-email?email=b1%40test.com"))
                .andRespond(withSuccess("{\"id\":42}", MediaType.APPLICATION_JSON));
        mockMvc.perform(get("/orders/99999").header(HttpHeaders.AUTHORIZATION, "Bearer " + buyer1Token))
                .andExpect(status().isNotFound());

        // Admin user-orders endpoint restricted to ADMIN
        mockMvc.perform(get("/orders/admin/user/42").header(HttpHeaders.AUTHORIZATION, "Bearer " + buyer1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/orders/admin/user/42").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(orderId));
    }

    @Test
    void handlesInsufficientStockMissingProductAndFallbackErrors() {
        Order req = new Order();
        req.setUserId(42L);
        req.setProductId(8L);
        req.setQuantity(5);

        productServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-product/products/8"))
                .andRespond(withSuccess("{\"id\":8,\"name\":\"USB Hub\",\"price\":500.0,\"quantity\":2}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> orderService.createOrder(req))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("Insufficient stock");
        assertThat(orderRepository.count()).isZero();

        productServer.reset();
        productServer.expect(MockRestRequestMatchers.requestTo("http://marketgrid-product/products/8"))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> orderService.createOrder(req))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("Product with id 8 not found");

        assertThatThrownBy(() -> orderService.productServiceFallback(req, new IllegalStateException("downstream timeout")))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("Product Service is currently unavailable");
    }
}
