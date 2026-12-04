import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { CandidateProfile, JobApplication, JobListing, SupportingUpload } from '../../models/talent.models';
import { API_BASE } from './api-base';

@Injectable({ providedIn: 'root' })
export class TalentPortalService {
  constructor(private http: HttpClient) {}

  profile() {
    return this.http.get<CandidateProfile>(`${API_BASE}/talent/profile`);
  }

  profilePicture() {
    return this.http.get(`${API_BASE}/talent/profile/picture`, {
      responseType: 'blob',
    });
  }

  saveProfile(
    profile: CandidateProfile,
    profilePicture?: File | null,
    cv?: File | null,
    portfolioFiles?: File[],
    supportingUploads?: SupportingUpload[],
    removedDocumentKeys?: string[]
  ) {
    const payload = {
      profileDetails: profile.profileDetails || null,
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      birthDate: profile.birthDate || null,
      identityNumber: profile.identityNumber || null,
      about: profile.about || null,
      citizenIdAddress: profile.citizenIdAddress || null,
      residentialAddress: profile.sameAsCitizenIdAddress
        ? (profile.citizenIdAddress || null)
        : (profile.residentialAddress || null),
      languanges: profile.languanges || null,
      religion: profile.religion || null,
      sameAsCitizenIdAddress: !!profile.sameAsCitizenIdAddress,
      currentSalary: profile.currentSalary ?? null,
      expectedSalary: profile.expectedSalary ?? null,
      source: profile.source || 'Talent Portal',
      termsAccepted: profile.termsAccepted !== false,
      relatedIndustries: profile.relatedIndustries || [],
      relatedJobPositions: profile.relatedJobPositions || [],
      tools: profile.tools || [],
      jobInterests: profile.jobInterests || [],
      preferredLocations: profile.preferredLocations || [],
      educations: profile.educations || [],
      workExperiences: profile.workExperiences || [],
      portfolioLinks: (profile.portfolios || [])
        .filter((item) => item.type === 'LINK' && item.url)
        .map((item) => ({ title: item.title, url: item.url })),
    };

    const data = new FormData();
    data.append('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }));

    if (profilePicture) {
      data.append('profilePicture', profilePicture);
    }
    if (cv) {
      data.append('cv', cv);
    }
    for (const file of portfolioFiles || []) {
      data.append('portfolioFiles', file);
    }

    if (supportingUploads?.length) {
      data.append('supportingKeys', new Blob([JSON.stringify(supportingUploads.map(item => item.key))], {type:'application/json'}));
      supportingUploads.forEach(item => data.append('supportingFiles',item.file));
    }
    const removed = (removedDocumentKeys || []).filter((key) => !supportingUploads?.some((u) => u.key === key));
    if (removed.length) {
      data.append('removedDocumentKeys', new Blob([JSON.stringify(removed)], { type: 'application/json' }));
    }
    return this.http.put<CandidateProfile>(`${API_BASE}/talent/profile`, data);
  }

  postalCodes(code:string) {return this.http.get<string[]>(`${API_BASE}/public/postal-codes`,{params:{code}});}
  cv() {return this.http.get(`${API_BASE}/talent/profile/cv`,{responseType:'blob'});}
  supportingDocument(key:string) {return this.http.get(`${API_BASE}/talent/profile/documents/${encodeURIComponent(key)}`,{responseType:'blob'});}

  activities() {
    return this.http.get<any[]>(`${API_BASE}/talent/activities`);
  }

  interviews() {
    return this.http.get<any[]>(`${API_BASE}/talent/interviews`);
  }

  applications() {
    const params = new HttpParams()
      .set('page', '0')
      .set('size', '100')
      .set('sort', 'updatedAt,desc');

    return this.http.get<{ content: JobApplication[] }>(
      `${API_BASE}/talent/applications`,
      { params }
    );
  }

  job(id: string) {
    return this.http.get<JobListing>(`${API_BASE}/talent/jobs/${id}`);
  }

  jobs() {
    const params = new HttpParams().set('page', '0').set('size', '100');
    return this.http.get<{ content: JobListing[] }>(
      `${API_BASE}/talent/jobs`,
      { params }
    );
  }

  apply(jobId: string, notes?: string | null) {
    return this.http.post<JobApplication>(`${API_BASE}/talent/jobs/${jobId}/apply`, {
      notes: notes?.trim() || 'Dilamar melalui Sarinah Career Portal',
    });
  }

  applicationHistory(applicationId: string) {
    return this.http.get<any[]>(`${API_BASE}/talent/applications/${applicationId}/history`);
  }

  withdraw(applicationId: string) {
    return this.http.patch(
      `${API_BASE}/talent/applications/${applicationId}/withdraw`,
      {}
    );
  }
}
