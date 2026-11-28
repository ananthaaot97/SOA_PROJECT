package com.marketgrid.admin.controller;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.service.AuditLogService;
import com.marketgrid.admin.service.ChaosLabService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/chaos")
public class ChaosLabController {

    private final ChaosLabService chaosLabService;

    public ChaosLabController(ChaosLabService chaosLabService) {
        this.chaosLabService = chaosLabService;
    }

    @GetMapping("/experiments")
    public ResponseEntity<?> getExperiments() {
        return ResponseEntity.ok(chaosLabService.getOverview());
    }

    @PostMapping("/experiments")
    public ResponseEntity<?> launchExperiment(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(chaosLabService.launchExperiment(
                    body,
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/experiments/{experimentId}/stop")
    public ResponseEntity<?> stopExperiment(
            @PathVariable String experimentId,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(chaosLabService.stopExperiment(
                    experimentId,
                    admin,
                    AuditLogService.extractClientIp(request)
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
