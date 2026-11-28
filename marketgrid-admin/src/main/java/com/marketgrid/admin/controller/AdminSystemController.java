package com.marketgrid.admin.controller;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.entity.PlatformConfig;
import com.marketgrid.admin.service.AuditLogService;
import com.marketgrid.admin.service.PlatformConfigService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/system")
public class AdminSystemController {

    private final PlatformConfigService configService;

    public AdminSystemController(PlatformConfigService configService) {
        this.configService = configService;
    }

    @GetMapping("/public-status")
    public ResponseEntity<?> getPublicStatus() {
        PlatformConfig cfg = configService.getConfig();
        return ResponseEntity.ok(Map.of(
                "platformName", cfg.getPlatformName(),
                "maintenanceMode", cfg.isMaintenanceMode(),
                "maintenanceMessage", cfg.getMaintenanceMessage() != null ? cfg.getMaintenanceMessage() : "",
                "announcementEnabled", cfg.isAnnouncementEnabled(),
                "announcementText", cfg.getAnnouncementText() != null ? cfg.getAnnouncementText() : ""
        ));
    }

    @GetMapping("/config")
    public ResponseEntity<?> getConfig() {
        return ResponseEntity.ok(configService.getConfig());
    }

    @PutMapping("/config")
    public ResponseEntity<?> updateConfig(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal Admin actor,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(configService.updateConfig(body, actor, AuditLogService.extractClientIp(request)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
