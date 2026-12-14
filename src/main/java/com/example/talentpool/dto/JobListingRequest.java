package com.example.talentpool.dto;

import com.example.talentpool.domain.EmploymentType;
import com.example.talentpool.domain.JobListingStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record JobListingRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 150) String department,
        @Size(max = 150) String location,
        EmploymentType employmentType,
        String description,
        @Min(1) int openings,
        LocalDate applicationDeadline,
        @NotNull JobListingStatus status,
        /** Terbuka untuk penyandang disabilitas; null dianggap false. */
        Boolean disabilityFriendly
) {
    public JobListingRequest(String title, String department, String location, EmploymentType employmentType, String description,
                             int openings, LocalDate applicationDeadline, JobListingStatus status) {
        this(title, department, location, employmentType, description, openings, applicationDeadline, status, null);
    }
}
