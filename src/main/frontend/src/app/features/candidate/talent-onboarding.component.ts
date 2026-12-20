
import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { SiteContentService } from '../../core/service/api/site-content.service';
import { DEFAULT_BRAND_LOGO } from '../public/site-defaults';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CandidateProfile, EducationItem, WorkExperienceItem, WorkDetails, TalentProfileDetails, SupportingUpload, PortfolioItem } from '../../core/models/talent.models';
import { TalentAuthService } from '../../core/service/api/talent-auth.service';
import { TalentPortalService } from '../../core/service/api/talent-portal.service';
import { ChoiceFieldComponent } from '../../shared/choice-field.component';
import { TagSelectComponent } from '../../shared/tag-select.component';
import { TALENT_OPTIONS } from '../../shared/talent-options';
import { IconComponent } from '../../shared/icon.component';
import { OnboardingDraft } from '../../shared/onboarding-draft';
import { WordLimitDirective, wordCount } from '../../shared/word-limit.directive';
import { AchievementsEditorComponent, achievementsError } from '../../shared/achievements-editor.component';
import { OrganizationsEditorComponent, organizationsError } from '../../shared/organizations-editor.component';
import { SearchSelectComponent } from '../../shared/search-select.component';
import { PostalRegionFieldComponent } from '../../shared/postal-region-field.component';
import { SocialAccountsFieldComponent } from '../../shared/social-accounts-field.component';
import { cleanSocial, socialError } from '../../shared/social-accounts';
import { ImageCropDialogComponent } from '../../shared/image-crop-dialog.component';
import { DocFileComponent } from '../../shared/doc-file.component';
import { FilePreview, FilePreviewDialogComponent } from '../../shared/file-preview-dialog.component';
import { clearFieldErrors, clearRequired, highlightRequired, showFieldError } from '../../shared/required-fields';
import { apiErrorMessage } from '../../core/util/api-error';
import { uid } from '../../shared/uid';
import { TimeoutError, timeout } from 'rxjs';
import { shrinkImageToLimit } from '../../shared/shrink-image';
@Component({
    selector: 'app-talent-onboarding', imports: [FormsModule, RouterLink, ChoiceFieldComponent, TagSelectComponent, IconComponent, SearchSelectComponent, WordLimitDirective, PostalRegionFieldComponent, SocialAccountsFieldComponent, AchievementsEditorComponent, OrganizationsEditorComponent, ImageCropDialogComponent, DocFileComponent, FilePreviewDialogComponent], templateUrl: './talent-onboarding.component.html'
})
export class TalentOnboardingComponent implements OnInit, OnDestroy {
  profile!:CandidateProfile; details!:TalentProfileDetails; options=TALENT_OPTIONS;
  draft!:OnboardingDraft; draftRestored=false; private autosaveTimer:ReturnType<typeof setInterval>|null=null; private lastSig=''; private lastFileSig=''; private draftReady=false;
  step=1; saving=false; editing=false; error=''; returnUrl='/portal';
  /** Profil berhasil dikirim: tampilkan layar terima kasih lalu arahkan ke portal. */
  done=false; redirectIn=0; private redirectTimer?:ReturnType<typeof setInterval>;
  today=new Date().toLocaleDateString('en-CA'); currentYear=new Date().getFullYear(); readonly yearOptions:number[]=Array.from({length:this.currentYear-1960+1},(_,i)=>this.currentYear-i);
  cvFile:File|null=null; profilePicture:File|null=null; profilePicturePreviewUrl:string|null=null; portfolioFiles:File[]=[]; supportingUploads:SupportingUpload[]=[];
  portfolioLinks=[{title:'Portfolio',url:''}]; postalRegions:string[]=[]; postalLoading=false; postalError='';
  steps=['Data Diri','Pendidikan','Pengalaman Kerja','Organisasi','Pelatihan & Sertifikasi','Info Tambahan','Dokumen'];
  trainingTypes=['Training','Workshop','Webinar','Seminar'];
  /** Logo dari back office (versi dengan tulisan "an injourney retail"), sama dengan halaman masuk/daftar. */
  brandLogo = DEFAULT_BRAND_LOGO;
  private readonly brandingSub = inject(SiteContentService).branding().subscribe((branding) => (this.brandLogo = branding.brandLogo));
  constructor(private portal:TalentPortalService,private auth:TalentAuthService,private router:Router,private route:ActivatedRoute) {
    const requested=route.snapshot.queryParamMap.get('returnUrl');
    if(requested?.startsWith('/') && !requested.startsWith('//')) this.returnUrl=requested;
    this.editing=route.snapshot.queryParamMap.get('edit')==='true';
  }
  ngOnInit():void {
    this.error='';
    if(this.auth.session?.onboardingCompleted!==false && !this.editing){this.router.navigateByUrl(this.returnUrl);return;}
    this.portal.profile().subscribe({next:profile=>{
      this.profile={...profile,educations:profile.educations||[],workExperiences:profile.workExperiences||[],portfolios:profile.portfolios||[],relatedIndustries:profile.relatedIndustries||[],relatedJobPositions:profile.relatedJobPositions||[],tools:profile.tools||[],jobInterests:profile.jobInterests||[],preferredLocations:profile.preferredLocations||[]};
      if(this.profile.profilePictureOriginalName)this.loadExistingProfilePicture();
      this.details={gender:'',postalCode:'',region:'',linkedinUrl:'',socialPlatform:'',socialUsername:'',expectedSalaryMax:null,noExperience:false,noTraining:false,noCertification:false,noLanguage:false,languageSkills:[],trainingCertifications:[],projects:[],awards:[],organizations:[],residentialPostalCode:'',residentialRegion:'',socialAccounts:[],...profile.profileDetails};this.details.socialAccounts ||= [];this.details.languageSkills ||= [];this.details.trainingCertifications ||= [];this.profile.profileDetails=this.details;
      if(['Talent Portal','Website'].includes(this.profile.source||'')) this.profile.source='';
      // Kesalahan di persiapan baris default tidak boleh menghalangi draf otomatis (dan tombol Simpan).
      try{
        this.formalEducations.forEach(edu=>edu.clientKey ||= uid());this.profile.workExperiences.forEach(exp=>this.workDetails(exp));
        this.ensureDefaultRows();
        if(this.details.postalCode)this.loadPostalRegions(this.details.postalCode,false);
        const links=this.profile.portfolios.filter(p=>p.type==='LINK' && p.url).map(p=>({title:p.title||'Portfolio',url:p.url||''}));if(links.length)this.portfolioLinks=links;
      }catch(e){console.error('Gagal menyiapkan formulir onboarding',e);}
      this.restoreDraft();
    },error:()=>this.error='Profil kandidat gagal dimuat. Silakan coba lagi.'});
  }
  @HostListener('window:pagehide') flushDraft():void{this.persistDraft(true);}
  /** Pulihkan isian yang belum terkirim (mis. koneksi putus atau halaman tertutup) lalu mulai simpan otomatis. */
  private restoreDraft():void{
    this.draft=new OnboardingDraft(this.profile.email||this.auth.session?.email||'');
    const data=this.draft?.load();
    if(data){
      const server=this.profile;
      this.profile={...server,...data.profile,cvOriginalName:server.cvOriginalName,profilePictureOriginalName:server.profilePictureOriginalName,supportingDocuments:server.supportingDocuments,portfolios:server.portfolios};
      this.details={...this.details,...data.details};
      this.portfolioLinks=data.portfolioLinks?.length?data.portfolioLinks:this.portfolioLinks;
      this.step=Math.min(7,Math.max(1,data.step||1));
      this.profile.educations ||= [];this.profile.workExperiences ||= [];this.details.languageSkills ||= [];this.details.trainingCertifications ||= [];this.profile.profileDetails=this.details;
      this.formalEducations.forEach(edu=>edu.clientKey ||= uid());
      // Draf lama bisa berisi daftar kosong; pastikan formulir pendidikan dll. tetap muncul.
      this.ensureDefaultRows();
      if(this.details.postalCode)this.loadPostalRegions(this.details.postalCode,false);
      this.draftRestored=true;
      this.draft?.loadFiles().then(files=>{if(!files)return;
        if(files.cv&&!this.cvFile)this.cvFile=files.cv;
        if(files.picture&&!this.profilePicture){this.profilePicture=files.picture;if(this.profilePicturePreviewUrl)URL.revokeObjectURL(this.profilePicturePreviewUrl);this.profilePicturePreviewUrl=URL.createObjectURL(files.picture);}
        if(files.portfolio?.length&&!this.portfolioFiles.length)this.portfolioFiles=files.portfolio;
        files.docs?.forEach(d=>{if(!this.supportingUploads.some(u=>u.key===d.key))this.supportingUploads.push(d);});
        this.lastFileSig='';
      });
    }
    this.lastSig=this.snapshot();this.draftReady=true;
    this.autosaveTimer=setInterval(()=>this.persistDraft(false),1500);
  }
  /** Minimal satu baris pendidikan formal, pengalaman, bahasa, pelatihan, sertifikasi (kecuali kandidat memilih "tidak ada"). */
  private ensureDefaultRows():void{
    if(!this.formalEducations.length)this.addEducation();
    if(!this.details.noExperience && !this.profile.workExperiences.length)this.addExperience();
    if(!this.details.noLanguage && !this.details.languageSkills.length)this.addLanguage();
    this.details.trainingCertifications.forEach(c=>c.key ||= uid());
    if(!this.details.noTraining && !this.trainings.length)this.addTraining();
    if(!this.details.noCertification && !this.details.trainingCertifications.length)this.addTrainingCertification();
  }
  private snapshot():string{return JSON.stringify({profile:this.profile,details:this.details,step:this.step,portfolioLinks:this.portfolioLinks});}
  private persistDraft(force:boolean):void{
    if(!this.draftReady||this.saving||!this.profile)return;
    const sig=this.snapshot();
    if(force||sig!==this.lastSig){this.lastSig=sig;this.draft?.save({step:this.step,profile:this.profile,details:this.details,portfolioLinks:this.portfolioLinks});}
    const files=this.cvFile||this.profilePicture||this.portfolioFiles.length||this.supportingUploads.length;
    const fileSig=[this.cvFile,this.profilePicture,...this.portfolioFiles,...this.supportingUploads.map(u=>u.file)].map(f=>f?f.name+f.size+f.lastModified:'').join('|')+this.supportingUploads.map(u=>u.key).join(',');
    if(fileSig!==this.lastFileSig&&(files||this.lastFileSig)){this.lastFileSig=fileSig;this.draft?.saveFiles({cv:this.cvFile,picture:this.profilePicture,portfolio:this.portfolioFiles,docs:this.supportingUploads});}
  }
  discardDraft():void{this.draft?.clear();this.draftRestored=false;this.draftReady=false;if(this.autosaveTimer)clearInterval(this.autosaveTimer);this.autosaveTimer=null;this.cvFile=null;this.profilePicture=null;this.portfolioFiles=[];this.supportingUploads=[];this.step=1;this.error='';this.ngOnInit();}
  ngOnDestroy():void{if(this.redirectTimer)clearInterval(this.redirectTimer);this.brandingSub.unsubscribe();this.persistDraft(true);if(this.autosaveTimer)clearInterval(this.autosaveTimer);if(this.profilePicturePreviewUrl)URL.revokeObjectURL(this.profilePicturePreviewUrl);}
  private loadExistingProfilePicture():void{this.portal.profilePicture().subscribe({next:blob=>{if(!blob.size)return;if(this.profilePicturePreviewUrl)URL.revokeObjectURL(this.profilePicturePreviewUrl);this.profilePicturePreviewUrl=URL.createObjectURL(blob);},error:()=>{this.profilePicturePreviewUrl=null;}});}
  get progress():number{return this.step/7*100;}
  get stepLabel():string{return String(this.step).padStart(2,'0');}
  get formalEducations():EducationItem[]{return this.profile?.educations.filter(e=>e.type==='FORMAL')||[];}
  get trainings():EducationItem[]{return this.profile?.educations.filter(e=>e.type==='INFORMAL')||[];}
  get existingPortfolioFiles():PortfolioItem[]{return this.profile?.portfolios.filter(item=>item.type==='FILE')||[];}
  get stepTitle():string{return ['Informasi pribadi','Pendidikan','Pengalaman kerja','Pengalaman organisasi','Pelatihan dan sertifikasi','Informasi tambahan','CV dan portofolio'][this.step-1];}
  get stepDescription():string{return ['Lengkapi identitas, alamat, dan kontak yang dapat dihubungi.','Isi pendidikan terakhir beserta ijazah dan transkrip.','Ceritakan pengalaman, keahlian, dan pencapaian Anda.','Tambahkan organisasi yang pernah atau sedang Anda ikuti (opsional).','Isi pelatihan dan sertifikasi yang Anda miliki, atau centang bila tidak memiliki.','Kemampuan bahasa, minat kerja, ekspektasi gaji, dan ringkasan profil.','Unggah CV terbaru dan dokumen atau tautan portofolio Anda.'][this.step-1];}
  get age():number|null {
    if(!this.profile?.birthDate)return null;const date=new Date(this.profile.birthDate+'T00:00:00'),now=new Date();if(isNaN(date.getTime()) || date>now)return null;
    let age=now.getFullYear()-date.getFullYear();if(now.getMonth()<date.getMonth() || now.getMonth()===date.getMonth() && now.getDate()<date.getDate())age--;return age;
  }
  addEducation():void{this.profile.educations.push({clientKey:uid(),type:'FORMAL',level:'',institution:'',major:'',startYear:null,endYear:null,ipk:null,description:''});}
  removeEducation(i:number):void{const edu=this.formalEducations[i];this.profile.educations=this.profile.educations.filter(e=>e!==edu);this.removeUploads('education:'+edu.clientKey+':');}
  workDetails(exp:WorkExperienceItem):WorkDetails{return exp.details ||= {employmentType:'',industry:'',skills:[],tools:[],resignReason:''};}
  addExperience():void{this.profile.workExperiences.push({companyName:'',position:'',startDate:'',endDate:null,currentJob:false,description:'',details:{employmentType:'',industry:'',skills:[],tools:[],resignReason:''}});}
  toggleNoExperience():void{if(this.details.noExperience)this.profile.workExperiences=[];else if(!this.profile.workExperiences.length)this.addExperience();}
  /** Sertifikat bahasa bersifat opsional: kotak dicentang otomatis bila sertifikat sudah pernah diunggah. */
  hasLanguageCertificate(l:{key:string;hasCertificate?:boolean}):boolean{return l.hasCertificate ?? !!this.documentName('language:'+l.key+':certificate');}
  setLanguageCertificate(l:{key:string;hasCertificate?:boolean},checked:boolean):void{l.hasCertificate=checked;if(!checked)this.removeUploads('language:'+l.key+':');}
  addLanguage():void{this.details.languageSkills.push({key:uid(),name:'',proficiency:''});}
  addTraining():void{this.profile.educations.push({clientKey:uid(),type:'INFORMAL',level:'',institution:'',major:'',startYear:null,endYear:null,ipk:null,description:''});}
  removeTraining(i:number):void{const t=this.trainings[i];this.profile.educations=this.profile.educations.filter(e=>e!==t);this.removeUploads('education:'+t.clientKey+':');}
  toggleNoTraining():void{if(this.details.noTraining){this.trainings.forEach(t=>this.removeUploads('education:'+t.clientKey+':'));this.profile.educations=this.profile.educations.filter(e=>e.type!=='INFORMAL');}else if(!this.trainings.length)this.addTraining();}
  addTrainingCertification():void{this.details.trainingCertifications.push({key:uid(),name:'',issuingOrganization:'',issueDate:'',expiryDate:'',credentialId:'',credentialUrl:''});}
  removeTrainingCertification(index:number):void{const [cert]=this.details.trainingCertifications.splice(index,1);if(cert?.key)this.removeUploads('certification:'+cert.key+':');}
  toggleNoCertification():void{if(this.details.noCertification){this.details.trainingCertifications.forEach(c=>c.key&&this.removeUploads('certification:'+c.key+':'));this.details.trainingCertifications=[];}else if(!this.details.trainingCertifications.length)this.addTrainingCertification();}
  toggleNoLanguage():void{if(this.details.noLanguage){this.details.languageSkills.forEach(l=>this.removeUploads('language:'+l.key+':'));this.details.languageSkills=[];}else if(!this.details.languageSkills.length)this.addLanguage();}
  certificateKey(cert:{key?:string|null}):string{return 'certification:'+cert.key+':certificate';}
  removeLanguage(i:number):void{const [language]=this.details.languageSkills.splice(i,1);this.removeUploads('language:'+language.key+':');}
  removeUploads(prefix:string):void{this.supportingUploads=this.supportingUploads.filter(u=>!u.key.startsWith(prefix));}
  educationKey(edu:EducationItem,kind:string):string{return 'education:'+edu.clientKey+':'+kind;}
  documentNameFn=(key:string):string=>this.documentName(key);
  documentName(key:string):string{const pending=this.supportingUploads.find(u=>u.key===key)?.file.name;if(pending)return pending;if(this.removedDocKeys.includes(key))return '';return this.profile.supportingDocuments?.find(d=>d.key===key)?.originalName || '';}
  isPendingDoc(key:string):boolean{return this.supportingUploads.some(u=>u.key===key);}
  docPendingFn=(key:string):boolean=>this.isPendingDoc(key);
  /** Dokumen tersimpan yang dihapus; dikirim saat Selesai. */
  removedDocKeys:string[]=[];
  cvRemoved=false;
  filePreview:FilePreview|null=null;
  removeDocument(key:string):void{this.supportingUploads=this.supportingUploads.filter(u=>u.key!==key);if(this.profile.supportingDocuments?.some(d=>d.key===key)&&!this.removedDocKeys.includes(key))this.removedDocKeys=[...this.removedDocKeys,key];}
  previewDocument(key:string):void{const pending=this.supportingUploads.find(u=>u.key===key)?.file;if(pending){this.openPreview(pending,pending.name);return;}const doc=this.profile.supportingDocuments?.find(d=>d.key===key);if(!doc)return;this.portal.supportingDocument(key).subscribe({next:blob=>this.openPreview(blob,doc.originalName),error:()=>this.error='Dokumen gagal dibuka. Silakan coba lagi.'});}
  previewCv():void{if(this.cvFile){this.openPreview(this.cvFile,this.cvFile.name);return;}if(!this.profile.cvOriginalName)return;this.portal.cv().subscribe({next:blob=>this.openPreview(blob,this.profile.cvOriginalName||'CV'),error:()=>this.error='CV gagal diunduh. Silakan coba lagi.'});}
  removeCv():void{if(this.cvFile)this.cvFile=null;else this.cvRemoved=true;}
  removePortfolioFile(index:number):void{this.portfolioFiles=this.portfolioFiles.filter((_,i)=>i!==index);}
  previewPortfolioFile(file:File):void{this.openPreview(file,file.name);}
  private openPreview(blob:Blob,name:string):void{this.closePreview();this.filePreview={url:URL.createObjectURL(blob),name,type:blob.type};}
  closePreview():void{if(this.filePreview)URL.revokeObjectURL(this.filePreview.url);this.filePreview=null;}
  postalCodeChanged(code:string):void{this.details.postalCode=code;this.details.region='';this.postalRegions=[];this.postalError='';if(/^\d{5}$/.test(code))this.loadPostalRegions(code,true);else this.postalLoading=false;}
  private loadPostalRegions(code:string,changed:boolean):void {
    this.postalLoading=true;this.portal.postalCodes(code).subscribe({next:regions=>{
      if(this.details.postalCode!==code)return;this.postalLoading=false;this.postalRegions=regions;this.postalError=regions.length ? '' : 'Kode pos tidak ditemukan. Periksa kembali kode pos KTP Anda.';
      if(!changed && this.details.region && !regions.includes(this.details.region))this.details.region='';if(regions.length===1)this.details.region=regions[0];
    },error:()=>{if(this.details.postalCode===code){this.postalLoading=false;this.postalError='Wilayah gagal dimuat. Ketik kembali kode pos untuk mencoba lagi.';}}});
  }
  private selected(event:Event,extensions:string[],maxMb:number):File|null{const input=event.target as HTMLInputElement,file=input.files?.[0];if(!file)return null;this.error='';if(!this.validFile(file,extensions,maxMb)){input.value='';return null;}return file;}
  private validFile(file:File,extensions:string[],maxMb:number):boolean{if(!extensions.includes(file.name.split('.').pop()?.toLowerCase()||'') || !file.size || file.size>maxMb*1024*1024){this.error='File '+file.name+' harus berformat '+extensions.join(', ').toUpperCase()+' dan maksimal '+maxMb+' MB.';return false;}return true;}
  selectCv(event:Event):void{const file=this.selected(event,['pdf','jpg','jpeg','png'],10);if(file)this.cvFile=file;}
  selectProfilePicture(event:Event):void{const file=this.selected(event,['jpg','jpeg','png'],10);(event.target as HTMLInputElement).value='';if(file)this.cropSource=file;}
  cropSource:File|null=null;
  applyCroppedPhoto(file:File):void{this.cropSource=null;this.profilePicture=file;if(this.profilePicturePreviewUrl)URL.revokeObjectURL(this.profilePicturePreviewUrl);this.profilePicturePreviewUrl=URL.createObjectURL(file);}
  selectPortfolioFiles(event:Event):void{const input=event.target as HTMLInputElement,files=Array.from(input.files||[]);input.value='';this.error='';if(this.portfolioFiles.length+files.length>10){this.error='Maksimal 10 file portofolio.';return;}if(files.every(f=>this.validFile(f,['pdf','jpg','jpeg','png'],10)))this.portfolioFiles=[...this.portfolioFiles,...files];}
  async selectDocument(event:Event,key:string):Promise<void>{
    // PDF atau foto (JPG/PNG). Foto besar dari HP otomatis diperkecil agar muat di batas 2 MB.
    const input=event.target as HTMLInputElement,picked=input.files?.[0];if(!picked)return;this.error='';
    if(!['pdf','jpg','jpeg','png'].includes(picked.name.split('.').pop()?.toLowerCase()||'')){this.error='File '+picked.name+' harus berformat PDF, JPG, atau PNG.';input.value='';return;}
    const file=await shrinkImageToLimit(picked,2*1024*1024);
    if(!this.validFile(file,['pdf','jpg','jpeg','png'],2)){input.value='';return;}
    this.supportingUploads=this.supportingUploads.filter(u=>u.key!==key);this.supportingUploads.push({key,file});
  }
  goToCompletedStep(target:number):void{if(target<this.step){this.step=target;this.error='';}}
  previous():void{this.error='';this.step=Math.max(1,this.step-1);}
  next():void{const message=this.validateStep(this.step);const form=document.querySelector<HTMLElement>('.onboard-card');if(message){this.showError(message);return;}this.error='';clearRequired(form);clearFieldErrors(form);this.step=Math.min(7,this.step+1);}
  private text(value:unknown):boolean{return typeof value==='string' && !!value.trim();}
  private number(value:unknown):boolean{return value!==null && value!==undefined && value!=='' && Number.isFinite(Number(value)) && Number(value)>=0;}
  private url(value:string):boolean{try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}}
  /** Kolom yang salah pada validasi terakhir (nilai data-field di template), untuk menampilkan pesan di kolom itu. */
  errorField='';
  private bad(field:string,message:string):string{this.errorField=field;return message;}
  /** Pesan kesalahan tampil langsung di kolom yang salah; bila kolomnya tak ditemukan, tampil di bawah formulir. */
  private showError(message:string):void{
    const form=document.querySelector<HTMLElement>('.onboard-card');
    highlightRequired(form,!this.errorField);
    if(this.errorField && showFieldError(form,this.errorField,message)){this.error='';return;}
    this.error=message;
    if(this.errorField)highlightRequired(form);
  }
  validateStep(step:number):string {
    const p=this.profile,d=this.details;this.errorField='';
    if(step===1){
      if(!this.text(p.fullName))return this.bad('fullName','Nama lengkap wajib diisi.');
      if(!this.text(p.email))return 'Email wajib diisi.';
      if(!this.text(p.phone))return this.bad('phone','Nomor WhatsApp wajib diisi.');
      if(!/^\d{8,15}$/.test(String(p.phone).trim()))return this.bad('phone','Nomor WhatsApp harus 8–15 digit angka, tanpa spasi atau tanda +.');
      const nik=String(p.identityNumber??'').replace(/\s/g,'');
      if(!nik)return this.bad('nik','Nomor KTP (NIK) wajib diisi.');
      if(!/^\d+$/.test(nik))return this.bad('nik','NIK hanya boleh berisi angka.');
      if(nik.length!==16)return this.bad('nik','NIK harus 16 digit (sekarang '+nik.length+' digit).');
      p.identityNumber=nik;
      if(!d.gender)return this.bad('gender','Jenis kelamin wajib dipilih.');
      if(!p.religion)return this.bad('religion','Agama wajib dipilih.');
      if(!p.birthDate || this.age===null)return this.bad('birthDate','Tanggal lahir wajib diisi.');
      if(p.birthDate>this.today)return this.bad('birthDate','Tanggal lahir tidak boleh di masa depan.');
      if(this.age<17)return this.bad('birthDate','Usia minimal 17 tahun. Periksa kembali tanggal lahir Anda.');
      if(this.age>=100)return this.bad('birthDate','Periksa kembali tahun lahir Anda.');
      if(d.linkedinUrl && !this.url(d.linkedinUrl))return this.bad('linkedin','URL LinkedIn harus diawali https:// atau http://.');
      if(!this.text(p.citizenIdAddress))return this.bad('citizenIdAddress','Alamat sesuai KTP wajib diisi.');
      if(wordCount(p.citizenIdAddress)>40)return this.bad('citizenIdAddress','Alamat maksimal 40 kata.');
      if(!/^\d{5}$/.test(d.postalCode||''))return this.bad('postalCode','Kode pos harus 5 digit angka.');
      if(!this.text(d.region) || !this.postalRegions.includes(d.region))return this.bad('region','Pilih kelurahan, kecamatan, dan kota sesuai kode pos.');
      if(!p.sameAsCitizenIdAddress && !this.text(p.residentialAddress))return this.bad('residentialAddress','Alamat domisili wajib diisi.');
      if(!p.sameAsCitizenIdAddress && wordCount(p.residentialAddress)>40)return this.bad('residentialAddress','Alamat maksimal 40 kata.');
      if(!p.sameAsCitizenIdAddress && (!/^\d{5}$/.test(d.residentialPostalCode||'') || !this.text(d.residentialRegion||'')))return 'Lengkapi kode pos dan pilihan wilayah domisili.';
      if(!this.text(d.socialPlatform))return this.bad('socialPlatform','Platform media sosial wajib dipilih.');
      if(!this.text(d.socialUsername))return this.bad('socialUsername','Username media sosial wajib diisi.');
      cleanSocial(d);const socialProblem=socialError(d);if(socialProblem)return socialProblem;
    }
    if(step===2){const achievements=achievementsError(d,this.today);if(achievements)return achievements;if(!this.formalEducations.length)return 'Tambahkan pendidikan terakhir.';for(const e of this.formalEducations){
      if(wordCount(e.description)>80)return 'Proyek atau penghargaan maksimal 80 kata.';
      if(!e.level || !this.text(e.institution) || !this.text(e.major) || !this.number(e.ipk))return 'Jenjang, institusi, jurusan, dan IPK / nilai wajib diisi.';
      if(!Number.isInteger(e.startYear) || !Number.isInteger(e.endYear) || Number(e.startYear)<1900 || Number(e.endYear)<Number(e.startYear) || Number(e.endYear)>this.currentYear)return 'Tahun pendidikan harus valid dan tahun selesai tidak boleh sebelum tahun mulai.';
      if(!this.documentName(this.educationKey(e,'diploma')) || !this.documentName(this.educationKey(e,'transcript')))return 'Ijazah dan transkrip wajib diunggah untuk setiap pendidikan (PDF/JPG/PNG, maks. 2 MB).';
    }}
    if(step===3 && !d.noExperience){if(!p.workExperiences.length)return 'Tambahkan pengalaman kerja atau pilih belum memiliki pengalaman.';for(const e of p.workExperiences){const w=this.workDetails(e);
      if(wordCount(e.description)>120)return 'Tugas dan pencapaian maksimal 120 kata.';if(wordCount(w.resignReason)>50)return 'Alasan berhenti maksimal 50 kata.';
      if(!this.text(e.companyName) || !this.text(e.position) || !w.employmentType || !this.text(w.industry) || !this.text(e.description) || !w.skills.length || !w.tools.length)return 'Lengkapi perusahaan, posisi, status, industri, deskripsi, skill, dan tools.';
      if(!e.startDate || e.startDate>this.today || !e.currentJob && (!e.endDate || e.endDate<e.startDate || e.endDate>this.today || !this.text(w.resignReason)))return 'Periksa bulan dan tahun kerja serta alasan resign. Tahun selesai tidak boleh sebelum mulai.';
    }}
    if(step===4){const organizations=organizationsError(d,this.today);if(organizations)return organizations;}
    if(step===5){
      if(!d.noTraining){
        if(!this.trainings.length)return 'Tambahkan pelatihan atau centang tidak memiliki pelatihan.';
        for(const t of this.trainings){
          if(!this.trainingTypes.includes(t.level||'') || !this.text(t.major) || !this.text(t.institution))return 'Jenis, nama pelatihan, dan penyelenggara wajib diisi.';
          if(!Number.isInteger(t.startYear) || Number(t.startYear)<1900 || Number(t.startYear)>this.currentYear)return 'Tahun pelatihan harus valid.';
        }
      }
      if(!d.noCertification){
        if(!d.trainingCertifications.length)return 'Tambahkan sertifikasi atau centang tidak memiliki sertifikasi.';
        for(const c of d.trainingCertifications){
          if(!this.text(c.name) || !this.text(c.issuingOrganization) || !this.text(c.credentialId) || !c.issueDate || !c.expiryDate)return 'Lengkapi nama, penyelenggara atau institusi penerbit, nomor, dan masa berlaku sertifikasi.';
          if(c.expiryDate<c.issueDate)return 'Masa berlaku sertifikasi: tanggal akhir tidak boleh sebelum tanggal mulai.';
          if(!this.documentName(this.certificateKey(c)))return 'Upload sertifikat wajib diisi untuk setiap sertifikasi (PDF/JPG/PNG, maks. 2 MB).';
        }
      }
    }
    if(step===6){if(wordCount(p.about)>150)return 'Ringkasan profil maksimal 150 kata.';if(!this.number(p.expectedSalary))return this.bad('salaryMin','Isi ekspektasi gaji minimum.');if(!this.number(d.expectedSalaryMax))return this.bad('salaryMax','Isi ekspektasi gaji maksimum.');if(Number(d.expectedSalaryMax)<Number(p.expectedSalary))return this.bad('salaryMax','Gaji maksimum harus sama atau lebih besar dari minimum.');if(p.currentSalary!=null && !this.number(p.currentSalary))return 'Isi rentang ekspektasi gaji yang valid. Maksimum harus sama atau lebih besar dari minimum.';if(!p.jobInterests.length || !p.preferredLocations.length || !this.text(p.source))return 'Fungsi, lokasi yang diminati, dan sumber informasi wajib diisi.';if(!d.noLanguage && (!d.languageSkills.length || d.languageSkills.some(l=>!this.text(l.name) || !l.proficiency)))return 'Bahasa dan tingkat penguasaan wajib diisi, atau centang tidak memiliki keahlian berbahasa.';if(!d.noLanguage && d.languageSkills.some(l=>this.hasLanguageCertificate(l) && !this.documentName('language:'+l.key+':certificate')))return 'Upload sertifikat bahasa untuk bahasa yang dicentang memiliki sertifikat (PDF/JPG/PNG, maks. 2 MB), atau hilangkan centangnya.';if(!p.termsAccepted)return this.bad('terms','Centang persetujuan syarat dan ketentuan untuk melanjutkan.');}
    if(step===7){if(!this.cvFile && (!p.cvOriginalName || this.cvRemoved))return 'Upload CV terlebih dahulu.';if(!this.profilePicture && !p.profilePictureOriginalName)return 'Foto profil wajib diunggah (JPG atau PNG, maks. 10 MB).';if(this.portfolioLinks.some(l=>l.url.trim() && !this.url(l.url.trim())))return 'URL tautan portofolio harus diawali http:// atau https://.';}
    return '';
  }
  /** Judul tautan tidak lagi diisi pengguna; dipakai nama situsnya agar tetap terbaca di back office. */
  private linkTitle(url:string):string{try{return new URL(url).hostname.replace(/^www\./,'').slice(0,200)||'Portofolio';}catch{return 'Portofolio';}}
  finish():void {
    if(this.saving)return;for(let step=1;step<=7;step++){const error=this.validateStep(step);if(error){const field=this.errorField;this.step=step;this.error='';setTimeout(()=>{this.errorField=field;this.showError(error);});return;}}
    this.error='';this.saving=true;this.profile.portfolios=[...this.profile.portfolios.filter(p=>p.type!=='LINK'),...this.portfolioLinks.filter(p=>p.url.trim()).map(p=>({type:'LINK',title:this.linkTitle(p.url.trim()),url:p.url.trim()}))];
    this.profile.tools=Array.from(new Set(this.profile.workExperiences.flatMap(exp=>this.workDetails(exp).tools))).slice(0,20);
    this.profile.relatedIndustries=Array.from(new Set(this.profile.workExperiences.map(exp=>this.workDetails(exp).industry))).slice(0,3);
    this.profile.languanges=this.details.languageSkills.map(l=>l.name).join(', ');this.profile.relatedJobPositions=[...this.profile.jobInterests];
    this.portal.saveProfile(this.profile,this.profilePicture,this.cvFile,this.portfolioFiles,this.supportingUploads,this.removedDocKeys)
      .pipe(timeout({first:5*60_000}))
      .subscribe({next:()=>{
        // Data sudah tersimpan di server. Bersihkan draf; jangan sampai error kecil di sini membuat tombol "Menyimpan…" macet.
        try{this.removedDocKeys=[];this.cvRemoved=false;this.draftReady=false;this.draft?.clear();this.supportingUploads=[];this.cvFile=null;this.profilePicture=null;this.portfolioFiles=[];}catch(e){console.error(e);}
        if(this.auth.session?.onboardingCompleted){this.showDone();return;}
        this.auth.completeOnboarding().pipe(timeout({first:60_000})).subscribe({next:()=>this.showDone(),error:err=>{this.saving=false;this.error=apiErrorMessage(err, 'Status onboarding gagal diperbarui. Data tersimpan; silakan coba lagi.');}});
      },error:err=>{this.saving=false;this.error=err instanceof TimeoutError
        ?'Penyimpanan memakan waktu terlalu lama. Data Anda aman tersimpan di perangkat ini — periksa jaringan lalu tekan Simpan lagi.'
        :(navigator.onLine===false||err?.status===0)?'Koneksi terputus. Data Anda aman tersimpan di perangkat ini — periksa jaringan lalu tekan Simpan lagi.':(apiErrorMessage(err, 'Profil gagal disimpan. Data tetap tersimpan di perangkat ini; coba lagi.'));}});
  }
  /** Layar "Terima kasih" lalu otomatis ke portal (atau halaman asal) setelah beberapa detik. */
  private showDone():void{
    this.saving=false;this.error='';this.done=true;
    try{window.scrollTo({top:0,behavior:'smooth'});}catch{/* abaikan */}
    if(this.editing){this.goNext();return;}
    this.redirectIn=6;
    this.redirectTimer=setInterval(()=>{this.redirectIn--;if(this.redirectIn<=0)this.goNext();},1000);
  }
  goNext():void{if(this.redirectTimer){clearInterval(this.redirectTimer);this.redirectTimer=undefined;}this.router.navigateByUrl(this.returnUrl).then(ok=>{if(!ok)window.location.assign(this.returnUrl.replace(/^\//,''));});}
}
