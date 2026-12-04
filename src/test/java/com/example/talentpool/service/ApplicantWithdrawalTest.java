package com.example.talentpool.service;

import com.example.talentpool.domain.*;
import com.example.talentpool.dto.JobApplicationResponse;
import com.example.talentpool.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ApplicantWithdrawalTest {
    private Candidate candidate(String name) {
        Candidate c = new Candidate();
        ReflectionTestUtils.setField(c, "id", UUID.randomUUID());
        c.setFullName(name);
        return c;
    }

    private JobApplication app(JobListing job, Candidate c, HiringStage stage, ApplicationStatus status) {
        JobApplication a = new JobApplication();
        ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(a, "updatedAt", Instant.parse("2026-12-01T03:00:00Z"));
        a.setJobListing(job); a.setCandidate(c); a.setStage(stage); a.setStatus(status);
        return a;
    }

    @Test
    void onlyCurrentlyWithdrawnApplicationsCarryWithdrawnAt() {
        JobApplicationRepository applications = mock(JobApplicationRepository.class);
        JobApplicationHistoryRepository history = mock(JobApplicationHistoryRepository.class);
        JobListingRepository jobs = mock(JobListingRepository.class);

        JobListing job = new JobListing();
        ReflectionTestUtils.setField(job, "id", UUID.randomUUID());
        job.setTitle("Graphic Design");
        when(jobs.existsById(job.getId())).thenReturn(true);

        JobApplication withHistory = app(job, candidate("Nova"), HiringStage.NEW_CANDIDATE, ApplicationStatus.WITHDRAWN);
        JobApplication legacy = app(job, candidate("Dimas"), HiringStage.NEW_CANDIDATE, ApplicationStatus.WITHDRAWN);
        JobApplication reactivated = app(job, candidate("Rafli"), HiringStage.INTERVIEW, ApplicationStatus.ACTIVE);
        when(applications.findByJobListingId(eq(job.getId()), any())).thenReturn(new PageImpl<>(List.of(withHistory, legacy, reactivated)));

        Instant novaWithdrew = Instant.parse("2026-11-20T03:00:00Z");
        when(history.lastWithdrawnAt(anyCollection())).thenReturn(List.<Object[]>of(new Object[]{withHistory.getId(), novaWithdrew}));

        var service = new JobApplicationService(applications, history, mock(CandidateRepository.class), jobs, mock(CandidateMapper.class));
        List<JobApplicationResponse> rows = service.listByJob(job.getId(), PageRequest.of(0, 20)).getContent();

        assertThat(rows.get(0).withdrawnAt()).isEqualTo(novaWithdrew);
        // Data lama tanpa riwayat: pakai updatedAt.
        assertThat(rows.get(1).withdrawnAt()).isEqualTo(Instant.parse("2026-12-01T03:00:00Z"));
        // Pernah ditarik lalu aktif lagi tidak ditandai.
        assertThat(rows.get(2).withdrawnAt()).isNull();
        verify(history).lastWithdrawnAt(argThat(ids -> ids.size() == 2 && !ids.contains(reactivated.getId())));
    }
}
