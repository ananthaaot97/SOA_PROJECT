package com.marketgrid.admin.controller;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.service.AuditLogService;
import com.marketgrid.admin.service.PlatformProxyService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/users")
public class AdminUserController {

    private final PlatformProxyService proxyService;
    private final AuditLogService auditLogService;

    public AdminUserController(PlatformProxyService proxyService, AuditLogService auditLogService) {
        this.proxyService = proxyService;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public ResponseEntity<?> listUsers(HttpServletRequest request) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        return ResponseEntity.ok(proxyService.fetchAllUsers(authHeader));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getUserDetails(@PathVariable Long id, HttpServletRequest request) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        Map<String, Object> user = proxyService.fetchUserById(id, authHeader);
        List<Map<String, Object>> orders = Collections.emptyList();
        try {
            orders = proxyService.fetchOrdersByUser(id, authHeader);
        } catch (Exception ignored) {
            // Order Service unavailable should not block user detail view
        }

        double totalSpend = orders.stream()
                .mapToDouble(o -> o.get("totalPrice") != null ? Double.parseDouble(o.get("totalPrice").toString()) : 0.0)
                .sum();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("user", user);
        result.put("orders", orders);
        result.put("orderStats", Map.of(
                "totalOrders", orders.size(),
                "totalSpend", totalSpend
        ));
        return ResponseEntity.ok(result);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateUserStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        String nextStatus = body.get("status") != null ? body.get("status").trim().toUpperCase() : "";
        Map<String, Object> updated = proxyService.updateUserStatus(id, nextStatus, authHeader);

        String action = switch (nextStatus) {
            case "ACTIVE" -> "USER_ACTIVATED";
            case "SUSPENDED" -> "USER_SUSPENDED";
            case "INACTIVE" -> "USER_DEACTIVATED";
            default -> "USER_STATUS_UPDATED";
        };

        auditLogService.record(
                admin.getId(),
                admin.getEmail(),
                action,
                "USER",
                String.valueOf(id),
                "Changed user #" + id + " (" + updated.get("email") + ") account status to " + nextStatus,
                AuditLogService.extractClientIp(request)
        );
        return ResponseEntity.ok(updated);
    }
}
