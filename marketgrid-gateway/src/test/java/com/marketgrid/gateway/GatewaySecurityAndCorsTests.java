package com.marketgrid.gateway;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.reactive.AutoConfigureWebTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.config.GatewayProperties;
import org.springframework.cloud.gateway.filter.FilterDefinition;
import org.springframework.cloud.gateway.route.RouteDefinition;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@ActiveProfiles("test")
class GatewaySecurityAndCorsTests {

    @Autowired private WebTestClient webTestClient;
    @Autowired private GatewayProperties gatewayProperties;

    @Value("${jwt.secret}")
    private String jwtSecret;

    private String buildJwt(String email, String role) {
        var builder = Jwts.builder()
                .setSubject(email)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 3600_000))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes()), SignatureAlgorithm.HS256);
        if (role != null) {
            builder.claim("role", role);
        }
        return builder.compact();
    }

    @Test
    void configuresAllServiceRoutesAndStripsInternalHeaders() {
        List<String> routeIds = gatewayProperties.getRoutes().stream()
                .map(RouteDefinition::getId)
                .toList();
        assertThat(routeIds).containsExactlyInAnyOrder(
                "marketgrid-user",
                "marketgrid-vendor",
                "marketgrid-product",
                "marketgrid-order",
                "marketgrid-admin"
        );

        List<String> strippedHeaders = gatewayProperties.getDefaultFilters().stream()
                .filter(f -> "RemoveRequestHeader".equals(f.getName()))
                .map(FilterDefinition::getArgs)
                .map(args -> args.values().stream().findFirst().orElse(""))
                .toList();
        assertThat(strippedHeaders).contains("X-Internal-Service", "X-Internal-Secret");
    }

    @Test
    void allowsCorsPreflightForAllowedOriginAndBlocksUnknownOrigin() {
        webTestClient.options().uri("http://localhost/products")
                .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173");

        webTestClient.options().uri("http://localhost/products")
                .header(HttpHeaders.ORIGIN, "http://evil.example")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus().isForbidden()
                .expectHeader().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN);
    }

    @Test
    void enforcesJwtValidationAndRoleAuthorizationMatrix() {
        String userToken = buildJwt("buyer@marketgrid.test", "USER");
        String vendorToken = buildJwt("vendor@marketgrid.test", "VENDOR");
        String adminToken = buildJwt("admin@marketgrid.test", "ADMIN");
        String rolelessToken = buildJwt("broken@marketgrid.test", null);

        // Unauthenticated requests to protected routes return 401
        webTestClient.get().uri("/orders").exchange().expectStatus().isUnauthorized();
        webTestClient.get().uri("/users/profile").exchange().expectStatus().isUnauthorized();
        webTestClient.get().uri("/admin/vendors").exchange().expectStatus().isUnauthorized();

        // Malformed or roleless JWT rejected with 401
        webTestClient.get().uri("/orders")
                .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token")
                .exchange().expectStatus().isUnauthorized();
        webTestClient.get().uri("/orders")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + rolelessToken)
                .exchange().expectStatus().isUnauthorized();

        // USER blocked from VENDOR and ADMIN routes
        webTestClient.post().uri("/products")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .exchange().expectStatus().isForbidden();
        webTestClient.post().uri("/vendors")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .exchange().expectStatus().isForbidden();
        webTestClient.get().uri("/admin/vendors")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                .exchange().expectStatus().isForbidden();

        // VENDOR blocked from BUYER and ADMIN routes
        webTestClient.post().uri("/orders")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendorToken)
                .exchange().expectStatus().isForbidden();
        webTestClient.get().uri("/users/profile")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendorToken)
                .exchange().expectStatus().isForbidden();
        webTestClient.get().uri("/admin/vendors")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + vendorToken)
                .exchange().expectStatus().isForbidden();

        // ADMIN blocked from buyer/vendor operational routes
        webTestClient.post().uri("/orders")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .exchange().expectStatus().isForbidden();
        webTestClient.post().uri("/products")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                .exchange().expectStatus().isForbidden();
    }
}
