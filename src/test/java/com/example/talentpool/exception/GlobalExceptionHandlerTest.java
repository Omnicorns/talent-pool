package com.example.talentpool.exception;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Pesan error yang sampai ke browser harus ramah pengguna; detail teknis tidak boleh bocor. */
class GlobalExceptionHandlerTest {

    @RestController
    static class Boom {
        @GetMapping("/t/status")
        void status() {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Username atau password tidak valid");
        }

        @GetMapping("/t/iae")
        void iae() {
            throw new IllegalArgumentException("No enum constant com.example.talentpool.domain.HiringStage.FOO");
        }

        @GetMapping("/t/mail")
        void mail() {
            throw new MailDeliveryException("Email verifikasi belum bisa dikirim saat ini. Silakan coba lagi beberapa saat lagi.",
                    new RuntimeException("Mail server connection failed; SMTP host mail.sarinah.com:587"));
        }

        @GetMapping("/t/npe")
        void npe() {
            throw new NullPointerException("Cannot invoke \"String.length()\" because \"x\" is null");
        }

        @PostMapping("/t/json")
        void json(@RequestBody Map<String, Object> body) {
        }
    }

    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new Boom()).setControllerAdvice(new GlobalExceptionHandler()).build();
    }

    @Test
    void responseStatusExceptionKeepsStatusAndOwnReason() throws Exception {
        mvc.perform(get("/t/status")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Username atau password tidak valid"));
    }

    @Test
    void libraryIllegalArgumentIsHidden() throws Exception {
        mvc.perform(get("/t/iae")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(GlobalExceptionHandler.MSG_INVALID_REQUEST))
                .andExpect(jsonPath("$.message").value(not(containsString("enum"))));
    }

    @Test
    void mailFailureIsFriendlyWithoutSmtpDetails() throws Exception {
        mvc.perform(get("/t/mail")).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(not(containsString("SMTP"))))
                .andExpect(jsonPath("$.message").value(containsString("belum bisa dikirim")));
    }

    @Test
    void unexpectedErrorIsGeneric() throws Exception {
        mvc.perform(get("/t/npe")).andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value(GlobalExceptionHandler.MSG_SERVER_ERROR));
    }

    @Test
    void malformedJsonIsBadRequestNot500() throws Exception {
        mvc.perform(post("/t/json").contentType("application/json").content("{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(GlobalExceptionHandler.MSG_INVALID_REQUEST));
    }

    @Test
    void wrongMethodIs405Not500() throws Exception {
        mvc.perform(post("/t/status")).andExpect(status().isMethodNotAllowed());
    }
}
