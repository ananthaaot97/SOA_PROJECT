package com.marketgrid.admin.controller;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.service.AuditLogService;
import com.marketgrid.admin.service.MonitoringService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/monitoring")
public class AdminMonitoringController {

    private final MonitoringService monitoringService;
    private final AuditLogService auditLogService;

    public AdminMonitoringController(MonitoringService monitoringService, AuditLogService auditLogService) {
        this.monitoringService = monitoringService;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/services")
    public ResponseEntity<?> getServicesHealth(HttpServletRequest request) {
        return ResponseEntity.ok(monitoringService.getPlatformHealth(request.getHeader(HttpHeaders.AUTHORIZATION)));
    }

    @GetMapping("/topology")
    public ResponseEntity<?> getDigitalTwinTopology(HttpServletRequest request) {
        return ResponseEntity.ok(monitoringService.getDigitalTwinTopology(request.getHeader(HttpHeaders.AUTHORIZATION)));
    }

    @PostMapping("/sync-datastores")
    public ResponseEntity<?> syncDatastores(
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        var topology = monitoringService.getDigitalTwinTopology(request.getHeader(HttpHeaders.AUTHORIZATION));
        if (admin != null) {
            auditLogService.record(
                    admin.getId(),
                    admin.getEmail(),
                    "DIGITAL_TWIN_SYNCED",
                    "MONITORING",
                    "topology",
                    "Synchronized Digital Twin datastore and microservice telemetry mesh",
                    AuditLogService.extractClientIp(request)
            );
        }
        return ResponseEntity.ok(topology);
    }
}
