package com.example.talentpool.service;
import com.example.talentpool.domain.*;
import com.example.talentpool.dto.*;
import com.example.talentpool.exception.BadRequestException;
import org.springframework.stereotype.Component;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.*;
@Component
public class TalentProfileValidator {
    /** Harus sama dengan pilihan "Jenis" pelatihan di formulir (talent-onboarding / portal kandidat). */
    private static final Set<String> TRAINING_TYPES=Set.of("Training","Workshop","Webinar","Seminar");
    private final ProfileJson json;
    private final PostalCodeService postalCodes;
    public TalentProfileValidator(ProfileJson json,PostalCodeService postalCodes) { this.json=json; this.postalCodes=postalCodes; }
    public void validate(Candidate c) {
        require(!blank(c.getCvOriginalName()),"Upload CV terlebih dahulu.");
        TalentProfileDetails d=json.read(c.getProfileDetails(),TalentProfileDetails.class);
        require(d!=null,"Lengkapi informasi pribadi dan tambahan.");
        require(!blank(c.getFullName()) && !blank(c.getEmail()) && !blank(c.getPhone()) && c.getPhone().matches("[0-9]{8,15}"),"Nama, email, dan WhatsApp wajib diisi dengan benar.");
        require(blank(c.getIdentityNumber()) || c.getIdentityNumber().matches("[0-9]+"),"Nomor KTP hanya berisi angka.");
        require(c.getBirthDate()!=null && !c.getBirthDate().isAfter(LocalDate.now()) && c.getBirthDate().isAfter(LocalDate.now().minusYears(120)),"Tanggal lahir tidak valid.");
        require(Set.of("Laki-laki","Perempuan").contains(Objects.toString(d.gender(),"")) && !blank(c.getReligion()),"Jenis kelamin dan agama wajib diisi.");
        require(!blank(c.getCitizenIdAddress()) && d.postalCode()!=null && d.postalCode().matches("[0-9]{5}") && postalCodes.search(d.postalCode()).contains(d.region()),"Alamat KTP, kode pos, dan wilayah wajib diisi.");
        require(c.isSameAsCitizenIdAddress() || !blank(c.getResidentialAddress()),"Alamat domisili wajib diisi.");
        require(c.isSameAsCitizenIdAddress() || (d.residentialPostalCode()!=null && d.residentialPostalCode().matches("[0-9]{5}")
                && postalCodes.search(d.residentialPostalCode()).contains(d.residentialRegion())),"Kode pos dan wilayah domisili wajib diisi.");
        require(!blank(d.socialPlatform()) && !blank(d.socialUsername()),"Media sosial dan username wajib diisi.");
        Set<String> platforms=new HashSet<>(List.of(d.socialPlatform().trim().toLowerCase()));
        for(var account:d.socialAccounts()) {
            require(!blank(account.platform()) && !blank(account.username()),"Media sosial tambahan harus berisi platform dan username.");
            require(platforms.add(account.platform().trim().toLowerCase()),"Platform media sosial tidak boleh sama.");
        }
        List<Education> education=c.getEducations().stream().filter(e -> e.getType()==EducationType.FORMAL).toList();
        require(!education.isEmpty(),"Tambahkan pendidikan terakhir.");
        Set<String> keys=new HashSet<>();
        Set<String> documents=new HashSet<>();
        SupportingDocumentService.documents(c,json).forEach(doc -> documents.add(doc.key()));
        for(Education e:education) {
            require(!blank(e.getLevel()) && !blank(e.getInstitution()) && !blank(e.getMajor()),"Jenjang, institusi, dan jurusan wajib diisi.");
            require(e.getStartYear()!=null && e.getEndYear()!=null && e.getStartYear()>=1900 && e.getEndYear()>=e.getStartYear() && e.getEndYear()<=LocalDate.now().getYear(),"Tahun pendidikan tidak valid.");
            try { require(new BigDecimal(e.getIpk()).signum()>=0,"IPK / nilai tidak valid."); }
            catch(Exception ex) { throw new BadRequestException("IPK / nilai wajib berupa angka."); }
            require(!blank(e.getClientKey()) && keys.add(e.getClientKey()),"Identitas pendidikan tidak valid.");
            require(documents.contains("education:"+e.getClientKey()+":diploma") && documents.contains("education:"+e.getClientKey()+":transcript"),"Ijazah dan transkrip wajib diunggah untuk setiap pendidikan.");
        }
        require(d.noExperience() ? c.getWorkExperiences().isEmpty() : !c.getWorkExperiences().isEmpty(),"Isi pengalaman kerja atau pilih belum memiliki pengalaman.");
        for(WorkExperience w:c.getWorkExperiences()) {
            WorkDetails wd=json.read(w.getDetails(),WorkDetails.class);
            require(wd!=null && !blank(w.getCompanyName()) && !blank(w.getPosition()) && !blank(w.getDescription()),"Lengkapi perusahaan, posisi, dan deskripsi pengalaman.");
            require(Set.of("Fulltime","Part-time","Contract","Freelance","Internship").contains(Objects.toString(wd.employmentType(),"")) && !blank(wd.industry()) && !empty(wd.skills()) && !empty(wd.tools()),"Status, industri, skill, dan tools pengalaman wajib diisi.");
            require(w.getStartDate()!=null && !w.getStartDate().isAfter(LocalDate.now()) && (w.isCurrentJob() || (w.getEndDate()!=null && !w.getEndDate().isBefore(w.getStartDate()) && !w.getEndDate().isAfter(LocalDate.now()) && !blank(wd.resignReason()))),"Periksa periode kerja dan alasan resign.");
        }
        require(c.getExpectedSalary()!=null && c.getExpectedSalary().signum()>=0 && d.expectedSalaryMax()!=null && d.expectedSalaryMax().compareTo(c.getExpectedSalary())>=0,"Isi rentang ekspektasi gaji yang valid.");
        require(!empty(c.getJobInterests()) && !empty(c.getPreferredLocations()) && !blank(c.getSource()),"Fungsi, lokasi, dan sumber informasi wajib diisi.");
        if(d.noLanguage()) require(d.languageSkills()==null || d.languageSkills().isEmpty(),"Hapus bahasa yang diisi atau batalkan pilihan tidak memiliki keahlian berbahasa.");
        else {
            require(d.languageSkills()!=null && !d.languageSkills().isEmpty(),"Tambahkan bahasa dan tingkat penguasaan, atau pilih tidak memiliki keahlian berbahasa.");
            keys.clear();
            for(var l:d.languageSkills()) {
                require(!blank(l.name()) && !blank(l.proficiency()) && !blank(l.key()) && keys.add(l.key()),"Bahasa dan tingkat penguasaan wajib diisi.");
                require(documents.contains("language:"+l.key()+":certificate"),"Sertifikat bahasa wajib diunggah untuk setiap bahasa. Bila tidak memiliki sertifikat, pilih tidak memiliki keahlian berbahasa.");
            }
        }
        List<Education> trainings=c.getEducations().stream().filter(e -> e.getType()==EducationType.INFORMAL).toList();
        if(d.noTraining()) require(trainings.isEmpty(),"Hapus pelatihan yang diisi atau batalkan pilihan tidak memiliki pelatihan.");
        else {
            require(!trainings.isEmpty(),"Tambahkan pelatihan, atau pilih tidak memiliki pelatihan.");
            for(Education t:trainings) {
                require(TRAINING_TYPES.contains(Objects.toString(t.getLevel(),"")) && !blank(t.getMajor()) && !blank(t.getInstitution()),"Jenis, nama pelatihan, dan penyelenggara wajib diisi.");
                require(t.getStartYear()!=null && t.getStartYear()>=1900 && t.getStartYear()<=LocalDate.now().getYear(),"Tahun pelatihan tidak valid.");
            }
        }
        List<TalentProfileDetails.TrainingCertification> certs=d.trainingCertifications()==null ? List.of() : d.trainingCertifications();
        if(d.noCertification()) require(certs.isEmpty(),"Hapus sertifikasi yang diisi atau batalkan pilihan tidak memiliki sertifikasi.");
        else {
            require(!certs.isEmpty(),"Tambahkan sertifikasi, atau pilih tidak memiliki sertifikasi.");
            Set<String> certKeys=new HashSet<>();
            for(var cert:certs) {
                require(!blank(cert.name()) && !blank(cert.issuingOrganization()) && !blank(cert.credentialId())
                    && cert.issueDate()!=null && cert.expiryDate()!=null && !cert.expiryDate().isBefore(cert.issueDate())
                    && (blank(cert.credentialUrl()) || cert.credentialUrl().matches("https?://.+")),
                    "Lengkapi nama, penyelenggara, nomor, dan masa berlaku sertifikasi.");
                require(!blank(cert.key()) && certKeys.add(cert.key()) && documents.contains("certification:"+cert.key()+":certificate"),"Upload sertifikat wajib diisi untuk setiap sertifikasi.");
            }
        }
        Set<String> achievementKeys=new HashSet<>();
        for(var pr:d.projects()) {
            // Kategori boleh di luar daftar (pilihan Lainnya diketik sendiri); panjang dibatasi @Size di DTO.
            require(!blank(pr.name()) && !blank(pr.category()),"Nama dan kategori proyek wajib diisi.");
            require(pr.startDate()==null || pr.endDate()==null || !pr.endDate().isBefore(pr.startDate()),"Tanggal selesai proyek tidak boleh sebelum tanggal mulai.");
            require(!blank(pr.key()) && achievementKeys.add("project:"+pr.key()),"Proyek tidak valid.");
        }
        for(var aw:d.awards()) {
            require(!blank(aw.name()) && !blank(aw.category()) && TalentProfileDetails.AWARD_LEVELS.contains(Objects.toString(aw.level(),"")),"Nama, kategori, dan tingkat penghargaan wajib diisi.");
            require(aw.achievementDate()==null || !aw.achievementDate().isAfter(LocalDate.now()),"Tanggal penghargaan tidak boleh di masa depan.");
            require(!blank(aw.key()) && achievementKeys.add("award:"+aw.key()),"Penghargaan tidak valid.");
        }
        for(var org:d.organizations()) {
            require(!blank(org.name()) && TalentProfileDetails.ORG_ROLES.contains(Objects.toString(org.role(),"")),"Peran dan nama organisasi wajib diisi.");
            require(blank(org.level()) || TalentProfileDetails.ORG_LEVELS.contains(org.level()),"Tingkat organisasi tidak valid.");
            require(blank(org.type()) || TalentProfileDetails.ORG_TYPES.contains(org.type()),"Jenis organisasi tidak valid.");
            require(org.startDate()!=null && !org.startDate().isAfter(LocalDate.now()),"Tanggal mulai organisasi wajib diisi dan tidak boleh di masa depan.");
            require(org.currentlyActive() || (org.endDate()!=null && !org.endDate().isBefore(org.startDate()) && !org.endDate().isAfter(LocalDate.now())),"Tanggal selesai organisasi wajib diisi dan tidak boleh sebelum tanggal mulai.");
        }
        require(c.isTermsAccepted(),"Syarat dan ketentuan harus disetujui.");
    }
    private boolean empty(List<String> items) { return items==null || items.isEmpty() || items.stream().anyMatch(this::blank); }
    private boolean blank(String value) { return value==null || value.isBlank(); }
    private void require(boolean condition,String message) { if(!condition) throw new BadRequestException(message); }
}
