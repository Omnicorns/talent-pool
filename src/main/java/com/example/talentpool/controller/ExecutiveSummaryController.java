package com.example.talentpool.controller;

import com.example.talentpool.dto.ExecutiveSummaryResponse;
import com.example.talentpool.service.ExecutiveSummaryService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/backoffice/executive-summary")
public class ExecutiveSummaryController {
    private final ExecutiveSummaryService service;
    private final com.example.talentpool.service.DemographicsService demographics;

    public ExecutiveSummaryController(ExecutiveSummaryService service, com.example.talentpool.service.DemographicsService demographics) {
        this.service = service;
        this.demographics = demographics;
    }

    /**
     * Demografi kandidat Talent Pool: pendidikan, area, usia, jenis kelamin, universitas.
     * Filter opsional: year, categories, jobStatus, jobIds, serta saring silang education, gender, age, area.
     */
    @GetMapping("/demographics")
    public com.example.talentpool.dto.DemographicsResponse demographics(
            @org.springframework.web.bind.annotation.RequestParam(required = false) Integer year,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> categories,
            @org.springframework.web.bind.annotation.RequestParam(required = false) String jobStatus,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<java.util.UUID> jobIds,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> education,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> gender,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> age,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> area,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> university
    ) {
        return demographics.demographics(new com.example.talentpool.service.DemographicsService.Filter(
                year, categories, jobStatus, jobIds, education, gender, age, area, university));
    }

    @GetMapping
    public ExecutiveSummaryResponse summary() {
        return service.summary();
    }

    /** Rekap tahunan; jobIds opsional, mis. ?year=2026&jobIds=a,b */
    @GetMapping("/annual")
    public com.example.talentpool.dto.AnnualSummaryResponse annual(
            @org.springframework.web.bind.annotation.RequestParam(required = false) Integer year,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<java.util.UUID> jobIds,
            @org.springframework.web.bind.annotation.RequestParam(required = false) java.util.List<String> categories,
            @org.springframework.web.bind.annotation.RequestParam(required = false) com.example.talentpool.domain.JobListingStatus jobStatus
    ) {
        return service.annual(year, jobIds, categories, jobStatus);
    }
}
