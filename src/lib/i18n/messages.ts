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
  navCatalog: string;
  navAssessments: string;
  navCopilot: string;
  navAudit: string;
  skipToContent: string;
  languageLabel: string;
  division: string;
  cadre: string;
  role: string;
  demoAccountsTitle: string;
  phaseBadge: string;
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
    navCatalog: "Catalog & IDP",
    navAssessments: "Assessments",
    navCopilot: "Study Copilot",
    navAudit: "Audit Trail",
    skipToContent: "Skip to main content",
    languageLabel: "Language",
    division: "Division",
    cadre: "Cadre",
    role: "Role",
    demoAccountsTitle: "Seeded Demo Accounts",
    phaseBadge: "Phase 1 Foundation",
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
    navCatalog: "कैटलॉग और IDP",
    navAssessments: "मूल्यांकन",
    navCopilot: "अध्ययन कोपायलट",
    navAudit: "ऑडिट ट्रेल",
    skipToContent: "मुख्य सामग्री पर जाएं",
    languageLabel: "भाषा",
    division: "प्रभाग",
    cadre: "कैडर",
    role: "भूमिका",
    demoAccountsTitle: "डेमो खाते",
    phaseBadge: "चरण 1 आधार",
    auditEmpty: "अभी तक कोई ऑडिट घटना दर्ज नहीं हुई है।",
    accessDenied: "आपकी भूमिका या प्रभाग क्षेत्र के लिए पहुँच अस्वीकृत है।",
    invalidCredentials: "अमान्य ईमेल या पासवर्ड।",
    authBoundaryNote: "OIDC/SAML-तैयार सीमा के माध्यम से स्थानीय प्रमाणीकरण सक्रिय है।",
  },
};

export function normalizeLocale(value?: string | null): Locale {
  return value === "hi" ? "hi" : "en";
}
