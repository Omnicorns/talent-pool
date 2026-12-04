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
    void applicantListMarksCurrentAndPastWithdrawals() {
        JobApplicationRepository applications = mock(JobApplicationRepository.class);
        JobApplicationHistoryRepository history = mock(JobApplicationHistoryRepository.class);
        JobListingRepository jobs = mock(JobListingRepository.class);
        CandidateMapper mapper = mock(CandidateMapper.class);

        JobListing job = new JobListing();
        ReflectionTestUtils.setField(job, "id", UUID.randomUUID());
        job.setTitle("Graphic Design");
        when(jobs.existsById(job.getId())).thenReturn(true);

        Candidate nova = candidate("Nova"), rafli = candidate("Rafli"), ayu = candidate("Ayu");
        JobApplication withdrawn = app(job, nova, HiringStage.NEW_CANDIDATE, ApplicationStatus.WITHDRAWN);
        JobApplication reactivated = app(job, rafli, HiringStage.INTERVIEW, ApplicationStatus.ACTIVE);
        JobApplication clean = app(job, ayu, HiringStage.SCREENING, ApplicationStatus.ACTIVE);
        when(applications.findByJobListingId(eq(job.getId()), any())).thenReturn(new PageImpl<>(List.of(withdrawn, reactivated, clean)));

        Instant rafliWithdrew = Instant.parse("2026-11-20T03:00:00Z");
        when(history.lastWithdrawnAt(anyCollection())).thenReturn(List.<Object[]>of(new Object[]{reactivated.getId(), rafliWithdrew}));
        when(history.withdrawalCounts(anyCollection())).thenReturn(List.<Object[]>of(
                new Object[]{nova.getId(), 1L}, new Object[]{rafli.getId(), 2L}));

        var service = new JobApplicationService(applications, history, mock(CandidateRepository.class), jobs, mapper);
        List<JobApplicationResponse> rows = service.listByJob(job.getId(), PageRequest.of(0, 20)).getContent();

        // Sedang ditarik, tanpa catatan riwayat (data lama): pakai updatedAt.
        assertThat(rows.get(0).status()).isEqualTo(ApplicationStatus.WITHDRAWN);
        assertThat(rows.get(0).withdrawnAt()).isEqualTo(Instant.parse("2026-12-01T03:00:00Z"));
        assertThat(rows.get(0).candidateWithdrawals()).isEqualTo(1);
        // Pernah ditarik lalu diaktifkan lagi oleh HC.
        assertThat(rows.get(1).status()).isEqualTo(ApplicationStatus.ACTIVE);
        assertThat(rows.get(1).withdrawnAt()).isEqualTo(rafliWithdrew);
        assertThat(rows.get(1).candidateWithdrawals()).isEqualTo(2);
        // Tidak pernah ditarik.
        assertThat(rows.get(2).withdrawnAt()).isNull();
        assertThat(rows.get(2).candidateWithdrawals()).isZero();
    }
}
