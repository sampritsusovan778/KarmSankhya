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
  navCopilot: string;
  navAnalytics: string;
  navAudit: string;
  navSync: string;
  headingSyncConsole: string;
  headingCompetencies: string;
  headingGaps: string;
  headingCatalog: string;
  headingIdp: string;
  headingAssessments: string;
  headingCopilot: string;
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
    navCatalog: "Catalog",
    navIdp: "My IDP",
    navAssessments: "Assessments",
    navCopilot: "Study Copilot",
    navAnalytics: "Analytics",
    navAudit: "Audit Trail",
    navSync: "iGOT Sync",
    headingSyncConsole: "iGOT Sync & Job Queue Console",
    headingCompetencies: "FRAC Matrix & Evidence Ledger",
    headingGaps: "Skill Gap Analysis & Baseline Diagnostics",
    headingCatalog: "Unified Learning Catalog (iGOT & NSSTA TPAC)",
    headingIdp: "Individual Development Plan (IDP)",
    headingAssessments: "Governed Assessments & Training Materials",
    headingCopilot: "Scoped RAG Study Copilot",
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
    navCatalog: "कैटलॉग",
    navIdp: "मेरी IDP",
    navAssessments: "मूल्यांकन",
    navCopilot: "अध्ययन कोपायलट",
    navAnalytics: "विश्लेषण",
    navAudit: "ऑडिट ट्रेल",
    navSync: "iGOT सिंक",
    headingSyncConsole: "iGOT सिंक एवं जॉब कतार कंसोल",
    headingCompetencies: "FRAC दक्षता मैट्रिक्स एवं साक्ष्य बही",
    headingGaps: "कौशल अंतराल विश्लेषण एवं आधारभूत निदान",
    headingCatalog: "एकीकृत शिक्षण कैटलॉग (iGOT और NSSTA TPAC)",
    headingIdp: "व्यक्तिगत विकास योजना (IDP)",
    headingAssessments: "नियंत्रित मूल्यांकन एवं प्रशिक्षण सामग्री",
    headingCopilot: "सीमित RAG अध्ययन कोपायलट",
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
