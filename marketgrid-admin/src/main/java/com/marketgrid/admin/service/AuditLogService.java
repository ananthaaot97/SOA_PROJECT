package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.AuditLog;
import com.marketgrid.admin.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final TrustLedgerService trustLedgerService;

    public AuditLogService(AuditLogRepository auditLogRepository, TrustLedgerService trustLedgerService) {
        this.auditLogRepository = auditLogRepository;
        this.trustLedgerService = trustLedgerService;
    }

    public AuditLog record(
            Long adminId,
            String adminEmail,
            String action,
            String entityType,
            String entityId,
            String description,
            String ipAddress
    ) {
        AuditLog saved = saveAuditLogOnly(adminId, adminEmail, action, entityType, entityId, description, ipAddress);

        String targetSystem = switch ((entityType != null ? entityType : "").toUpperCase()) {
            case "USER" -> "marketgrid-user";
            case "VENDOR" -> "marketgrid-vendor";
            case "PRODUCT" -> "marketgrid-product";
            case "ORDER" -> "marketgrid-order";
            default -> "marketgrid-admin";
        };
        String mappedEventType = switch ((action != null ? action : "").toUpperCase()) {
            case "USER_ACTIVATED", "USER_SUSPENDED", "USER_DEACTIVATED", "USER_STATUS_UPDATED" -> "USER_STATUS_CHANGED";
            default -> action;
        };
        trustLedgerService.appendEvent(
                mappedEventType,
                "AUDIT-" + saved.getId(),
                saved.getAdminEmail(),
                targetSystem,
                description != null && !description.isBlank()
                        ? description
                        : (action + " on " + entityType + (entityId != null ? " #" + entityId : ""))
        );

        return saved;
    }

    public AuditLog saveAuditLogOnly(
            Long adminId,
            String adminEmail,
            String action,
            String entityType,
            String entityId,
            String description,
            String ipAddress
    ) {
        AuditLog log = new AuditLog();
        log.setAdminId(adminId);
        log.setAdminEmail(adminEmail != null ? adminEmail : "system");
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setDescription(description);
        log.setIpAddress(ipAddress);
        return auditLogRepository.save(log);
    }

    public List<AuditLog> findLogs(String action, String entityType, String search, LocalDate from, LocalDate to) {
        String normalizedAction = action != null ? action.trim().toUpperCase() : "";
        String normalizedEntity = entityType != null ? entityType.trim().toUpperCase() : "";
        String normalizedSearch = search != null ? search.trim().toLowerCase() : "";

        return auditLogRepository.findAllByOrderByTimestampDesc().stream()
                .filter(log -> normalizedAction.isEmpty() || normalizedAction.equalsIgnoreCase(log.getAction()))
                .filter(log -> normalizedEntity.isEmpty() || normalizedEntity.equalsIgnoreCase(log.getEntityType()))
                .filter(log -> {
                    if (normalizedSearch.isEmpty()) return true;
                    return (log.getAdminEmail() != null && log.getAdminEmail().toLowerCase().contains(normalizedSearch))
                            || (log.getAction() != null && log.getAction().toLowerCase().contains(normalizedSearch))
                            || (log.getDescription() != null && log.getDescription().toLowerCase().contains(normalizedSearch))
                            || (log.getEntityId() != null && log.getEntityId().toLowerCase().contains(normalizedSearch));
                })
                .filter(log -> from == null || (log.getTimestamp() != null && !log.getTimestamp().toLocalDate().isBefore(from)))
                .filter(log -> to == null || (log.getTimestamp() != null && !log.getTimestamp().toLocalDate().isAfter(to)))
                .toList();
    }

    public static String extractClientIp(HttpServletRequest request) {
        if (request == null) return null;
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
