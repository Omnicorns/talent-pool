import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { candidateAuthGuard, completedOnboardingGuard } from './core/guard/candidate-auth.guard';
import { backofficeAuthGuard, backofficeSummaryGuard } from './core/guard/backoffice-auth.guard';
import { BackofficeExecutiveSummaryComponent } from './features/backoffice/backoffice-executive-summary.component';
import { LandingComponent } from './features/public/landing.component';
import { CandidateAuthComponent } from './features/auth/candidate-auth.component';
import { ForgotPasswordComponent } from './features/auth/forgot-password.component';
import { ResetPasswordComponent } from './features/auth/reset-password.component';
import { VerifyEmailComponent } from './features/auth/verify-email.component';
import { CandidatePortalComponent } from './features/candidate/candidate-portal.component';
import { TalentOnboardingComponent } from './features/candidate/talent-onboarding.component';
import { JobDetailComponent } from './features/public/job-detail.component';
import { OpenPositionsPageComponent } from './features/public/open-positions-page.component';
import { JobApplicationReviewComponent } from './features/candidate/job-application-review.component';
import { BackofficeLoginComponent } from './features/backoffice/backoffice-login.component';
import { BackofficeDashboardComponent } from './features/backoffice/backoffice-dashboard.component';
import { BackofficeCandidatesComponent } from './features/backoffice/backoffice-candidates.component';
import { BackofficeJobListingsComponent } from './features/backoffice/backoffice-job-listings.component';
import { BackofficeApplicationsComponent } from './features/backoffice/backoffice-applications.component';
import { BackofficeInterviewsComponent } from './features/backoffice/backoffice-interviews.component';

import { BackofficeBannersComponent } from './features/backoffice/backoffice-banners.component';
import { BackofficeSiteContentComponent } from './features/backoffice/backoffice-site-content.component';

export const routes: Routes = [
  { path: '', component: LandingComponent },
  { path: 'open-positions', component: OpenPositionsPageComponent },
  { path: 'jobs/:id', component: JobDetailComponent },
  { path: 'jobs/:id/apply', component: JobApplicationReviewComponent, canActivate: [completedOnboardingGuard] },
  { path: 'sign-in', component: CandidateAuthComponent },
  { path: 'register', component: CandidateAuthComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'verify-email', component: VerifyEmailComponent },
  { path: 'onboarding', component: TalentOnboardingComponent, canActivate: [candidateAuthGuard] },
  { path: 'portal', component: CandidatePortalComponent, canActivate: [completedOnboardingGuard] },
  { path: 'admin/login', component: BackofficeLoginComponent },
  {
    path: 'admin/ringkasan',
    component: BackofficeExecutiveSummaryComponent,
    canActivate: [backofficeSummaryGuard],
  },
  {
    path: 'admin/dashboard',
    component: BackofficeDashboardComponent,
    canActivate: [backofficeAuthGuard],
  },
  {
    path: 'admin/candidates',
    component: BackofficeCandidatesComponent,
    canActivate: [backofficeAuthGuard],
  },
  {
    path: 'admin/job-listings',
    component: BackofficeJobListingsComponent,
    canActivate: [backofficeAuthGuard],
  },
  {
    path: 'admin/applications',
    component: BackofficeApplicationsComponent,
    canActivate: [backofficeAuthGuard],
  },
  {
    path: 'admin/interviews',
    component: BackofficeInterviewsComponent,
    canActivate: [backofficeAuthGuard],
  },
  {
    path: 'admin/site/banners',
    component: BackofficeBannersComponent,
    canActivate: [backofficeAuthGuard],
  },
  {
    path: 'admin/site/content',
    component: BackofficeSiteContentComponent,
    canActivate: [backofficeAuthGuard],
  },
  // Alamat lama /backoffice/... tetap bisa dibuka (bookmark), diarahkan ke /admin/...
  { path: 'admin', redirectTo: 'admin/login', pathMatch: 'full' },
  { path: 'backoffice', redirectTo: 'admin/login', pathMatch: 'full' },
  { path: 'backoffice/:page', redirectTo: 'admin/:page' },
  { path: 'backoffice/site/:page', redirectTo: 'admin/site/:page' },
  { path: '**', redirectTo: '' },
];
