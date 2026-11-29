package com.marketgrid.product.controller;

import com.marketgrid.product.config.JwtUtil;
import com.marketgrid.product.entity.Product;
import com.marketgrid.product.service.ProductService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/products")
public class ProductController {

    private final ProductService productService;
    private final JwtUtil jwtUtil;
    private final RestClient vendorClient;

    @Value("${marketgrid.internal.secret:marketgrid-internal-bridge-2026}")
    private String internalSecret;

    public ProductController(ProductService productService, JwtUtil jwtUtil, RestClient.Builder restClientBuilder) {
        this.productService = productService;
        this.jwtUtil = jwtUtil;
        // Uses the same @LoadBalanced RestClient.Builder already configured
        this.vendorClient = restClientBuilder.baseUrl("http://marketgrid-vendor").build();
    }

    // Helper: get authenticated email from token and require VENDOR role
    private String getAuthenticatedEmail(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            String role = jwtUtil.getRoleFromToken(token);
            if (!"VENDOR".equalsIgnoreCase(role)) {
                throw new VendorStatusException("Vendor role required");
            }
            return jwtUtil.getEmailFromToken(token);
        }
        throw new SecurityException("No valid token found");
    }

    private static class VendorStatusException extends RuntimeException {
        VendorStatusException(String message) {
            super(message);
        }
    }

    // Helper: fetch the vendor record for the authenticated email and enforce APPROVED status
    @SuppressWarnings("unchecked")
    private Long getVendorIdForEmail(String email, String authHeader) {
        Map<String, Object> vendor;
        try {
            vendor = vendorClient.get()
                    .uri("/vendors/by-email?email={email}", email)
                    .header(HttpHeaders.AUTHORIZATION, authHeader)
                    .retrieve()
                    .body(Map.class);
        } catch (Exception e) {
            throw new RuntimeException("Could not verify vendor identity");
        }
        if (vendor == null || !vendor.containsKey("id")) {
            throw new RuntimeException("No vendor profile found for this account");
        }
        Object statusObj = vendor.get("status");
        if (statusObj != null && !"APPROVED".equalsIgnoreCase(statusObj.toString())) {
            throw new VendorStatusException(
                    "Vendor account is " + statusObj.toString().toUpperCase()
                            + ". Only APPROVED vendors can manage products."
            );
        }
        return Long.valueOf(vendor.get("id").toString());
    }

    @PostMapping
    public ResponseEntity<?> createProduct(@RequestBody Product product, HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);
            Long myVendorId = getVendorIdForEmail(email, request.getHeader(HttpHeaders.AUTHORIZATION));

            // Force vendorId to authenticated vendor's id
            product.setVendorId(myVendorId);

            return ResponseEntity.ok(productService.createProduct(product));
        } catch (VendorStatusException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getProduct(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(productService.getProductById(id));
        } catch (Exception e) {
            if ("Product not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public List<Product> getAllProducts() {
        return productService.getAllProducts();
    }

    @GetMapping("/vendor/{vendorId}")
    public ResponseEntity<?> getProductsByVendor(@PathVariable Long vendorId, HttpServletRequest request) {
        try {
            String header = request.getHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No valid token found"));
            }
            String token = header.substring(7);
            String role = jwtUtil.getRoleFromToken(token);
            if (!"ADMIN".equalsIgnoreCase(role)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            return ResponseEntity.ok(productService.getProductsByVendorId(vendorId));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody Product product, HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);
            Long myVendorId = getVendorIdForEmail(email, request.getHeader(HttpHeaders.AUTHORIZATION));

            Product existing = productService.getProductById(id);
            if (!existing.getVendorId().equals(myVendorId)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            return ResponseEntity.ok(productService.updateProduct(id, product));
        } catch (VendorStatusException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteProduct(@PathVariable Long id, HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);
            Long myVendorId = getVendorIdForEmail(email, request.getHeader(HttpHeaders.AUTHORIZATION));

            Product existing = productService.getProductById(id);
            if (!existing.getVendorId().equals(myVendorId)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            productService.deleteProduct(id);
            return ResponseEntity.ok(Map.of("message", "Product deleted"));
        } catch (VendorStatusException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}/stock")
    public ResponseEntity<?> reduceStock(@PathVariable Long id, @RequestBody Map<String, Integer> body, HttpServletRequest request) {
        try {
            // 1. Check if this is an authenticated internal call from Order Service
            String internalHeader = request.getHeader("X-Internal-Service");
            String providedSecret = request.getHeader("X-Internal-Secret");
            boolean validInternal = "order-service".equals(internalHeader)
                    && providedSecret != null
                    && MessageDigest.isEqual(
                            providedSecret.getBytes(StandardCharsets.UTF_8),
                            internalSecret.getBytes(StandardCharsets.UTF_8));

            if (!validInternal) {
                // 2. If not internal, enforce vendor ownership & approval status
                String email = getAuthenticatedEmail(request);
                Long myVendorId = getVendorIdForEmail(email, request.getHeader(HttpHeaders.AUTHORIZATION));

                Product existing = productService.getProductById(id);
                if (!existing.getVendorId().equals(myVendorId)) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
                }
            }

            if (body == null || body.get("quantity") == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Stock reduction quantity is required"));
            }
            int quantityToReduce = body.get("quantity");
            return ResponseEntity.ok(productService.reduceStock(id, quantityToReduce));
        } catch (VendorStatusException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            if ("Access denied".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
