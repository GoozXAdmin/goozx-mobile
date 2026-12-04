/** Policy text copied from the website's privacy and AML policy pages (English only on the website too). */
export type LegalSection = { title: string; paras: string[] };

export const PRIVACY: LegalSection[] = [
  {
    title: "Information We Collect",
    paras: [
      "We collect personal information necessary to provide our services effectively and in compliance with applicable laws. This includes:",
      "Identification details: full name, date of birth, address",
      "Contact information: email address, phone number",
      "Identity verification documents: government-issued IDs (KYC)",
      "Transaction information: recipient details, transfer amounts, payment methods",
      "Technical data: IP address, device type, browsing activity",
    ],
  },
  {
    title: "How We Use Your Information",
    paras: [
      "Transfers: Facilitate secure and reliable money transfers.",
      "Verification: Verify your identity (KYC requirements).",
      "Fraud Prevention: Detect and prevent fraud across all airX services.",
      "Compliance: Comply with legal and regulatory obligations.",
      "Optimization: Use aggregated/anonymized data to improve features.",
    ],
  },
  {
    title: "Sharing Your Information",
    paras: [
      "We may share your information with trusted partners where necessary to provide our services and meet legal requirements.",
      "Financial institutions",
      "Payment processors",
      "Identity verification providers",
      "Regulatory authorities",
      "We do not sell or rent your personal information to third parties.",
      "All third parties are bound by strict confidentiality obligations.",
    ],
  },
  {
    title: "Data Security",
    paras: [
      "We implement industry-standard security measures to keep your data safe: Encryption, Secure Storage, and Access Controls.",
      "Note: No system is completely secure. Users are encouraged to take appropriate precautions when using online services.",
    ],
  },
  {
    title: "Your Rights",
    paras: [
      "Access & Correct: Update your personal info anytime.",
      "Request Deletion: Subject to legal requirements.",
      "Contact Support: Official channels for concerns.",
    ],
  },
  {
    title: "Policy Updates",
    paras: [
      "We may update this Privacy Policy periodically to reflect changes in our practices, technology, or legal requirements.",
      "Continued use of our platform after updates constitutes acceptance of the revised policy.",
    ],
  },
];

export const AML: LegalSection[] = [
  {
    title: "Our Commitment",
    paras: [
      "We are fully committed to preventing money laundering, terrorist financing, and other financial crimes. Our policy is designed in accordance with United States regulations and international standards, including recommendations from the Financial Action Task Force (FATF).",
      "US Regulatory Alignment",
      "Risk-Based Framework",
    ],
  },
  {
    title: "Customer Due Diligence",
    paras: [
      "We implement a comprehensive Customer Due Diligence (CDD) process to ensure platform integrity.",
      "Standard CDD verifies customer identity through reliable and independent documentation and assesses risk profiles.",
      "Enhanced Due Diligence is applied to higher-risk customers or transactions involving additional verification and rigorous monitoring.",
    ],
  },
  {
    title: "Transaction Monitoring",
    paras: [
      "We continuously monitor transactions to identify unusual or suspicious activity, such as:",
      "Unusually large money transfers relative to profile.",
      "Frequent transactions structured to avoid reporting thresholds.",
      "Activity inconsistent with a user's established risk profile.",
      "Our systems combine automated AI tools with manual review processes for maximum accuracy.",
    ],
  },
  {
    title: "Reporting & Screening",
    paras: [
      "We are required by law to report suspicious transactions to relevant regulatory and law enforcement authorities.",
      "We conduct sanctions screening against global watchlists.",
    ],
  },
  {
    title: "Record Keeping",
    paras: [
      "All customer and transaction records are securely maintained for the period required by law. These records support regulatory reporting, internal audits, and investigations.",
      "We follow a risk-based approach, allocating greater scrutiny to higher-risk jurisdictions and profiles.",
    ],
  },
  {
    title: "Employee Training",
    paras: [
      "Our employees receive regular training on AML compliance, fraud prevention, and regulatory requirements. We are committed to maintaining a strong culture of compliance and continuous improvement of our internal controls.",
    ],
  },
  {
    title: "User Compliance",
    paras: [
      "By using airX, you agree to comply with all applicable laws. You acknowledge that we may take necessary actions, including transaction delays, account suspension, or reporting to authorities, to fulfill our legal obligations and protect the integrity of our services.",
    ],
  },
];

/** Terms of service come from the website's translations (available in all three languages). */
export const TERMS_KEYS: { title: string; body: string[]; items?: string[] }[] = [
  { title: "termsAgreementTitle", body: ["termsAgreementBody", "termsAgreementWarning"] },
  {
    title: "termsEligibilityTitle",
    body: [
      "termsEligibilityIntro",
      "termsInfoAccuracyTitle",
      "termsInfoAccuracyBody",
      "termsAccountSecurityTitle",
      "termsAccountSecurityBody",
    ],
  },
  {
    title: "termsServicesTitle",
    body: ["termsServicesIntro", "termsServicesNote"],
    items: ["termsServicesTag1", "termsServicesTag2", "termsServicesTag3"],
  },
  { title: "termsFeesTitle", body: ["termsFeesIntro", "termsMarketNoticeTitle", "termsMarketNoticeBody"] },
  {
    title: "termsConductTitle",
    body: ["termsConductIntro", "termsConductFooter"],
    items: ["termsConductItem1", "termsConductItem2", "termsConductItem3"],
  },
  {
    title: "termsTerminationTitle",
    body: ["termsTerminationIntro", "termsTerminationFooter"],
    items: ["termsTerminationItem1", "termsTerminationItem2", "termsTerminationItem3"],
  },
  {
    title: "termsLiabilityTitle",
    body: ["termsLiabilityIntro", "termsLiabilityNote"],
    items: ["termsLiabilityItem1", "termsLiabilityItem2", "termsLiabilityItem3"],
  },
  { title: "termsModificationsTitle", body: ["termsModificationsIntro", "termsModificationsNote"] },
];
