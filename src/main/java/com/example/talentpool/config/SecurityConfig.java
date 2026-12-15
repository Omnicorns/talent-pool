package com.example.talentpool.config;

import org.springframework.boot.security.autoconfigure.web.servlet.PathRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthenticationConverter talentJwtAuthenticationConverter
    ) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(PathRequest.toStaticResources().atCommonLocations()).permitAll()

                        .requestMatchers(
                                "/",
                                "/index.html",
                                "/assets/**",
                                "/images/**",
                                "/talent",
                                "/talent/",
                                "/talent/**",
                                "/favicon.ico",
                                "/*.js",
                                "/*.css",
                                "/*.png",
                                "/*.jpg",
                                "/*.jpeg",
                                "/*.svg",
                                "/*.ico",
                                "/*.webmanifest"
                        ).permitAll()

                        .requestMatchers("/admin", "/admin/**", "/backoffice", "/backoffice/**").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/public/talents").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/job-listings", "/api/public/job-listings/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/site", "/api/public/site/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/public/postal-codes").permitAll()
                        // Berhenti berlangganan email lowongan (token acak di tautan email)
                        .requestMatchers(HttpMethod.GET, "/api/public/job-alerts/unsubscribe").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/public/job-alerts/unsubscribe").permitAll()

                        .requestMatchers(HttpMethod.POST,
                                "/api/talent/auth/register",
                                "/api/talent/auth/login",
                                "/api/talent/auth/forgot-password",
                                "/api/talent/auth/reset-password",
                                "/api/talent/auth/verify-email",
                                "/api/talent/auth/resend-verification"
                        ).permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/backoffice/auth/login").permitAll()

                        .requestMatchers("/api/talent/**").hasRole("TALENT")

                        // Ringkasan eksekutif: satu-satunya endpoint backoffice untuk akun VIEWER.
                        .requestMatchers(HttpMethod.GET, "/api/backoffice/executive-summary", "/api/backoffice/executive-summary/annual", "/api/backoffice/executive-summary/demographics")
                        .hasAnyRole("ADMIN", "RECRUITER", "VIEWER")

                        .requestMatchers("/api/backoffice/**")
                        .hasAnyRole("ADMIN", "RECRUITER")

                        // Default-deny untuk seluruh API: endpoint baru di bawah /api tidak
                        // terbuka sampai diberi aturan eksplisit di atas.
                        .requestMatchers("/api/**").denyAll()

                        // Sisanya hanya halaman SPA dan file statis frontend (rute Angular,
                        // font, data/*.json, dsb.) yang memang publik.
                        .anyRequest().permitAll()
                )
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt ->
                        jwt.jwtAuthenticationConverter(talentJwtAuthenticationConverter)
                ))
                .build();
    }

    @Bean
    JwtAuthenticationConverter talentJwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            String role = jwt.getClaimAsString("role");
            if (role == null || role.isBlank()) {
                return List.of();
            }
            return List.of(new SimpleGrantedAuthority("ROLE_" + role));
        });
        return converter;
    }

    @Bean
    UserDetailsService userDetailsService(
            SecurityProperties properties,
            PasswordEncoder encoder
    ) {
        var admin = User.withUsername(properties.adminUsername())
                .password(encoder.encode(properties.adminPassword()))
                .roles("ADMIN")
                .build();

        var recruiter = User.withUsername(properties.recruiterUsername())
                .password(encoder.encode(properties.recruiterPassword()))
                .roles("RECRUITER")
                .build();

        var manager = new InMemoryUserDetailsManager(admin, recruiter);
        String viewerUser = properties.viewerUsername();
        String viewerPass = properties.viewerPassword();
        if (viewerUser != null && !viewerUser.isBlank() && viewerPass != null && !viewerPass.isBlank()) {
            if (viewerPass.length() < 12) {
                throw new IllegalStateException("VIEWER_PASSWORD minimal 12 karakter");
            }
            manager.createUser(User.withUsername(viewerUser)
                    .password(encoder.encode(viewerPass))
                    .roles("VIEWER")
                    .build());
        }
        return manager;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(CorsProperties properties) {
        CorsConfiguration configuration = new CorsConfiguration();
        List<String> allowedOrigins = new ArrayList<>();
        if (properties.allowedOrigins() != null) {
            allowedOrigins.addAll(properties.allowedOrigins());
        }
        for (String origin : List.of("https://career.sarinah.com", "https://satudata.sarinah.com")) {
            if (!allowedOrigins.contains(origin)) {
                allowedOrigins.add(origin);
            }
        }

        configuration.setAllowedOrigins(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        configuration.setExposedHeaders(List.of("Content-Disposition"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        // CORS hanya berlaku untuk API. Static asset JS/CSS/image tidak perlu
        // diperiksa CORS karena dilayani same-origin melalui reverse proxy.
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }
}
