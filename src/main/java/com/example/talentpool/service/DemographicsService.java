package com.example.talentpool.service;

import com.example.talentpool.domain.Candidate;
import com.example.talentpool.domain.Education;
import com.example.talentpool.domain.EducationType;
import com.example.talentpool.dto.DemographicsResponse;
import com.example.talentpool.dto.DemographicsResponse.Bucket;
import com.example.talentpool.dto.TalentProfileDetails;
import com.example.talentpool.repository.CandidateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;

/**
 * Demografi kandidat Talent Pool: pendidikan terakhir, area (kota/kabupaten KTP), kelompok usia, jenis kelamin,
 * dan universitas. Hanya kandidat yang tampil di back office (email terverifikasi dan data sudah lengkap).
 */
@Service
public class DemographicsService {
    static final String EMPTY = "Tidak diisi";
    static final String OTHER = "Lainnya";
    static final List<String> LEVELS = List.of("SMA/SMK", "D1", "D2", "D3", "D4", "S1", "S2", "S3");
    static final List<String> AGE_GROUPS = List.of("< 20", "20–24", "25–29", "30–34", "35–39", "40+");
    private static final int TOP_AREAS = 8;
    private static final int TOP_UNIVERSITIES = 10;

    private final CandidateRepository candidates;
    private final ProfileJson json;

    public DemographicsService(CandidateRepository candidates, ProfileJson json) {
        this.candidates = candidates;
        this.json = json;
    }

    @Transactional(readOnly = true)
    public DemographicsResponse demographics() {
        List<Candidate> all = candidates.findAllVisibleWithEducations();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Jakarta"));

        Map<String, Long> education = new LinkedHashMap<>();
        LEVELS.forEach(l -> education.put(l, 0L));
        Map<String, Long> age = new LinkedHashMap<>();
        AGE_GROUPS.forEach(g -> age.put(g, 0L));
        Map<String, Long> gender = new LinkedHashMap<>();
        gender.put("Laki-laki", 0L);
        gender.put("Perempuan", 0L);
        Map<String, Long> area = new HashMap<>();
        Map<String, Long> university = new HashMap<>();
        Map<String, String> universityNames = new HashMap<>();
        long noEducation = 0, noAge = 0, noGender = 0, noArea = 0;

        for (Candidate c : all) {
            Education top = highestEducation(c.getEducations());
            if (top == null) noEducation++;
            else {
                education.merge(normalizeLevel(top.getLevel()), 1L, Long::sum);
                if (levelRank(top.getLevel()) > 0 && top.getInstitution() != null && !top.getInstitution().isBlank()) {
                    String name = top.getInstitution().trim().replaceAll("\\s+", " ");
                    String key = name.toLowerCase(Locale.ROOT);
                    universityNames.putIfAbsent(key, name);
                    university.merge(key, 1L, Long::sum);
                }
            }

            String group = ageGroup(c.getBirthDate(), today);
            if (group == null) noAge++; else age.merge(group, 1L, Long::sum);

            TalentProfileDetails details = details(c);
            String g = normalizeGender(details == null ? null : details.gender());
            if (g == null) noGender++; else gender.merge(g, 1L, Long::sum);

            String city = city(details == null ? null : details.region());
            if (city == null) noArea++; else area.merge(city, 1L, Long::sum);
        }

        return new DemographicsResponse(
                all.size(),
                withEmpty(toBuckets(education), noEducation),
                withEmpty(top(area, TOP_AREAS, Function.identity()), noArea),
                withEmpty(toBuckets(age), noAge),
                withEmpty(toBuckets(gender), noGender),
                top(university, TOP_UNIVERSITIES, universityNames::get)
        );
    }

    /** Pendidikan formal dengan jenjang tertinggi; bila sama, yang tahun lulusnya paling akhir. */
    static Education highestEducation(Collection<Education> educations) {
        if (educations == null) return null;
        return educations.stream()
                .filter(e -> e.getType() != EducationType.INFORMAL && levelRank(e.getLevel()) >= 0)
                .max(Comparator.comparingInt((Education e) -> levelRank(e.getLevel()))
                        .thenComparing(e -> e.getEndYear() == null ? 0 : e.getEndYear()))
                .orElse(null);
    }

    static int levelRank(String level) {
        return LEVELS.indexOf(normalizeLevel(level));
    }

    static String normalizeLevel(String level) {
        if (level == null) return "";
        String l = level.trim().toUpperCase(Locale.ROOT);
        if (l.startsWith("SMA") || l.startsWith("SMK") || l.equals("SLTA")) return "SMA/SMK";
        return l;
    }

    static String ageGroup(LocalDate birthDate, LocalDate today) {
        if (birthDate == null || birthDate.isAfter(today)) return null;
        int years = Period.between(birthDate, today).getYears();
        if (years < 20) return "< 20";
        if (years < 25) return "20–24";
        if (years < 30) return "25–29";
        if (years < 35) return "30–34";
        if (years < 40) return "35–39";
        return "40+";
    }

    static String normalizeGender(String value) {
        if (value == null || value.isBlank()) return null;
        String v = value.trim().toLowerCase(Locale.ROOT);
        if (v.startsWith("laki") || v.equals("male") || v.equals("pria") || v.equals("l")) return "Laki-laki";
        if (v.startsWith("perempuan") || v.equals("female") || v.equals("wanita") || v.equals("p")) return "Perempuan";
        return null;
    }

    /** Wilayah dari kode pos berbentuk "Kelurahan, Kecamatan, Kota/Kabupaten, Provinsi": ambil kota/kabupaten. */
    static String city(String region) {
        if (region == null || region.isBlank()) return null;
        String[] parts = Arrays.stream(region.split(",")).map(String::trim).filter(p -> !p.isEmpty()).toArray(String[]::new);
        if (parts.length == 0) return null;
        return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    }

    private TalentProfileDetails details(Candidate c) {
        try {
            return json.read(c.getProfileDetails(), TalentProfileDetails.class);
        } catch (RuntimeException ex) {
            return null; // data lama yang tidak bisa dibaca tidak menggagalkan Ringkasan
        }
    }

    private static List<Bucket> toBuckets(Map<String, Long> counts) {
        List<Bucket> out = new ArrayList<>();
        counts.forEach((label, count) -> out.add(new Bucket(label, count)));
        return out;
    }

    private static List<Bucket> top(Map<String, Long> counts, int limit, Function<String, String> label) {
        List<Map.Entry<String, Long>> sorted = new ArrayList<>(counts.entrySet());
        sorted.sort(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(e -> label.apply(e.getKey())));
        List<Bucket> out = new ArrayList<>();
        long rest = 0;
        for (int i = 0; i < sorted.size(); i++) {
            if (i < limit) out.add(new Bucket(label.apply(sorted.get(i).getKey()), sorted.get(i).getValue()));
            else rest += sorted.get(i).getValue();
        }
        if (rest > 0) out.add(new Bucket(OTHER, rest));
        return out;
    }

    private static List<Bucket> withEmpty(List<Bucket> buckets, long empty) {
        if (empty <= 0) return buckets;
        List<Bucket> out = new ArrayList<>(buckets);
        out.add(new Bucket(EMPTY, empty));
        return out;
    }
}
