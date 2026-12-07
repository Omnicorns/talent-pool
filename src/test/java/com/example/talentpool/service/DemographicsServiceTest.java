package com.example.talentpool.service;

import com.example.talentpool.domain.Candidate;
import com.example.talentpool.domain.Education;
import com.example.talentpool.domain.EducationType;
import com.example.talentpool.dto.DemographicsResponse;
import com.example.talentpool.dto.TalentProfileDetails;
import com.example.talentpool.repository.CandidateRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class DemographicsServiceTest {
    private Education edu(String level, String institution, Integer endYear, EducationType type) {
        Education e = new Education();
        e.setLevel(level); e.setInstitution(institution); e.setEndYear(endYear); e.setType(type);
        return e;
    }

    @Test
    void helpersNormalizeValues() {
        LocalDate today = LocalDate.of(2026, 12, 7);
        assertThat(DemographicsService.ageGroup(LocalDate.of(2000, 9, 4), today)).isEqualTo("25–29");
        assertThat(DemographicsService.ageGroup(LocalDate.of(2010, 1, 1), today)).isEqualTo("< 20");
        assertThat(DemographicsService.ageGroup(LocalDate.of(1980, 1, 1), today)).isEqualTo("40+");
        assertThat(DemographicsService.ageGroup(null, today)).isNull();
        assertThat(DemographicsService.normalizeGender("Male")).isEqualTo("Laki-laki");
        assertThat(DemographicsService.normalizeGender("Perempuan")).isEqualTo("Perempuan");
        assertThat(DemographicsService.normalizeGender("")).isNull();
        assertThat(DemographicsService.city("Tanjung Duren Selatan, Grogol Petamburan, Jakarta Barat, DKI Jakarta")).isEqualTo("Jakarta Barat");
        assertThat(DemographicsService.city(" ")).isNull();
        Education top = DemographicsService.highestEducation(List.of(
                edu("SMA", "SMAN 1", 2015, EducationType.FORMAL),
                edu("S1", "Universitas Indonesia", 2019, EducationType.FORMAL),
                edu("S3", "Kursus", 2020, EducationType.INFORMAL)));
        assertThat(top.getInstitution()).isEqualTo("Universitas Indonesia");
    }

    @Test
    void countsVisibleCandidates() {
        CandidateRepository repo = mock(CandidateRepository.class);
        ProfileJson json = mock(ProfileJson.class);
        Candidate a = new Candidate(), b = new Candidate(), c = new Candidate();
        a.setBirthDate(LocalDate.now().minusYears(26)); a.setProfileDetails("a");
        a.getEducations().add(edu("S1", "Universitas Indonesia", 2019, EducationType.FORMAL));
        b.setBirthDate(LocalDate.now().minusYears(22)); b.setProfileDetails("b");
        b.getEducations().add(edu("S1", "universitas  indonesia", 2021, EducationType.FORMAL));
        c.setProfileDetails("c");
        c.getEducations().add(edu("SMK", "SMKN 2", 2018, EducationType.FORMAL));
        when(repo.findAllVisibleWithEducations()).thenReturn(List.of(a, b, c));
        when(json.read(eq("a"), eq(TalentProfileDetails.class))).thenReturn(details("Laki-laki", "A, B, Jakarta Barat, DKI Jakarta"));
        when(json.read(eq("b"), eq(TalentProfileDetails.class))).thenReturn(details("Perempuan", "A, B, Bandung, Jawa Barat"));
        when(json.read(eq("c"), eq(TalentProfileDetails.class))).thenThrow(new IllegalStateException("rusak"));

        DemographicsResponse r = new DemographicsService(repo, json).demographics();
        assertThat(r.total()).isEqualTo(3);
        assertThat(r.education()).contains(new DemographicsResponse.Bucket("S1", 2), new DemographicsResponse.Bucket("SMA/SMK", 1));
        assertThat(r.university()).containsExactly(new DemographicsResponse.Bucket("Universitas Indonesia", 2));
        assertThat(r.gender()).containsExactly(new DemographicsResponse.Bucket("Laki-laki", 1), new DemographicsResponse.Bucket("Perempuan", 1),
                new DemographicsResponse.Bucket("Tidak diisi", 1));
        assertThat(r.area()).contains(new DemographicsResponse.Bucket("Jakarta Barat", 1), new DemographicsResponse.Bucket("Tidak diisi", 1));
        assertThat(r.age()).contains(new DemographicsResponse.Bucket("25–29", 1), new DemographicsResponse.Bucket("20–24", 1),
                new DemographicsResponse.Bucket("Tidak diisi", 1));
    }

    private TalentProfileDetails details(String gender, String region) {
        return new TalentProfileDetails(gender, "11470", region, null, "Instagram", "x", null, false, List.of(), List.of(),
                null, null, List.of(), false, false, false, List.of(), List.of(), List.of());
    }
}
