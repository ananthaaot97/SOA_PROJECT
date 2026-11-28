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
@RequestMapping("/admin/vendors")
public class AdminVendorController {

    private final PlatformProxyService proxyService;
    private final AuditLogService auditLogService;

    public AdminVendorController(PlatformProxyService proxyService, AuditLogService auditLogService) {
        this.proxyService = proxyService;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public ResponseEntity<?> listVendors(HttpServletRequest request) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        List<Map<String, Object>> vendors = proxyService.fetchAllVendors(authHeader);
        List<Map<String, Object>> products = Collections.emptyList();
        try {
            products = proxyService.fetchAllProducts();
        } catch (Exception ignored) {
        }

        Map<Long, Long> productCounts = new LinkedHashMap<>();
        Map<Long, Long> stockTotals = new LinkedHashMap<>();
        for (Map<String, Object> p : products) {
            if (p.get("vendorId") != null) {
                long vid = Long.parseLong(p.get("vendorId").toString());
                productCounts.merge(vid, 1L, Long::sum);
                long qty = p.get("quantity") != null ? Long.parseLong(p.get("quantity").toString()) : 0L;
                stockTotals.merge(vid, qty, Long::sum);
            }
        }

        List<Map<String, Object>> enriched = vendors.stream().map(v -> {
            Map<String, Object> row = new LinkedHashMap<>(v);
            long vid = Long.parseLong(v.get("id").toString());
            row.put("productCount", productCounts.getOrDefault(vid, 0L));
            row.put("totalStockUnits", stockTotals.getOrDefault(vid, 0L));
            return row;
        }).toList();

        return ResponseEntity.ok(enriched);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getVendorDetails(@PathVariable Long id, HttpServletRequest request) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        Map<String, Object> vendor = proxyService.fetchVendorById(id, authHeader);
        List<Map<String, Object>> products = Collections.emptyList();
        try {
            products = proxyService.fetchProductsByVendor(id, authHeader);
        } catch (Exception ignored) {
        }

        long totalStock = products.stream()
                .mapToLong(p -> p.get("quantity") != null ? Long.parseLong(p.get("quantity").toString()) : 0L)
                .sum();
        double inventoryValue = products.stream()
                .mapToDouble(p -> {
                    double price = p.get("price") != null ? Double.parseDouble(p.get("price").toString()) : 0.0;
                    long qty = p.get("quantity") != null ? Long.parseLong(p.get("quantity").toString()) : 0L;
                    return price * qty;
                })
                .sum();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("vendor", vendor);
        result.put("products", products);
        result.put("inventoryStats", Map.of(
                "totalProducts", products.size(),
                "totalStockUnits", totalStock,
                "inventoryValuation", inventoryValue
        ));
        return ResponseEntity.ok(result);
    }

    @PutMapping("/{id}/approve")
    public ResponseEntity<?> approveVendor(
            @PathVariable Long id,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        Map<String, Object> updated = proxyService.approveVendor(id, authHeader);
        auditLogService.record(
                admin.getId(),
                admin.getEmail(),
                "VENDOR_APPROVED",
                "VENDOR",
                String.valueOf(id),
                "Approved vendor #" + id + " (" + updated.get("name") + ")",
                AuditLogService.extractClientIp(request)
        );
        return ResponseEntity.ok(updated);
    }

    @PutMapping("/{id}/reject")
    public ResponseEntity<?> rejectVendor(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        String reason = body != null ? body.get("reason") : null;
        Map<String, Object> updated = proxyService.rejectVendor(id, reason, authHeader);
        auditLogService.record(
                admin.getId(),
                admin.getEmail(),
                "VENDOR_REJECTED",
                "VENDOR",
                String.valueOf(id),
                "Rejected vendor #" + id + " (" + updated.get("name") + ")"
                        + (reason != null && !reason.isBlank() ? " — Reason: " + reason : ""),
                AuditLogService.extractClientIp(request)
        );
        return ResponseEntity.ok(updated);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateVendorStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        String nextStatus = body.get("status") != null ? body.get("status").trim().toUpperCase() : "";
        Map<String, Object> updated = proxyService.updateVendorStatus(id, nextStatus, authHeader);

        String action = switch (nextStatus) {
            case "SUSPENDED" -> "VENDOR_SUSPENDED";
            case "APPROVED" -> "VENDOR_REACTIVATED";
            case "REJECTED" -> "VENDOR_REJECTED";
            default -> "VENDOR_STATUS_UPDATED";
        };

        auditLogService.record(
                admin.getId(),
                admin.getEmail(),
                action,
                "VENDOR",
                String.valueOf(id),
                "Updated vendor #" + id + " (" + updated.get("name") + ") status to " + nextStatus,
                AuditLogService.extractClientIp(request)
        );
        return ResponseEntity.ok(updated);
    }
}
