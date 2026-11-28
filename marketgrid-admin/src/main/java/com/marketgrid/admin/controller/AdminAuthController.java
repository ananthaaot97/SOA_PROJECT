package com.marketgrid.admin.controller;

import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.entity.AdminInvitation;
import com.marketgrid.admin.service.AdminAuthService;
import com.marketgrid.admin.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/admin/auth")
public class AdminAuthController {

    private final AdminAuthService adminAuthService;

    public AdminAuthController(AdminAuthService adminAuthService) {
        this.adminAuthService = adminAuthService;
    }

    @GetMapping("/bootstrap-status")
    public ResponseEntity<?> getBootstrapStatus() {
        return ResponseEntity.ok(adminAuthService.getBootstrapStatus());
    }

    @PostMapping("/bootstrap")
    public ResponseEntity<?> bootstrapInitialAdmin(
            @RequestHeader(value = "X-Bootstrap-Secret", required = false) String headerSecret,
            @RequestBody Map<String, String> body,
            HttpServletRequest request
    ) {
        try {
            String secret = (headerSecret != null && !headerSecret.isBlank())
                    ? headerSecret
                    : body.get("bootstrapSecret");
            Map<String, Object> result = adminAuthService.bootstrapInitialAdmin(
                    secret,
                    body.get("name"),
                    body.get("email"),
                    body.get("password"),
                    AuditLogService.extractClientIp(request)
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(result);
        } catch (IllegalStateException | SecurityException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials, HttpServletRequest request) {
        try {
            Map<String, Object> result = adminAuthService.login(
                    credentials.get("email"),
                    credentials.get("password"),
                    AuditLogService.extractClientIp(request)
            );
            return ResponseEntity.ok(result);
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException | IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/validate-invitation")
    public ResponseEntity<?> validateInvitation(@RequestBody Map<String, String> body) {
        try {
            AdminInvitation invitation = adminAuthService.verifyUsableInvitation(
                    body.get("invitationToken"),
                    body.get("email")
            );
            return ResponseEntity.ok(Map.of(
                    "valid", true,
                    "restrictedEmail", invitation.getEmail() != null ? invitation.getEmail() : "",
                    "expiresAt", invitation.getExpiresAt().toString()
            ));
        } catch (SecurityException | IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("valid", false, "error", e.getMessage()));
        }
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signupWithInvitation(@RequestBody Map<String, String> body, HttpServletRequest request) {
        try {
            Map<String, Object> result = adminAuthService.signupWithInvitation(
                    body.get("invitationToken"),
                    body.get("name"),
                    body.get("email"),
                    body.get("password"),
                    AuditLogService.extractClientIp(request)
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(result);
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@AuthenticationPrincipal Admin admin) {
        if (admin == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Not authenticated"));
        }
        return ResponseEntity.ok(admin);
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(@AuthenticationPrincipal Admin admin, HttpServletRequest request) {
        adminAuthService.recordLogout(admin, AuditLogService.extractClientIp(request));
        return ResponseEntity.ok(Map.of("message", "Admin session logged out"));
    }

    @PostMapping("/invitations")
    public ResponseEntity<?> createInvitation(
            @AuthenticationPrincipal Admin admin,
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest request
    ) {
        String targetEmail = body != null && body.get("email") != null ? body.get("email").toString() : null;
        Integer expiresInHours = null;
        if (body != null && body.get("expiresInHours") != null) {
            expiresInHours = Integer.parseInt(body.get("expiresInHours").toString());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(
                adminAuthService.createInvitation(admin, targetEmail, expiresInHours, AuditLogService.extractClientIp(request))
        );
    }

    @GetMapping("/invitations")
    public ResponseEntity<?> listInvitations() {
        return ResponseEntity.ok(adminAuthService.listInvitations());
    }

    @PutMapping("/invitations/{id}/revoke")
    public ResponseEntity<?> revokeInvitation(
            @PathVariable Long id,
            @AuthenticationPrincipal Admin admin,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(
                    adminAuthService.revokeInvitation(id, admin, AuditLogService.extractClientIp(request))
            );
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/accounts")
    public ResponseEntity<?> listAdminAccounts() {
        return ResponseEntity.ok(adminAuthService.listAdminAccounts());
    }

    @PutMapping("/accounts/{id}/status")
    public ResponseEntity<?> updateAdminStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Admin actor,
            HttpServletRequest request
    ) {
        try {
            return ResponseEntity.ok(
                    adminAuthService.updateAdminStatus(id, body.get("status"), actor, AuditLogService.extractClientIp(request))
            );
        } catch (IllegalStateException | IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
