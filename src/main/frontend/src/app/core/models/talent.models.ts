export interface TalentSession {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  candidateId: string;
  email: string;
  fullName: string;
  onboardingCompleted: boolean;
}

export interface TalentProfileDetails {
  gender: string; postalCode: string; region: string; linkedinUrl: string;
  socialPlatform: string; socialUsername: string; expectedSalaryMax: number|null;
  noExperience: boolean;
  /** Kandidat menyatakan tidak memiliki pelatihan, sertifikasi, atau keahlian bahasa. */
  noTraining?: boolean; noCertification?: boolean; noLanguage?: boolean;
  languageSkills: Array<{key:string;name:string;proficiency:string;hasCertificate?:boolean}>;
  trainingCertifications: TrainingCertification[];
  /** My Achievements (opsional). Lampiran disimpan sebagai dokumen pendukung. */
  projects?: ProjectItem[];
  awards?: AwardItem[];
  /** Pengalaman organisasi (opsional). */
  organizations?: OrganizationItem[];
  residentialPostalCode?: string | null;
  residentialRegion?: string | null;
  /** Media sosial tambahan (opsional, maksimal 2); yang wajib tetap di socialPlatform/socialUsername. */
  socialAccounts?: Array<{ platform: string; username: string }>;
}
export interface TrainingCertification {
  key?: string | null;
  name: string;
  issuingOrganization: string;
  issueDate: string;
  expiryDate: string;
  credentialId: string;
  credentialUrl: string;
}
export interface ProjectItem {
  key?: string | null;
  name: string;
  description: string;
  category: string;
  role: string;
  organization: string;
  startDate: string;
  endDate: string;
}
export interface OrganizationItem {
  key?: string | null;
  role: string;
  name: string;
  level: string;
  type: string;
  currentlyActive: boolean;
  startDate: string;
  endDate: string;
  description: string;
}
export interface AwardItem {
  key?: string | null;
  name: string;
  description: string;
  category: string;
  level: string;
  institution: string;
  achievementDate: string;
}
export interface WorkDetails { employmentType:string;industry:string;skills:string[];tools:string[];resignReason:string; }
export interface SupportingUpload {key:string;file:File;}
export interface EducationItem {
  clientKey?: string|null;
  id?: string;
  type: 'FORMAL' | 'INFORMAL';
  level?: string | null;
  institution: string;
  major?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  description?: string | null;
  ipk?: string | null;
}

export interface WorkExperienceItem {
  details?: WorkDetails;
  id?: string;
  companyName: string;
  position: string;
  startDate: string;
  endDate?: string | null;
  currentJob: boolean;
  description?: string | null;
}

export interface PortfolioItem {
  id?: string;
  type: string;
  title: string;
  url?: string | null;
  originalName?: string | null;
}

export interface CandidateProfile {
  profileDetails?: TalentProfileDetails;
  supportingDocuments?: Array<{key:string;originalName:string}>;
  id: string;
  fullName: string;
  email: string;
  phone: string;
  birthDate?: string | null;
  identityNumber?: string | null;
  about?: string | null;
  languanges?: string | null;
  religion?: string | null;
  citizenIdAddress?: string | null;
  residentialAddress?: string | null;
  sameAsCitizenIdAddress: boolean;
  currentSalary?: number | null;
  expectedSalary?: number | null;
  source?: string | null;
  status?: string | null;
  termsAccepted: boolean;
  movedToJobListing: boolean;
  jobPosition?: string | null;
  hiringStage?: string | null;
  cvOriginalName?: string | null;
  profilePictureOriginalName?: string | null;
  relatedIndustries: string[];
  relatedJobPositions: string[];
  tools: string[];
  jobInterests: string[];
  preferredLocations: string[];
  educations: EducationItem[];
  workExperiences: WorkExperienceItem[];
  portfolios: PortfolioItem[];
}

export interface JobListing {
  id: string;
  title: string;
  department?: string | null;
  location?: string | null;
  employmentType?: string | null;
  description?: string | null;
  requirements?: string | null;
  applicationDeadline?: string | null;
  status?: string | null;
  disabilityFriendly?: boolean;
}

export interface JobApplication {
  id: string;
  jobListingId?: string;
  jobTitle: string;
  stage?: string | null;
  status?: string | null;
  appliedAt?: string | null;
  updatedAt?: string | null;
}

export interface TalentRegisterResult {
  message: string;
  email: string;
  /** true bila kandidat harus membuka link di emailnya sebelum bisa masuk. */
  verificationRequired: boolean;
  emailSent: boolean;
  /** Terisi hanya bila verifikasi email dimatikan di server. */
  auth: TalentSession | null;
}
