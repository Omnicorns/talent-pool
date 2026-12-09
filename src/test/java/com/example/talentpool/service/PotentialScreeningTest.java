package com.example.talentpool.service;

import com.example.talentpool.domain.*;
import com.example.talentpool.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class PotentialScreeningTest {
    private final JobApplicationRepository applications = mock(JobApplicationRepository.class);
    private final JobApplicationHistoryRepository history = mock(JobApplicationHistoryRepository.class);
    private final CandidateRepository candidates = mock(CandidateRepository.class);
    private final JobApplicationService service = new JobApplicationService(
            applications, history, candidates, mock(JobListingRepository.class), mock(CandidateMapper.class));

    private JobApplication app(HiringStage stage, ApplicationStatus status) {
        JobListing job = new JobListing();
        ReflectionTestUtils.setField(job, "id", UUID.randomUUID());
        job.setTitle("Store Design");
        Candidate c = new Candidate();
        ReflectionTestUtils.setField(c, "id", UUID.randomUUID());
        c.setFullName("Nova");
        JobApplication a = new JobApplication();
        ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
        a.setJobListing(job); a.setCandidate(c); a.setStage(stage); a.setStatus(status);
        when(applications.findById(a.getId())).thenReturn(Optional.of(a));
        when(applications.save(a)).thenReturn(a);
        return a;
    }

    @Test
    void markingPotentialMovesNewApplicationToScreening() {
        JobApplication a = app(HiringStage.NEW_CANDIDATE, ApplicationStatus.ACTIVE);
        service.setPotential(a.getId(), true);
        assertThat(a.isPotential()).isTrue();
        assertThat(a.getStage()).isEqualTo(HiringStage.SCREENING);
        assertThat(a.getStatus()).isEqualTo(ApplicationStatus.ACTIVE);
        verify(history).save(argThat(h -> h.getStage() == HiringStage.SCREENING && "STAGE_CHANGED".equals(h.getEventType())));

        // Melepas tanda potensial tidak mengembalikan tahap.
        service.setPotential(a.getId(), false);
        assertThat(a.isPotential()).isFalse();
        assertThat(a.getStage()).isEqualTo(HiringStage.SCREENING);
    }

    @Test
    void laterStagesAndWithdrawnApplicationsAreNotChanged() {
        JobApplication interview = app(HiringStage.INTERVIEW, ApplicationStatus.ACTIVE);
        JobApplication withdrawn = app(HiringStage.NEW_CANDIDATE, ApplicationStatus.WITHDRAWN);
        service.setPotential(interview.getId(), true);
        service.setPotential(withdrawn.getId(), true);
        assertThat(interview.getStage()).isEqualTo(HiringStage.INTERVIEW);
        assertThat(withdrawn.getStage()).isEqualTo(HiringStage.NEW_CANDIDATE);
        verify(history, never()).save(any());
    }

    @Test
    void existingPotentialsAreBackfilled() {
        JobApplication a = app(HiringStage.NEW_CANDIDATE, ApplicationStatus.ACTIVE);
        a.setPotential(true);
        JobApplication withdrawn = app(HiringStage.NEW_CANDIDATE, ApplicationStatus.WITHDRAWN);
        withdrawn.setPotential(true);
        when(applications.findByPotentialTrueAndStage(HiringStage.NEW_CANDIDATE)).thenReturn(List.of(a, withdrawn));
        assertThat(service.promoteExistingPotentials()).isEqualTo(1);
        assertThat(a.getStage()).isEqualTo(HiringStage.SCREENING);
        assertThat(withdrawn.getStage()).isEqualTo(HiringStage.NEW_CANDIDATE);
    }
}
