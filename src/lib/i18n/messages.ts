export type Locale = "en" | "hi";

export interface Messages {
  appName: string;
  tagline: string;
  signIn: string;
  signOut: string;
  email: string;
  password: string;
  welcome: string;
  navOverview: string;
  navCompetencies: string;
  navGaps: string;
  navCatalog: string;
  navIdp: string;
  navAssessments: string;
  navAnalytics: string;
  navAudit: string;
  navSync: string;
  navTraineeCompetencies: string;
  navMaterialStudio: string;
  navSmeReview: string;
  navIdpVerification: string;
  navGroupIntelligence: string;
  navGroupContent: string;
  navGroupSystem: string;
  navCommandOverview: string;
  navWorkforceDirectory: string;
  navBenchmarksImport: string;
  navLibraryBatches: string;
  navSmeIntegrityAudit: string;
  navMaterialStudioShort: string;
  navTraineeIdpOversight: string;
  navSyncJobs: string;
  headingSyncConsole: string;
  headingCompetencies: string;
  timelineHeading: string;
  headingGaps: string;
  headingCatalog: string;
  headingIdp: string;
  headingAssessments: string;
  headingAnalytics: string;
  actionReviewGaps: string;
  actionOpenIdp: string;
  actionTakeExam: string;
  actionSmeQueue: string;
  actionSyncConsole: string;
  skipToContent: string;
  languageLabel: string;
  division: string;
  cadre: string;
  role: string;
  demoAccountsTitle: string;
  auditEmpty: string;
  accessDenied: string;
  invalidCredentials: string;
  authBoundaryNote: string;
}

export const MESSAGES: Record<Locale, Messages> = {
  en: {
    appName: "SankhyaKarm",
    tagline: "Skill Intelligence & Competency Management Platform for India's Official Statistical System",
    signIn: "Sign in",
    signOut: "Sign out",
    email: "Official Email",
    password: "Password",
    welcome: "Welcome",
    navOverview: "Overview",
    navCompetencies: "Competencies",
    navGaps: "Gaps & Diagnostics",
    navCatalog: "Library",
    navIdp: "My IDP",
    navAssessments: "Assessments",
    navAnalytics: "Analytics",
    navAudit: "Audit Trail",
    navSync: "iGOT Sync",
    navTraineeCompetencies: "Trainees & Competencies",
    navMaterialStudio: "Material & MCQ Studio",
    navSmeReview: "SME Review & Integrity",
    navIdpVerification: "Trainee IDP Verification",
    navGroupIntelligence: "Intelligence",
    navGroupContent: "Content & Delivery",
    navGroupSystem: "System & Compliance",
    navCommandOverview: "Command Overview",
    navWorkforceDirectory: "Workforce Directory",
    navBenchmarksImport: "Benchmarks & Import",
    navLibraryBatches: "Library & TPAC Batches",
    navSmeIntegrityAudit: "SME & Integrity Audit",
    navMaterialStudioShort: "Material Studio",
    navTraineeIdpOversight: "Trainee IDP Oversight",
    navSyncJobs: "iGOT Sync & Jobs",
    headingSyncConsole: "iGOT Sync & Job Queue Console",
    headingCompetencies: "FRAC Matrix & Evidence Ledger",
    timelineHeading: "Timeline",
    headingGaps: "Skill Gap Analysis & Baseline Diagnostics",
    headingCatalog: "Unified Learning Library (Courses, Lectures & Manuals)",
    headingIdp: "Individual Development Plan (IDP)",
    headingAssessments: "Proctored Assessments & SME Governance",
    headingAnalytics: "Workforce Readiness & Role Analytics",
    actionReviewGaps: "Review Skill Gaps",
    actionOpenIdp: "Open My IDP",
    actionTakeExam: "Take Active Assessment",
    actionSmeQueue: "SME Review Queue",
    actionSyncConsole: "Sync & Job Console",
    skipToContent: "Skip to main content",
    languageLabel: "Language",
    division: "Division",
    cadre: "Cadre",
    role: "Role",
    demoAccountsTitle: "Seeded Demo Accounts",
    auditEmpty: "No audit events recorded yet.",
    accessDenied: "Access denied for your role or division scope.",
    invalidCredentials: "Invalid email or password.",
    authBoundaryNote: "Local credential auth active via OIDC/SAML-ready boundary (Jan Parichay SSO deferred post-v1).",
  },
  hi: {
    appName: "संख्याकर्म",
    tagline: "भारत की आधिकारिक सांख्यिकी प्रणाली के लिए कौशल बुद्धिमत्ता एवं दक्षता प्रबंधन मंच",
    signIn: "साइन इन करें",
    signOut: "साइन आउट करें",
    email: "आधिकारिक ईमेल",
    password: "पासवर्ड",
    welcome: "स्वागत है",
    navOverview: "अवलोकन",
    navCompetencies: "दक्षताएँ",
    navGaps: "अंतराल एवं निदान",
    navCatalog: "पुस्तकालय",
    navIdp: "मेरी IDP",
    navAssessments: "मूल्यांकन",
    navAnalytics: "विश्लेषण",
    navAudit: "ऑडिट ट्रेल",
    navSync: "iGOT सिंक",
    navTraineeCompetencies: "प्रशिक्षु एवं दक्षताएँ",
    navMaterialStudio: "सामग्री एवं MCQ स्टूडियो",
    navSmeReview: "SME समीक्षा एवं अखंडता",
    navIdpVerification: "प्रशिक्षु IDP सत्यापन",
    navGroupIntelligence: "बुद्धिमत्ता",
    navGroupContent: "सामग्री एवं वितरण",
    navGroupSystem: "प्रणाली एवं अनुपालन",
    navCommandOverview: "कमांड अवलोकन",
    navWorkforceDirectory: "कार्यबल निर्देशिका",
    navBenchmarksImport: "मानक एवं आयात",
    navLibraryBatches: "पुस्तकालय एवं TPAC बैच",
    navSmeIntegrityAudit: "SME एवं अखंडता ऑडिट",
    navMaterialStudioShort: "सामग्री स्टूडियो",
    navTraineeIdpOversight: "प्रशिक्षु IDP निगरानी",
    navSyncJobs: "iGOT सिंक एवं जॉब्स",
    headingSyncConsole: "iGOT सिंक एवं जॉब कतार कंसोल",
    headingCompetencies: "FRAC दक्षता मैट्रिक्स एवं साक्ष्य बही",
    timelineHeading: "समयरेखा",
    headingGaps: "कौशल अंतराल विश्लेषण एवं आधारभूत निदान",
    headingCatalog: "एकीकृत शिक्षण पुस्तकालय (पाठ्यक्रम, व्याख्यान एवं मार्गदर्शिकाएँ)",
    headingIdp: "व्यक्तिगत विकास योजना (IDP)",
    headingAssessments: "निरीक्षित मूल्यांकन एवं SME शासन",
    headingAnalytics: "कार्यबल तत्परता एवं भूमिका विश्लेषण",
    actionReviewGaps: "कौशल अंतराल देखें",
    actionOpenIdp: "मेरी IDP खोलें",
    actionTakeExam: "सक्रिय मूल्यांकन दें",
    actionSmeQueue: "SME समीक्षा कतार",
    actionSyncConsole: "सिंक एवं जॉब कंसोल",
    skipToContent: "मुख्य सामग्री पर जाएं",
    languageLabel: "भाषा",
    division: "प्रभाग",
    cadre: "कैडर",
    role: "भूमिका",
    demoAccountsTitle: "डेमो खाते",
    auditEmpty: "अभी तक कोई ऑडिट घटना दर्ज नहीं हुई है।",
    accessDenied: "आपकी भूमिका या प्रभाग क्षेत्र के लिए पहुँच अस्वीकृत है।",
    invalidCredentials: "अमान्य ईमेल या पासवर्ड।",
    authBoundaryNote: "OIDC/SAML-तैयार सीमा के माध्यम से स्थानीय प्रमाणीकरण सक्रिय है।",
  },
};

export function normalizeLocale(value?: string | null): Locale {
  return value === "hi" ? "hi" : "en";
}
