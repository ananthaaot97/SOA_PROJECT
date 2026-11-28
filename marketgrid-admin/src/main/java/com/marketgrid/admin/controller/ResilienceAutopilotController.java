package com.marketgrid.admin.controller;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.service.AuditLogService;
import com.marketgrid.admin.service.ResilienceAutopilotService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/resilience")
public class ResilienceAutopilotController {

    private final ResilienceAutopilotService autopilotService;

    public ResilienceAutopilotController(ResilienceAutopilotService autopilotService) {
        this.autopilotService = autopilotService;
    }

    @GetMapping("/autopilot")
    public ResponseEntity<?> getDashboard(HttpServletRequest request) {
        return ResponseEntity.ok(autopilotService.getDashboard(request.getHeader(HttpHeaders.AUTHORIZATION)));
    }

    @PutMapping("/mode")
    public ResponseEntity<?> updateMode(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(autopilotService.updateOperatingMode(
                    body.get("operatingMode"),
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/actions/fallback-cache")
    public ResponseEntity<?> toggleFallbackCache(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            boolean engage = body == null || body.get("engaged") == null
                    || Boolean.parseBoolean(body.get("engaged").toString());
            String target = body != null && body.get("targetService") != null
                    ? body.get("targetService").toString()
                    : "marketgrid-product";
            return ResponseEntity.ok(autopilotService.toggleFallbackCache(
                    engage,
                    target,
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/actions/reset-circuit-breaker")
    public ResponseEntity<?> resetCircuitBreaker(
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            String name = body != null ? body.get("breakerName") : "productService";
            return ResponseEntity.ok(autopilotService.resetCircuitBreaker(
                    name,
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/actions/traffic-shedding")
    public ResponseEntity<?> toggleTrafficShedding(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            boolean enable = body == null || body.get("enabled") == null
                    || Boolean.parseBoolean(body.get("enabled").toString());
            return ResponseEntity.ok(autopilotService.toggleTrafficShedding(
                    enable,
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/incidents/{incidentId}/mitigate")
    public ResponseEntity<?> mitigateIncident(
            @PathVariable String incidentId,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(autopilotService.mitigateIncident(
                    incidentId,
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
