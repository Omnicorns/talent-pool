package com.example.talentpool.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.regex.Pattern;

/**
 * Header cache untuk file statis frontend (di luar /api).
 *
 * <ul>
 *   <li><b>File build ber-hash</b> (mis. {@code main.3f9a1c2b4d5e6f70.js}, {@code livvic-latin-400-normal.5b40a045905430bd.woff2}):
 *       nama file berubah setiap isinya berubah, jadi aman di-cache 1 tahun ({@code immutable}).</li>
 *   <li><b>Gambar/ikon tanpa hash</b> ({@code /assets/**}, {@code /images/**}, favicon, manifest) dan
 *       <b>index.html / rute aplikasi</b>: {@code no-cache} = boleh disimpan browser, tapi selalu dicek ulang
 *       ke server (Last-Modified → 304 bila tidak berubah). Begitu file diganti (deploy baru), browser langsung
 *       mendapat versi baru tanpa perlu hard refresh.</li>
 * </ul>
 * Gambar banner yang diunggah lewat back office diatur di {@code PublicSiteController} (URL ber-versi).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class StaticAssetCacheFilter extends OncePerRequestFilter {

    static final String IMMUTABLE = "public, max-age=31536000, immutable";
    static final String REVALIDATE = "no-cache";

    /** Nama file hasil build Angular (outputHashing: all): name.<hash 16 hex>.ext */
    private static final Pattern HASHED = Pattern.compile(
            ".*\\.[0-9a-fA-F]{16}\\.(js|mjs|css|woff2?|ttf|otf|eot|svg|png|jpe?g|webp|gif|ico)$");

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String method = request.getMethod();
        if (!"GET".equals(method) && !"HEAD".equals(method)) return true;
        String uri = request.getRequestURI();
        return uri.contains("/api/") || uri.contains("/actuator");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader(HttpHeaders.CACHE_CONTROL, cacheControlFor(request.getRequestURI()));
        chain.doFilter(request, response);
    }

    static String cacheControlFor(String uri) {
        return HASHED.matcher(uri).matches() ? IMMUTABLE : REVALIDATE;
    }
}
