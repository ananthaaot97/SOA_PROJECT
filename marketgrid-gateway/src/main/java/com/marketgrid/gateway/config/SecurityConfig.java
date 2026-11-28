package com.marketgrid.gateway.config;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.ReactiveAuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.web.server.authentication.HttpStatusServerEntryPoint;
import org.springframework.security.web.server.authorization.HttpStatusServerAccessDeniedHandler;
import org.springframework.security.config.web.server.SecurityWebFiltersOrder;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.authentication.AuthenticationWebFilter;
import org.springframework.security.web.server.authentication.ServerAuthenticationConverter;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.security.Key;
import java.util.Collections;

@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    @Value("${jwt.secret}")
    private String secret;

    private Key getSigningKey() {
        return Keys.hmacShaKeyFor(secret.getBytes());
    }

    @Bean
    public SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity http) {
        AuthenticationWebFilter jwtFilter = new AuthenticationWebFilter(new JwtAuthenticationManager());
        jwtFilter.setServerAuthenticationConverter(new JwtAuthenticationConverter());

        return http
                .csrf(csrf -> csrf.disable())
                .httpBasic(httpBasic -> httpBasic.disable())
                .formLogin(formLogin -> formLogin.disable())
                .authorizeExchange(exchanges -> exchanges
                        // Public endpoints
                        .pathMatchers(HttpMethod.POST, "/users/signup", "/users/login").permitAll()
                        .pathMatchers(HttpMethod.GET, "/products", "/products/**").permitAll()
                        .pathMatchers(HttpMethod.GET, "/users/profile/images/**", "/vendors/profile/images/**").permitAll()
                        .pathMatchers(HttpMethod.POST, "/admin/auth/login", "/admin/auth/signup", "/admin/auth/validate-invitation", "/admin/auth/bootstrap").permitAll()
                        .pathMatchers(HttpMethod.GET, "/admin/auth/bootstrap-status", "/admin/system/public-status").permitAll()

                        // Buyer-only profile endpoints
                        .pathMatchers("/users/profile", "/users/profile/image").hasAuthority("USER")

                        // Admin-restricted endpoints across services
                        .pathMatchers("/admin/**").hasAuthority("ADMIN")
                        .pathMatchers("/users/admin/**").hasAuthority("ADMIN")
                        .pathMatchers("/vendors/admin/**").hasAuthority("ADMIN")
                        .pathMatchers(HttpMethod.GET, "/orders/admin/**").hasAuthority("ADMIN")
                        .pathMatchers("/actuator/health").hasAuthority("ADMIN")
                        
                        // Product endpoints requiring VENDOR
                        .pathMatchers(HttpMethod.POST, "/products", "/products/**").hasAuthority("VENDOR")
                        .pathMatchers(HttpMethod.PUT, "/products", "/products/**").hasAuthority("VENDOR")
                        .pathMatchers(HttpMethod.DELETE, "/products", "/products/**").hasAuthority("VENDOR")
                        
                        // Vendor endpoints requiring VENDOR
                        .pathMatchers(HttpMethod.GET, "/vendors").hasAnyAuthority("ADMIN", "VENDOR")
                        .pathMatchers(HttpMethod.DELETE, "/vendors/**").hasAnyAuthority("ADMIN", "VENDOR")
                        .pathMatchers("/vendors/**").hasAuthority("VENDOR")
                        
                        // Order endpoints requiring USER
                        .pathMatchers("/orders/**").hasAuthority("USER")
                        
                        // All other endpoints (like /users/{id}) require authentication
                        .anyExchange().authenticated()
                )
                .addFilterAt(jwtFilter, SecurityWebFiltersOrder.AUTHENTICATION)
                .exceptionHandling(exceptionHandling -> exceptionHandling
                        .authenticationEntryPoint(new HttpStatusServerEntryPoint(HttpStatus.UNAUTHORIZED))
                        .accessDeniedHandler(new HttpStatusServerAccessDeniedHandler(HttpStatus.FORBIDDEN))
                )
                .build();
    }

    private class JwtAuthenticationConverter implements ServerAuthenticationConverter {
        @Override
        public Mono<Authentication> convert(ServerWebExchange exchange) {
            String authHeader = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7);
                return Mono.just(new UsernamePasswordAuthenticationToken(token, token));
            }
            return Mono.empty();
        }
    }

    private class JwtAuthenticationManager implements ReactiveAuthenticationManager {
        @Override
        public Mono<Authentication> authenticate(Authentication authentication) {
            String token = authentication.getCredentials().toString();
            try {
                Claims claims = Jwts.parserBuilder()
                        .setSigningKey(getSigningKey())
                        .build()
                        .parseClaimsJws(token)
                        .getBody();

                String email = claims.getSubject();
                String role = claims.get("role", String.class);
                
                // Explicitly mapping the role exactly to the authority string
                SimpleGrantedAuthority authority = new SimpleGrantedAuthority(role);
                UsernamePasswordAuthenticationToken auth = 
                    new UsernamePasswordAuthenticationToken(email, null, Collections.singletonList(authority));
                return Mono.just(auth);
            } catch (Exception e) {
                return Mono.error(new BadCredentialsException("Invalid token"));
            }
        }
    }
}
