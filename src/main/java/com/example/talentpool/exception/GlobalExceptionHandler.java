package com.example.talentpool.exception;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Semua error API dikembalikan sebagai {@link ApiError} dengan pesan yang ramah pengguna.
 * Detail teknis (stack trace, nama class, konfigurasi server, pesan library) hanya masuk ke log,
 * tidak pernah dikirim ke browser.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    static final String MSG_INVALID_REQUEST = "Data yang dikirim tidak lengkap atau tidak valid. Periksa kembali isian Anda.";
    static final String MSG_SERVER_ERROR = "Maaf, terjadi kendala pada sistem. Silakan coba lagi beberapa saat lagi.";

    @ExceptionHandler(ResourceNotFoundException.class)
    ResponseEntity<ApiError> notFound(ResourceNotFoundException ex, HttpServletRequest request) {
        return build(HttpStatus.NOT_FOUND, ex.getMessage(), request, null);
    }

    @ExceptionHandler(BadRequestException.class)
    ResponseEntity<ApiError> badRequest(BadRequestException ex, HttpServletRequest request) {
        return build(HttpStatus.BAD_REQUEST, ex.getMessage(), request, null);
    }

    /** IllegalArgumentException biasanya berasal dari library (UUID, enum, parsing) dan pesannya teknis. */
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<ApiError> illegalArgument(IllegalArgumentException ex, HttpServletRequest request) {
        log.warn("Permintaan tidak valid: {} {} — {}", request.getMethod(), request.getRequestURI(), ex.getMessage());
        return build(HttpStatus.BAD_REQUEST, MSG_INVALID_REQUEST, request, null);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> validation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> fields = new LinkedHashMap<>();
        ex.getBindingResult().getAllErrors().forEach(error -> {
            String name = error instanceof FieldError fieldError ? fieldError.getField() : error.getObjectName();
            fields.putIfAbsent(name, error.getDefaultMessage());
        });
        log.info("Validasi gagal: {} {} — {}", request.getMethod(), request.getRequestURI(), fields.keySet());
        return build(HttpStatus.UNPROCESSABLE_ENTITY,
                "Ada isian yang belum lengkap atau formatnya belum sesuai. Periksa kembali data Anda.", request, fields);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ApiError> uploadTooLarge(MaxUploadSizeExceededException ex, HttpServletRequest request) {
        return build(HttpStatus.PAYLOAD_TOO_LARGE,
                "Ukuran file terlalu besar. Perkecil ukuran file lalu coba unggah lagi.", request, null);
    }

    @ExceptionHandler(MultipartException.class)
    ResponseEntity<ApiError> multipart(MultipartException ex, HttpServletRequest request) {
        log.warn("Upload gagal dibaca: {} {} — {}", request.getMethod(), request.getRequestURI(), ex.getMessage());
        return build(HttpStatus.BAD_REQUEST, "File belum berhasil diunggah. Silakan coba lagi.", request, null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> conflict(DataIntegrityViolationException ex, HttpServletRequest request) {
        log.warn("Data bentrok: {} {} — {}", request.getMethod(), request.getRequestURI(), ex.getMostSpecificCause().getMessage());
        return build(HttpStatus.CONFLICT,
                "Data yang sama sudah terdaftar. Periksa kembali isian Anda.", request, null);
    }

    @ExceptionHandler(EmailNotVerifiedException.class)
    ResponseEntity<ApiError> emailNotVerified(EmailNotVerifiedException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).contentType(MediaType.APPLICATION_JSON).body(new ApiError(
                Instant.now(), HttpStatus.FORBIDDEN.value(), HttpStatus.FORBIDDEN.getReasonPhrase(), ex.getMessage(),
                request.getRequestURI(), null, "EMAIL_NOT_VERIFIED"
        ));
    }

    /** Pesan MailDeliveryException sudah ramah pengguna; penyebab teknis (SMTP) hanya di log. */
    @ExceptionHandler(MailDeliveryException.class)
    ResponseEntity<ApiError> mailDelivery(MailDeliveryException ex, HttpServletRequest request) {
        log.warn("Email gagal dikirim: {} {} — {}", request.getMethod(), request.getRequestURI(),
                ex.getCause() != null ? ex.getCause().getMessage() : ex.getMessage());
        return build(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), request, null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiError> accessDenied(AccessDeniedException ex, HttpServletRequest request) {
        return build(HttpStatus.FORBIDDEN, "Anda tidak memiliki akses ke halaman atau data ini.", request, null);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<ApiError> unreadable(Exception ex, HttpServletRequest request) {
        log.warn("Permintaan tidak dapat dibaca: {} {} — {}", request.getMethod(), request.getRequestURI(), ex.getMessage());
        return build(HttpStatus.BAD_REQUEST, MSG_INVALID_REQUEST, request, null);
    }

    /**
     * ResponseStatusException dan error bawaan Spring MVC (404 resource, 405 method, parameter kurang, dst).
     * Sebelumnya semuanya jatuh ke handler umum dan menjadi 500.
     */
    @ExceptionHandler({ErrorResponseException.class, ServletException.class})
    ResponseEntity<ApiError> framework(Exception ex, HttpServletRequest request) {
        if (!(ex instanceof ErrorResponse errorResponse)) {
            return generic(ex, request);
        }
        HttpStatusCode code = errorResponse.getStatusCode();
        HttpStatus status = HttpStatus.resolve(code.value());
        if (status == null) status = HttpStatus.INTERNAL_SERVER_ERROR;
        String message;
        if (ex instanceof ResponseStatusException rse && rse.getReason() != null && !rse.getReason().isBlank()
                && status.is4xxClientError()) {
            message = rse.getReason();   // pesan buatan kita sendiri, mis. login back office
        } else {
            message = friendly(status);
        }
        if (status.is5xxServerError()) {
            log.error("Request gagal: {} {}", request.getMethod(), request.getRequestURI(), ex);
        }
        return build(status, message, request, null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> generic(Exception ex, HttpServletRequest request) {
        log.error("Unhandled request failure: {} {}", request.getMethod(), request.getRequestURI(), ex);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, MSG_SERVER_ERROR, request, null);
    }

    static String friendly(HttpStatus status) {
        return switch (status) {
            case BAD_REQUEST -> MSG_INVALID_REQUEST;
            case UNAUTHORIZED -> "Sesi Anda telah berakhir. Silakan masuk kembali.";
            case FORBIDDEN -> "Anda tidak memiliki akses ke halaman atau data ini.";
            case NOT_FOUND -> "Data atau halaman yang Anda cari tidak ditemukan.";
            case METHOD_NOT_ALLOWED, UNSUPPORTED_MEDIA_TYPE, NOT_ACCEPTABLE -> "Permintaan tidak dapat diproses. Muat ulang halaman lalu coba lagi.";
            case PAYLOAD_TOO_LARGE -> "Ukuran file terlalu besar. Perkecil ukuran file lalu coba unggah lagi.";
            case TOO_MANY_REQUESTS -> "Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.";
            case SERVICE_UNAVAILABLE -> "Layanan sedang sibuk. Silakan coba lagi beberapa saat lagi.";
            default -> status.is4xxClientError() ? MSG_INVALID_REQUEST : MSG_SERVER_ERROR;
        };
    }

    private ResponseEntity<ApiError> build(
            HttpStatus status, String message, HttpServletRequest request, Map<String, String> validationErrors
    ) {
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(new ApiError(
                Instant.now(), status.value(), status.getReasonPhrase(), message,
                request.getRequestURI(), validationErrors
        ));
    }
}
