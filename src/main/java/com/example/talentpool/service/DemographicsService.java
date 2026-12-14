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
    private final com.example.talentpool.repository.JobApplicationRepository applications;
    private final com.example.talentpool.repository.JobListingRepository jobs;

    public DemographicsService(CandidateRepository candidates, ProfileJson json,
                               com.example.talentpool.repository.JobApplicationRepository applications,
                               com.example.talentpool.repository.JobListingRepository jobs) {
        this.candidates = candidates;
        this.json = json;
        this.applications = applications;
        this.jobs = jobs;
    }

    /**
     * Filter demografi. Semua opsional.
     * year: tahun kandidat bergabung. categories/jobStatus/jobIds: hanya kandidat yang melamar/dimasukkan ke lowongan itu.
     * education/gender/age/area: saring silang antar-grafik (label sama seperti di grafik).
     */
    public record Filter(Integer year, Collection<String> categories, String jobStatus, Collection<UUID> jobIds,
                         Collection<String> education, Collection<String> gender, Collection<String> age, Collection<String> area,
                         Collection<String> university) {
        public Filter(Integer year, Collection<String> categories, String jobStatus, Collection<UUID> jobIds,
                      Collection<String> education, Collection<String> gender, Collection<String> age, Collection<String> area) {
            this(year, categories, jobStatus, jobIds, education, gender, age, area, null);
        }
        static Filter none() { return new Filter(null, null, null, null, null, null, null, null, null); }
    }

    /** Atribut demografi satu kandidat. */
    record Row(String education, String university, String age, String gender, String area) {
    }

    @Transactional(readOnly = true)
    public DemographicsResponse demographics() {
        return demographics(Filter.none());
    }

    @Transactional(readOnly = true)
    public DemographicsResponse demographics(Filter f) {
        ZoneId zone = ZoneId.of("Asia/Jakarta");
        LocalDate today = LocalDate.now(zone);
        List<Candidate> all = candidates.findAllVisibleWithEducations();

        // Pilihan filter.
        List<com.example.talentpool.domain.JobListing> jobList = jobs.findAll().stream()
                .filter(j -> j.getStatus() != com.example.talentpool.domain.JobListingStatus.DRAFT)
                .sorted(Comparator.comparing(j -> Objects.toString(j.getTitle(), "").toLowerCase(Locale.ROOT)))
                .toList();
        List<String> categoryOptions = jobList.stream().map(com.example.talentpool.domain.JobListing::getDepartment)
                .filter(d -> d != null && !d.isBlank()).map(String::trim).distinct().sorted(String.CASE_INSENSITIVE_ORDER).toList();
        List<DemographicsResponse.JobOption> jobOptions = jobList.stream()
                .map(j -> new DemographicsResponse.JobOption(j.getId(), j.getTitle(), j.getDepartment(), j.getStatus().name())).toList();
        TreeSet<Integer> yearSet = new TreeSet<>(Comparator.reverseOrder());
        all.forEach(c -> { if (c.getCreatedAt() != null) yearSet.add(c.getCreatedAt().atZone(zone).getYear()); });

        // Filter lowongan: kandidat yang punya lamaran di lowongan yang cocok.
        Set<String> cats = lower(f.categories());
        Set<UUID> pickedJobs = f.jobIds() == null ? Set.of() : new HashSet<>(f.jobIds());
        String status = f.jobStatus() == null || f.jobStatus().isBlank() ? null : f.jobStatus().trim().toUpperCase(Locale.ROOT);
        Set<UUID> inJobs = null;
        if (!cats.isEmpty() || !pickedJobs.isEmpty() || status != null) {
            Set<UUID> matchingJobs = new HashSet<>();
            for (var j : jobList) {
                if (!pickedJobs.isEmpty() && !pickedJobs.contains(j.getId())) continue;
                if (!cats.isEmpty() && (j.getDepartment() == null || !cats.contains(j.getDepartment().trim().toLowerCase(Locale.ROOT)))) continue;
                if (status != null && !j.getStatus().name().equals(status)) continue;
                matchingJobs.add(j.getId());
            }
            inJobs = new HashSet<>();
            for (Object[] pair : applications.findCandidateJobPairs()) {
                if (matchingJobs.contains((UUID) pair[1])) inJobs.add((UUID) pair[0]);
            }
        }

        List<Row> rows = new ArrayList<>();
        for (Candidate c : all) {
            if (f.year() != null && (c.getCreatedAt() == null || c.getCreatedAt().atZone(zone).getYear() != f.year())) continue;
            if (inJobs != null && !inJobs.contains(c.getId())) continue;
            rows.add(row(c, today));
        }

        Set<String> eduF = exact(f.education()), genderF = exact(f.gender()), ageF = exact(f.age()), areaF = exact(f.area());
        Set<String> uniF = lower(f.university());
        // Tiap grafik memakai semua filter silang kecuali miliknya sendiri.
        List<Row> forEducation = filter(rows, null, genderF, ageF, areaF, uniF);
        List<Row> forGender = filter(rows, eduF, null, ageF, areaF, uniF);
        List<Row> forAge = filter(rows, eduF, genderF, null, areaF, uniF);
        List<Row> forArea = filter(rows, eduF, genderF, ageF, null, uniF);
        List<Row> forUniversity = filter(rows, eduF, genderF, ageF, areaF, null);
        List<Row> selected = filter(rows, eduF, genderF, ageF, areaF, uniF);

        return new DemographicsResponse(
                selected.size(),
                ordered(forEducation, Row::education, LEVELS),
                top(count(forArea, Row::area), TOP_AREAS, Function.identity(), countEmpty(forArea, Row::area)),
                ordered(forAge, Row::age, AGE_GROUPS),
                ordered(forGender, Row::gender, List.of("Laki-laki", "Perempuan")),
                universities(forUniversity),
                new ArrayList<>(yearSet),
                categoryOptions,
                jobOptions,
                optionList(rows, Row::area),
                optionList(rows, r -> r.university() == null ? null : r.university())
        );
    }

    private Row row(Candidate c, LocalDate today) {
        Education top = highestEducation(c.getEducations());
        String university = null;
        if (top != null && levelRank(top.getLevel()) > 0 && top.getInstitution() != null && !top.getInstitution().isBlank()) {
            university = top.getInstitution().trim().replaceAll("\\s+", " ");
        }
        TalentProfileDetails details = details(c);
        return new Row(
                top == null ? null : normalizeLevel(top.getLevel()),
                university,
                ageGroup(c.getBirthDate(), today),
                normalizeGender(details == null ? null : details.gender()),
                city(details == null ? null : details.region()));
    }

    private static List<Row> filter(List<Row> rows, Set<String> edu, Set<String> gender, Set<String> age, Set<String> area, Set<String> uni) {
        return rows.stream()
                .filter(r -> matches(edu, r.education()) && matches(gender, r.gender()) && matches(age, r.age()) && matches(area, r.area()))
                .filter(r -> uni == null || uni.isEmpty() || (r.university() != null && uni.contains(r.university().toLowerCase(Locale.ROOT))))
                .toList();
    }

    /** Nilai unik (tanpa beda huruf besar) urut jumlah terbanyak, untuk pilihan dropdown filter. */
    private static List<String> optionList(List<Row> rows, Function<Row, String> key) {
        Map<String, Long> counts = new HashMap<>();
        Map<String, String> names = new HashMap<>();
        for (Row r : rows) {
            String v = key.apply(r);
            if (v == null) continue;
            String k = v.toLowerCase(Locale.ROOT);
            names.putIfAbsent(k, v);
            counts.merge(k, 1L, Long::sum);
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(e -> names.get(e.getKey())))
                .map(e -> names.get(e.getKey())).toList();
    }

    private static boolean matches(Set<String> wanted, String value) {
        if (wanted == null || wanted.isEmpty()) return true;
        String label = value == null ? EMPTY : value;
        return wanted.contains(label);
    }

    private static List<Bucket> ordered(List<Row> rows, Function<Row, String> key, List<String> order) {
        Map<String, Long> counts = new LinkedHashMap<>();
        order.forEach(o -> counts.put(o, 0L));
        long empty = 0;
        for (Row r : rows) {
            String v = key.apply(r);
            if (v == null) empty++; else counts.merge(v, 1L, Long::sum);
        }
        return withEmpty(toBuckets(counts), empty);
    }

    private static Map<String, Long> count(List<Row> rows, Function<Row, String> key) {
        Map<String, Long> counts = new HashMap<>();
        rows.forEach(r -> { String v = key.apply(r); if (v != null) counts.merge(v, 1L, Long::sum); });
        return counts;
    }

    private static long countEmpty(List<Row> rows, Function<Row, String> key) {
        return rows.stream().filter(r -> key.apply(r) == null).count();
    }

    /** Universitas: nama disamakan tanpa beda huruf besar/spasi; ditampilkan dengan ejaan pertama yang ditemui. */
    private static List<Bucket> universities(List<Row> rows) {
        Map<String, Long> counts = new HashMap<>();
        Map<String, String> names = new HashMap<>();
        for (Row r : rows) {
            if (r.university() == null) continue;
            String key = r.university().toLowerCase(Locale.ROOT);
            names.putIfAbsent(key, r.university());
            counts.merge(key, 1L, Long::sum);
        }
        return top(counts, TOP_UNIVERSITIES, names::get, 0);
    }

    private static Set<String> lower(Collection<String> values) {
        if (values == null) return Set.of();
        Set<String> out = new HashSet<>();
        values.forEach(v -> { if (v != null && !v.isBlank()) out.add(v.trim().toLowerCase(Locale.ROOT)); });
        return out;
    }

    private static Set<String> exact(Collection<String> values) {
        if (values == null) return Set.of();
        Set<String> out = new HashSet<>();
        values.forEach(v -> { if (v != null && !v.isBlank()) out.add(v.trim()); });
        return out;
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

    private static List<Bucket> top(Map<String, Long> counts, int limit, Function<String, String> label, long empty) {
        List<Map.Entry<String, Long>> sorted = new ArrayList<>(counts.entrySet());
        sorted.sort(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(e -> label.apply(e.getKey())));
        List<Bucket> out = new ArrayList<>();
        long rest = 0;
        for (int i = 0; i < sorted.size(); i++) {
            if (i < limit) out.add(new Bucket(label.apply(sorted.get(i).getKey()), sorted.get(i).getValue()));
            else rest += sorted.get(i).getValue();
        }
        if (rest > 0) out.add(new Bucket(OTHER, rest));
        return withEmpty(out, empty);
    }

    private static List<Bucket> withEmpty(List<Bucket> buckets, long empty) {
        if (empty <= 0) return buckets;
        List<Bucket> out = new ArrayList<>(buckets);
        out.add(new Bucket(EMPTY, empty));
        return out;
    }
}
