package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.entity.PlatformConfig;
import com.marketgrid.admin.repository.PlatformConfigRepository;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class PlatformConfigService {

    private final PlatformConfigRepository repository;
    private final AuditLogService auditLogService;

    public PlatformConfigService(PlatformConfigRepository repository, AuditLogService auditLogService) {
        this.repository = repository;
        this.auditLogService = auditLogService;
    }

    public PlatformConfig getConfig() {
        return repository.findByConfigKey("DEFAULT").orElseGet(() -> {
            PlatformConfig config = new PlatformConfig();
            config.setConfigKey("DEFAULT");
            return repository.save(config);
        });
    }

    public PlatformConfig updateConfig(Map<String, Object> payload, Admin actor, String ip) {
        PlatformConfig config = getConfig();

        if (payload.containsKey("platformName") && payload.get("platformName") != null) {
            String name = payload.get("platformName").toString().trim();
            if (name.length() < 2 || name.length() > 80) {
                throw new IllegalArgumentException("Platform name must be between 2 and 80 characters.");
            }
            config.setPlatformName(name);
        }
        if (payload.containsKey("supportEmail") && payload.get("supportEmail") != null) {
            String email = payload.get("supportEmail").toString().trim();
            if (!email.contains("@")) {
                throw new IllegalArgumentException("Support email must be valid.");
            }
            config.setSupportEmail(email);
        }
        if (payload.containsKey("maintenanceMode")) {
            config.setMaintenanceMode(Boolean.parseBoolean(String.valueOf(payload.get("maintenanceMode"))));
        }
        if (payload.containsKey("maintenanceMessage") && payload.get("maintenanceMessage") != null) {
            config.setMaintenanceMessage(payload.get("maintenanceMessage").toString().trim());
        }
        if (payload.containsKey("announcementEnabled")) {
            config.setAnnouncementEnabled(Boolean.parseBoolean(String.valueOf(payload.get("announcementEnabled"))));
        }
        if (payload.containsKey("announcementText") && payload.get("announcementText") != null) {
            config.setAnnouncementText(payload.get("announcementText").toString().trim());
        }

        config.setUpdatedBy(actor.getEmail());
        PlatformConfig saved = repository.save(config);

        auditLogService.record(
                actor.getId(),
                actor.getEmail(),
                "SYSTEM_CONFIG_UPDATED",
                "PLATFORM_CONFIG",
                String.valueOf(saved.getId()),
                "Updated platform settings (maintenanceMode=" + saved.isMaintenanceMode()
                        + ", announcementEnabled=" + saved.isAnnouncementEnabled() + ")",
                ip
        );

        return saved;
    }
}
