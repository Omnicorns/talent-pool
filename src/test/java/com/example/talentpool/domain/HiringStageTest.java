package com.example.talentpool.domain;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class HiringStageTest {
    @Test
    void assessmentSitsBetweenScreeningAndInterview() {
        assertThat(HiringStage.fromValue("assessment")).isEqualTo(HiringStage.ASSESSMENT);
        assertThat(HiringStage.fromValue("Assessment ")).isEqualTo(HiringStage.ASSESSMENT);
        assertThat(HiringStage.ASSESSMENT.ordinal()).isGreaterThan(HiringStage.SCREENING.ordinal());
        assertThat(HiringStage.ASSESSMENT.ordinal()).isLessThan(HiringStage.INTERVIEW.ordinal());
    }
}
