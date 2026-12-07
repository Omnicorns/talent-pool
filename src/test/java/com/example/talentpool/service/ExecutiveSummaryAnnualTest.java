package com.example.talentpool.service;

import com.example.talentpool.domain.*;
import com.example.talentpool.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ExecutiveSummaryAnnualTest {
    private JobListing job(String title, JobListingStatus status, int openings, String createdAt) {
        JobListing j = new JobListing();
        ReflectionTestUtils.setField(j, "id", UUID.randomUUID());
        j.setTitle(title); j.setStatus(status); j.setOpenings(openings);
        ReflectionTestUtils.setField(j, "createdAt", Instant.parse(createdAt));
        return j;
    }

    private JobApplication app(JobListing job, Candidate c, HiringStage stage, String appliedAt) {
        JobApplication a = new JobApplication();
        a.setJobListing(job); a.setCandidate(c); a.setStage(stage);
        ReflectionTestUtils.setField(a, "appliedAt", Instant.parse(appliedAt));
        return a;
    }

    private Candidate candidate() {
        Candidate c = new Candidate();
        ReflectionTestUtils.setField(c, "id", UUID.randomUUID());
        return c;
    }

    @Test
    void annualCountsYearAndRespectsJobFilter() {
        CandidateRepository candidates = mock(CandidateRepository.class);
        JobApplicationRepository applications = mock(JobApplicationRepository.class);
        RecruitmentSettingRepository settings = mock(RecruitmentSettingRepository.class);
        JobListingRepository jobs = mock(JobListingRepository.class);
        when(settings.findById(any())).thenReturn(Optional.empty());

        int year = java.time.Year.now(java.time.ZoneId.of("Asia/Jakarta")).getValue();
        JobListing dev = job("IT Developer", JobListingStatus.PUBLISHED, 2, year + "-02-10T03:00:00Z");
        JobListing tax = job("Tax Management", JobListingStatus.CLOSED, 1, year + "-03-10T03:00:00Z");
        JobListing draft = job("Draft", JobListingStatus.DRAFT, 5, year + "-03-11T03:00:00Z");
        when(jobs.findAll()).thenReturn(List.of(dev, tax, draft));
        when(jobs.findFirstCreatedAt()).thenReturn(Instant.parse((year - 1) + "-06-01T00:00:00Z"));
        when(candidates.findFirstCreatedAt()).thenReturn(null);
        when(candidates.findCreatedAtBetween(any(), any())).thenReturn(List.of(
                Instant.parse(year + "-01-15T03:00:00Z"), Instant.parse(year + "-03-01T03:00:00Z"), Instant.parse(year + "-03-02T03:00:00Z")));
        Candidate rina = candidate(), dimas = candidate();
        when(applications.findAppliedBetween(any(), any())).thenReturn(List.of(
                app(dev, rina, HiringStage.HIRED, year + "-03-05T03:00:00Z"),
                app(tax, rina, HiringStage.SCREENING, year + "-03-06T03:00:00Z"),
                app(dev, dimas, HiringStage.INTERVIEW, year + "-04-01T03:00:00Z")));

        JobApplicationHistoryRepository history = mock(JobApplicationHistoryRepository.class);
        when(history.findChangedBetween(any(), any())).thenReturn(List.of());
        var service = new ExecutiveSummaryService(candidates, applications, settings, mock(InterviewService.class), jobs, history);
        var all = service.annual(year, null);
        assertThat(all.years()).containsExactly(year, year - 1);
        assertThat(all.jobs()).extracting(j -> j.title()).containsExactly("IT Developer", "Tax Management");
        assertThat(all.talentPoolCandidates()).isEqualTo(3);
        assertThat(all.openJobs()).isEqualTo(2);
        assertThat(all.openPositions()).isEqualTo(3);
        assertThat(all.applicants()).isEqualTo(2);
        assertThat(all.applications()).isEqualTo(3);
        assertThat(all.hired()).isEqualTo(1);
        assertThat(all.monthly().get(2).candidates()).isEqualTo(2);
        assertThat(all.monthly().get(2).applications()).isEqualTo(2);

        var onlyDev = service.annual(year, List.of(dev.getId()));
        assertThat(onlyDev.openJobs()).isEqualTo(1);
        assertThat(onlyDev.openPositions()).isEqualTo(2);
        assertThat(onlyDev.applications()).isEqualTo(2);
        assertThat(onlyDev.applicants()).isEqualTo(2);
        assertThat(onlyDev.talentPoolCandidates()).isEqualTo(3);
    }

    private JobApplicationHistory move(JobApplication app, HiringStage stage, String at) {
        JobApplicationHistory h = new JobApplicationHistory();
        h.setApplication(app); h.setStage(stage);
        ReflectionTestUtils.setField(h, "changedAt", Instant.parse(at));
        return h;
    }

    @Test
    void annualFiltersByCategoryAndStatusAndCountsStageMoves() {
        CandidateRepository candidates = mock(CandidateRepository.class);
        JobApplicationRepository applications = mock(JobApplicationRepository.class);
        RecruitmentSettingRepository settings = mock(RecruitmentSettingRepository.class);
        JobListingRepository jobs = mock(JobListingRepository.class);
        JobApplicationHistoryRepository history = mock(JobApplicationHistoryRepository.class);
        when(settings.findById(any())).thenReturn(Optional.empty());

        int year = java.time.Year.now(java.time.ZoneId.of("Asia/Jakarta")).getValue();
        JobListing dev = job("IT Developer", JobListingStatus.PUBLISHED, 2, year + "-02-10T03:00:00Z");
        dev.setDepartment("Technology");
        JobListing tax = job("Tax Management", JobListingStatus.CLOSED, 1, year + "-03-10T03:00:00Z");
        tax.setDepartment("Finance");
        when(jobs.findAll()).thenReturn(List.of(dev, tax));
        when(candidates.findCreatedAtBetween(any(), any())).thenReturn(List.of());
        Candidate rina = candidate(), dimas = candidate();
        JobApplication hired = app(dev, rina, HiringStage.HIRED, year + "-03-05T03:00:00Z");
        ReflectionTestUtils.setField(hired, "id", UUID.randomUUID());
        JobApplication withdrawn = app(tax, dimas, HiringStage.NEW_CANDIDATE, year + "-03-06T03:00:00Z");
        ReflectionTestUtils.setField(withdrawn, "id", UUID.randomUUID());
        withdrawn.setStatus(ApplicationStatus.WITHDRAWN);
        when(applications.findAppliedBetween(any(), any())).thenReturn(List.of(hired, withdrawn));
        when(history.findChangedBetween(any(), any())).thenReturn(List.of(
                move(hired, HiringStage.INTERVIEW, year + "-04-02T03:00:00Z"),
                move(hired, HiringStage.INTERVIEW, year + "-04-09T03:00:00Z"), // dijadwal ulang: tetap dihitung sekali
                move(hired, HiringStage.HIRED, year + "-05-20T03:00:00Z"),
                move(withdrawn, HiringStage.SCREENING, year + "-04-03T03:00:00Z")));

        var service = new ExecutiveSummaryService(candidates, applications, settings, mock(InterviewService.class), jobs, history);
        var all = service.annual(year, null, null, null);
        assertThat(all.categories()).containsExactly("Finance", "Technology");
        assertThat(all.stageTotals().get("HIRED")).isEqualTo(1);
        assertThat(all.stageTotals().get("WITHDRAWN")).isEqualTo(1);
        assertThat(all.stageTotals().keySet()).first().isEqualTo("NEW_CANDIDATE");
        assertThat(all.monthly().get(3).interview()).isEqualTo(1);
        assertThat(all.monthly().get(3).screening()).isEqualTo(1);
        assertThat(all.monthly().get(4).hired()).isEqualTo(1);

        var tech = service.annual(year, null, List.of("technology"), null);
        assertThat(tech.openJobs()).isEqualTo(1);
        assertThat(tech.applications()).isEqualTo(1);
        assertThat(tech.monthly().get(3).screening()).isZero();
        assertThat(tech.categories()).containsExactly("Finance", "Technology");

        var closed = service.annual(year, null, null, JobListingStatus.CLOSED);
        assertThat(closed.openJobs()).isEqualTo(1);
        assertThat(closed.openPositions()).isEqualTo(1);
        assertThat(closed.stageTotals().get("WITHDRAWN")).isEqualTo(1);
        assertThat(closed.stageTotals().get("HIRED")).isZero();
    }
}
