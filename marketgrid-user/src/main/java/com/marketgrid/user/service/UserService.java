package com.marketgrid.user.service;

import com.marketgrid.user.config.JwtUtil;
import com.marketgrid.user.entity.User;
import com.marketgrid.user.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
public class UserService {

    private static final Set<String> VALID_STATUSES = Set.of("ACTIVE", "SUSPENDED", "INACTIVE");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    private static final Set<String> VALID_SIGNUP_ROLES = Set.of("USER", "VENDOR");

    public User signup(User user) {
        if (user == null || user.getName() == null || user.getName().trim().length() < 2) {
            throw new IllegalArgumentException("Full name must be at least 2 characters.");
        }
        String email = user.getEmail() != null ? user.getEmail().trim() : "";
        if (email.isBlank() || !email.contains("@")) {
            throw new IllegalArgumentException("A valid email address is required.");
        }
        if (user.getPassword() == null || user.getPassword().length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters long.");
        }
        if (userRepository.existsByEmail(email)) {
            throw new RuntimeException("Email already exists");
        }
        String role = user.getRole() != null && !user.getRole().isBlank()
                ? user.getRole().trim().toUpperCase()
                : "USER";
        if ("ADMIN".equals(role)) {
            throw new RuntimeException("Admin registration is not allowed");
        }
        if (!VALID_SIGNUP_ROLES.contains(role)) {
            throw new IllegalArgumentException("Invalid account role. Allowed roles: USER, VENDOR");
        }
        user.setName(user.getName().trim());
        user.setEmail(email);
        user.setRole(role);
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        user.setStatus("ACTIVE");
        user.setCreatedAt(LocalDateTime.now());
        return userRepository.save(user);
    }

    public String login(String email, String password) {
        Optional<User> userOpt = userRepository.findByEmail(email);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            if (passwordEncoder.matches(password, user.getPassword())) {
                String currentStatus = user.getStatus() == null ? "ACTIVE" : user.getStatus().toUpperCase();
                if ("SUSPENDED".equals(currentStatus)) {
                    throw new RuntimeException("Your account has been suspended by an administrator");
                }
                if ("INACTIVE".equals(currentStatus)) {
                    throw new RuntimeException("Your account is inactive. Please contact support");
                }
                return jwtUtil.generateToken(user.getEmail(), user.getRole());
            }
        }
        throw new RuntimeException("Invalid credentials");
    }

    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public User getUserById(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
    }

    public User updateUserStatus(Long id, String status) {
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!VALID_STATUSES.contains(normalized)) {
            throw new RuntimeException("Invalid status. Allowed values: ACTIVE, SUSPENDED, INACTIVE");
        }
        User user = getUserById(id);
        user.setStatus(normalized);
        return userRepository.save(user);
    }

    public User updateProfileName(String email, String name) {
        if (name == null || name.trim().length() < 2 || name.trim().length() > 100) {
            throw new IllegalArgumentException("Full name must be between 2 and 100 characters.");
        }
        User user = getUserByEmail(email);
        user.setName(name.trim());
        return userRepository.save(user);
    }

    public User updateProfileImageUrl(String email, String profileImageUrl) {
        User user = getUserByEmail(email);
        user.setProfileImageUrl(profileImageUrl);
        return userRepository.save(user);
    }
}
