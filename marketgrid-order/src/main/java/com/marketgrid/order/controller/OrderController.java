package com.marketgrid.order.controller;

import com.marketgrid.order.config.JwtUtil;
import com.marketgrid.order.entity.Order;
import com.marketgrid.order.service.OrderService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

import java.util.Map;

@RestController
@RequestMapping("/orders")
public class OrderController {

    private final OrderService orderService;
    private final JwtUtil jwtUtil;
    private final RestClient userClient;

    public OrderController(OrderService orderService, JwtUtil jwtUtil, RestClient.Builder restClientBuilder) {
        this.orderService = orderService;
        this.jwtUtil = jwtUtil;
        this.userClient = restClientBuilder.baseUrl("http://marketgrid-user").build();
    }

    private String getAuthenticatedEmail(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            return jwtUtil.getEmailFromToken(header.substring(7));
        }
        throw new RuntimeException("No valid token found");
    }

    @SuppressWarnings("unchecked")
    private Long getUserIdForEmail(String email, HttpServletRequest request) {
        try {
            Map<String, Object> user = userClient.get()
                    .uri("/users/by-email?email={email}", email)
                    .header("Authorization", request.getHeader("Authorization"))
                    .retrieve()
                    .body(Map.class);
            if (user != null && user.containsKey("id")) {
                return Long.valueOf(user.get("id").toString());
            }
        } catch (Exception e) {
            throw new RuntimeException("Could not verify user identity");
        }
        throw new RuntimeException("No user profile found for this account");
    }

    @PostMapping
    public ResponseEntity<?> createOrder(@RequestBody Order order, HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);
            Long myUserId = getUserIdForEmail(email, request);

            // Force userId to authenticated user's id
            order.setUserId(myUserId);

            Order savedOrder = orderService.createOrder(order);
            return ResponseEntity.ok(savedOrder);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getOrder(@PathVariable Long id, HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);
            Long myUserId = getUserIdForEmail(email, request);

            Order order = orderService.getOrderById(id);
            if (!order.getUserId().equals(myUserId)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            return ResponseEntity.ok(order);
        } catch (Exception e) {
            if ("Access denied".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getMyOrders(HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);
            Long myUserId = getUserIdForEmail(email, request);

            return ResponseEntity.ok(orderService.getOrdersByUserId(myUserId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    private boolean isAdminRequest(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            return false;
        }
        String role = jwtUtil.getRoleFromToken(header.substring(7));
        return "ADMIN".equalsIgnoreCase(role);
    }

    @GetMapping("/admin/all")
    public ResponseEntity<?> getAllOrdersForAdmin(HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
            }
            return ResponseEntity.ok(orderService.getAllOrders());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @GetMapping("/admin/user/{userId}")
    public ResponseEntity<?> getUserOrdersForAdmin(@PathVariable Long userId, HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
            }
            return ResponseEntity.ok(orderService.getOrdersByUserId(userId));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }
}
