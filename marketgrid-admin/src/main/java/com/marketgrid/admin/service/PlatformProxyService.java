package com.marketgrid.admin.service;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@Service
public class PlatformProxyService {

    private final RestClient userClient;
    private final RestClient vendorClient;
    private final RestClient productClient;
    private final RestClient orderClient;

    public PlatformProxyService(@Qualifier("loadBalancedRestClientBuilder") RestClient.Builder builder) {
        this.userClient = builder.baseUrl("http://marketgrid-user").build();
        this.vendorClient = builder.baseUrl("http://marketgrid-vendor").build();
        this.productClient = builder.baseUrl("http://marketgrid-product").build();
        this.orderClient = builder.baseUrl("http://marketgrid-order").build();
    }

    private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST_MAP_TYPE =
            new ParameterizedTypeReference<>() {};
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    public List<Map<String, Object>> fetchAllUsers(String authHeader) {
        List<Map<String, Object>> list = userClient.get()
                .uri("/users/admin")
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(LIST_MAP_TYPE);
        return list != null ? list : Collections.emptyList();
    }

    public Map<String, Object> fetchUserById(Long id, String authHeader) {
        return userClient.get()
                .uri("/users/admin/{id}", id)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(MAP_TYPE);
    }

    public Map<String, Object> updateUserStatus(Long id, String status, String authHeader) {
        return userClient.put()
                .uri("/users/admin/{id}/status", id)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .body(Map.of("status", status))
                .retrieve()
                .body(MAP_TYPE);
    }

    public List<Map<String, Object>> fetchAllVendors(String authHeader) {
        List<Map<String, Object>> list = vendorClient.get()
                .uri("/vendors/admin")
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(LIST_MAP_TYPE);
        return list != null ? list : Collections.emptyList();
    }

    public Map<String, Object> fetchVendorById(Long id, String authHeader) {
        return vendorClient.get()
                .uri("/vendors/admin/{id}", id)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(MAP_TYPE);
    }

    public Map<String, Object> approveVendor(Long id, String authHeader) {
        return vendorClient.put()
                .uri("/vendors/admin/{id}/approve", id)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(MAP_TYPE);
    }

    public Map<String, Object> rejectVendor(Long id, String reason, String authHeader) {
        Map<String, String> body = reason != null ? Map.of("reason", reason) : Collections.emptyMap();
        return vendorClient.put()
                .uri("/vendors/admin/{id}/reject", id)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .body(body)
                .retrieve()
                .body(MAP_TYPE);
    }

    public Map<String, Object> updateVendorStatus(Long id, String status, String authHeader) {
        return vendorClient.put()
                .uri("/vendors/admin/{id}/status", id)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .body(Map.of("status", status))
                .retrieve()
                .body(MAP_TYPE);
    }

    public List<Map<String, Object>> fetchAllProducts() {
        List<Map<String, Object>> list = productClient.get()
                .uri("/products")
                .retrieve()
                .body(LIST_MAP_TYPE);
        return list != null ? list : Collections.emptyList();
    }

    public List<Map<String, Object>> fetchProductsByVendor(Long vendorId, String authHeader) {
        List<Map<String, Object>> list = productClient.get()
                .uri("/products/vendor/{vendorId}", vendorId)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(LIST_MAP_TYPE);
        return list != null ? list : Collections.emptyList();
    }

    public List<Map<String, Object>> fetchAllOrders(String authHeader) {
        List<Map<String, Object>> list = orderClient.get()
                .uri("/orders/admin/all")
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(LIST_MAP_TYPE);
        return list != null ? list : Collections.emptyList();
    }

    public List<Map<String, Object>> fetchOrdersByUser(Long userId, String authHeader) {
        List<Map<String, Object>> list = orderClient.get()
                .uri("/orders/admin/user/{userId}", userId)
                .header(HttpHeaders.AUTHORIZATION, authHeader)
                .retrieve()
                .body(LIST_MAP_TYPE);
        return list != null ? list : Collections.emptyList();
    }
}
