package com.marketgrid.admin.service;

import com.marketgrid.admin.config.JwtUtil;
import com.marketgrid.admin.entity.Admin;
import com.marketgrid.admin.entity.AdminInvitation;
import com.marketgrid.admin.repository.AdminInvitationRepository;
import com.marketgrid.admin.repository.AdminRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class AdminAuthService implements CommandLineRunner {

    private static final Set<String> VALID_STATUSES = Set.of("ACTIVE", "INACTIVE");
    private final SecureRandom secureRandom = new SecureRandom();

    private final AdminRepository adminRepository;
    private final AdminInvitationRepository invitationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuditLogService auditLogService;

    @Value("${admin.bootstrap.secret:}")
    private String bootstrapSecret;

    @Value("${admin.bootstrap.email:}")
    private String initialAdminEmail;

    @Value("${admin.bootstrap.password:}")
    private String initialAdminPassword;

    @Value("${admin.bootstrap.name:Platform Owner}")
    private String initialAdminName;

    public AdminAuthService(
            AdminRepository adminRepository,
            AdminInvitationRepository invitationRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            AuditLogService auditLogService
    ) {
        this.adminRepository = adminRepository;
        this.invitationRepository = invitationRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.auditLogService = auditLogService;
    }

    @Override
    public void run(String... args) {
        if (adminRepository.count() == 0
                && initialAdminEmail != null && !initialAdminEmail.isBlank()
                && initialAdminPassword != null && !initialAdminPassword.isBlank()) {
            validatePasswordStrength(initialAdminPassword);
            Admin admin = new Admin();
            admin.setName(initialAdminName != null && !initialAdminName.isBlank() ? initialAdminName.trim() : "Platform Owner");
            admin.setEmail(initialAdminEmail.trim().toLowerCase());
            admin.setPassword(passwordEncoder.encode(initialAdminPassword));
            admin.setRole("ADMIN");
            admin.setStatus("ACTIVE");
            Admin saved = adminRepository.save(admin);

            auditLogService.record(
                    saved.getId(),
                    saved.getEmail(),
                    "ADMIN_BOOTSTRAP_CREATED",
                    "ADMIN",
                    String.valueOf(saved.getId()),
                    "Initial platform administrator provisioned via environment configuration",
                    "localhost"
            );
        }
    }

    public Map<String, Object> getBootstrapStatus() {
        long count = adminRepository.count();
        boolean secretConfigured = bootstrapSecret != null && !bootstrapSecret.isBlank();
        return Map.of(
                "initialized", count > 0,
                "bootstrapEndpointEnabled", count == 0 && secretConfigured
        );
    }

    public Map<String, Object> bootstrapInitialAdmin(String secret, String name, String email, String password, String ip) {
        if (adminRepository.count() > 0) {
            throw new IllegalStateException("Platform administrator already initialized. Bootstrap is permanently disabled.");
        }
        if (bootstrapSecret == null || bootstrapSecret.isBlank()) {
            throw new SecurityException("Bootstrap secret is not configured on the server.");
        }
        if (secret == null || !MessageDigest.isEqual(
                secret.getBytes(StandardCharsets.UTF_8),
                bootstrapSecret.getBytes(StandardCharsets.UTF_8))) {
            throw new SecurityException("Invalid bootstrap secret.");
        }
        if (name == null || name.trim().length() < 2) {
            throw new IllegalArgumentException("Full name must be at least 2 characters.");
        }
        if (email == null || !email.trim().contains("@")) {
            throw new IllegalArgumentException("Valid email address is required.");
        }
        validatePasswordStrength(password);

        Admin admin = new Admin();
        admin.setName(name.trim());
        admin.setEmail(email.trim().toLowerCase());
        admin.setPassword(passwordEncoder.encode(password));
        admin.setRole("ADMIN");
        admin.setStatus("ACTIVE");
        Admin saved = adminRepository.save(admin);

        auditLogService.record(
                saved.getId(),
                saved.getEmail(),
                "ADMIN_BOOTSTRAP_CREATED",
                "ADMIN",
                String.valueOf(saved.getId()),
                "Initial administrator bootstrapped via protected setup endpoint",
                ip
        );

        String token = jwtUtil.generateAdminToken(saved.getId(), saved.getEmail());
        return Map.of("token", token, "admin", saved);
    }

    public Map<String, Object> login(String email, String password, String ip) {
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            throw new IllegalArgumentException("Email and password are required.");
        }
        Admin admin = adminRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new SecurityException("Invalid administrator credentials."));

        if (!passwordEncoder.matches(password, admin.getPassword())) {
            throw new SecurityException("Invalid administrator credentials.");
        }

        if (!"ACTIVE".equalsIgnoreCase(admin.getStatus())) {
            auditLogService.record(
                    admin.getId(),
                    admin.getEmail(),
                    "ADMIN_LOGIN_BLOCKED",
                    "ADMIN",
                    String.valueOf(admin.getId()),
                    "Blocked login attempt for inactive admin account",
                    ip
            );
            throw new IllegalStateException("Administrator account is inactive. Contact the platform owner.");
        }

        admin.setLastLoginAt(LocalDateTime.now());
        Admin updated = adminRepository.save(admin);

        auditLogService.record(
                updated.getId(),
                updated.getEmail(),
                "ADMIN_LOGIN",
                "ADMIN",
                String.valueOf(updated.getId()),
                "Administrator authenticated successfully",
                ip
        );

        String token = jwtUtil.generateAdminToken(updated.getId(), updated.getEmail());
        return Map.of("token", token, "admin", updated);
    }

    public void recordLogout(Admin admin, String ip) {
        if (admin != null) {
            auditLogService.record(
                    admin.getId(),
                    admin.getEmail(),
                    "ADMIN_LOGOUT",
                    "ADMIN",
                    String.valueOf(admin.getId()),
                    "Administrator signed out",
                    ip
            );
        }
    }

    public Map<String, Object> createInvitation(Admin creator, String targetEmail, Integer expiresInHours, String ip) {
        int ttlHours = (expiresInHours == null || expiresInHours < 1) ? 24 : Math.min(expiresInHours, 168);

        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        String rawToken = "mgadm_" + Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);

        AdminInvitation invitation = new AdminInvitation();
        invitation.setEmail(targetEmail != null && !targetEmail.isBlank() ? targetEmail.trim().toLowerCase() : null);
        invitation.setInvitationTokenHash(sha256Hex(rawToken));
        invitation.setCreatedBy(creator.getEmail());
        invitation.setExpiresAt(LocalDateTime.now().plusHours(ttlHours));
        invitation.setStatus("ACTIVE");

        AdminInvitation saved = invitationRepository.save(invitation);

        auditLogService.record(
                creator.getId(),
                creator.getEmail(),
                "ADMIN_INVITATION_CREATED",
                "ADMIN_INVITATION",
                String.valueOf(saved.getId()),
                "Generated one-time admin invitation" + (saved.getEmail() != null ? " for " + saved.getEmail() : ""),
                ip
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("invitation", saved);
        result.put("invitationToken", rawToken);
        return result;
    }

    public AdminInvitation verifyUsableInvitation(String rawToken, String email) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException("Invitation token is required.");
        }
        String hash = sha256Hex(rawToken.trim());
        AdminInvitation invitation = invitationRepository.findByInvitationTokenHash(hash)
                .orElseThrow(() -> new SecurityException("Invalid invitation token."));

        if ("REVOKED".equalsIgnoreCase(invitation.getStatus())) {
            throw new SecurityException("This invitation has been revoked.");
        }
        if ("USED".equalsIgnoreCase(invitation.getStatus()) || invitation.getUsedAt() != null) {
            throw new SecurityException("This invitation token has already been used.");
        }
        if (invitation.getExpiresAt().isBefore(LocalDateTime.now())) {
            invitation.setStatus("EXPIRED");
            invitationRepository.save(invitation);
            throw new SecurityException("This invitation token has expired.");
        }
        if (invitation.getEmail() != null && !invitation.getEmail().isBlank()
                && email != null && !email.isBlank()
                && !invitation.getEmail().equalsIgnoreCase(email.trim())) {
            throw new SecurityException("This invitation is restricted to a different email address.");
        }
        return invitation;
    }

    public Map<String, Object> signupWithInvitation(
            String rawToken,
            String name,
            String email,
            String password,
            String ip
    ) {
        if (name == null || name.trim().length() < 2) {
            throw new IllegalArgumentException("Full name must be at least 2 characters.");
        }
        if (email == null || !email.trim().contains("@")) {
            throw new IllegalArgumentException("A valid email address is required.");
        }
        validatePasswordStrength(password);

        AdminInvitation invitation = verifyUsableInvitation(rawToken, email);
        String normalizedEmail = email.trim().toLowerCase();

        if (adminRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("An administrator account with this email already exists.");
        }

        Admin admin = new Admin();
        admin.setName(name.trim());
        admin.setEmail(normalizedEmail);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setRole("ADMIN");
        admin.setStatus("ACTIVE");
        Admin saved = adminRepository.save(admin);

        invitation.setUsedAt(LocalDateTime.now());
        invitation.setStatus("USED");
        invitationRepository.save(invitation);

        auditLogService.record(
                saved.getId(),
                saved.getEmail(),
                "ADMIN_ACCOUNT_CREATED",
                "ADMIN",
                String.valueOf(saved.getId()),
                "Created admin account via invitation #" + invitation.getId() + " (issued by " + invitation.getCreatedBy() + ")",
                ip
        );

        String token = jwtUtil.generateAdminToken(saved.getId(), saved.getEmail());
        return Map.of("token", token, "admin", saved);
    }

    public List<AdminInvitation> listInvitations() {
        return invitationRepository.findAllByOrderByCreatedAtDesc();
    }

    public AdminInvitation revokeInvitation(Long invitationId, Admin actor, String ip) {
        AdminInvitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new IllegalArgumentException("Invitation not found."));
        if ("USED".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("Cannot revoke an invitation that has already been used.");
        }
        invitation.setStatus("REVOKED");
        AdminInvitation saved = invitationRepository.save(invitation);

        auditLogService.record(
                actor.getId(),
                actor.getEmail(),
                "ADMIN_INVITATION_REVOKED",
                "ADMIN_INVITATION",
                String.valueOf(saved.getId()),
                "Revoked admin invitation #" + saved.getId(),
                ip
        );
        return saved;
    }

    public List<Admin> listAdminAccounts() {
        return adminRepository.findAll();
    }

    public Admin updateAdminStatus(Long targetId, String status, Admin actor, String ip) {
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!VALID_STATUSES.contains(normalized)) {
            throw new IllegalArgumentException("Invalid status. Allowed: ACTIVE, INACTIVE");
        }
        Admin target = adminRepository.findById(targetId)
                .orElseThrow(() -> new IllegalArgumentException("Administrator account not found."));
        if (target.getId().equals(actor.getId()) && "INACTIVE".equals(normalized)) {
            throw new IllegalStateException("You cannot deactivate your own currently active administrator account.");
        }

        target.setStatus(normalized);
        Admin saved = adminRepository.save(target);

        auditLogService.record(
                actor.getId(),
                actor.getEmail(),
                "ACTIVE".equals(normalized) ? "ADMIN_ACCOUNT_ACTIVATED" : "ADMIN_ACCOUNT_DEACTIVATED",
                "ADMIN",
                String.valueOf(saved.getId()),
                "Updated administrator " + saved.getEmail() + " status to " + normalized,
                ip
        );
        return saved;
    }

    public static void validatePasswordStrength(String password) {
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters long.");
        }
        boolean hasUpper = password.chars().anyMatch(Character::isUpperCase);
        boolean hasLower = password.chars().anyMatch(Character::isLowerCase);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        if (!hasUpper || !hasLower || !hasDigit) {
            throw new IllegalArgumentException("Password must contain uppercase, lowercase, and numeric characters.");
        }
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
