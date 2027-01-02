import { Fragment, type ReactNode, useState } from 'react';
import tressleOgCard from '../../assets/tressle-og.png';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';

export type LegalMode = 'terms' | 'privacy' | 'cookies' | 'license';

interface LegalViewProps {
  mode: LegalMode;
  onSwitchMode: (next: LegalMode) => void;
  onOpenSettings?: () => void;
  onNotify?: (msg: string) => void;
}

interface LegalSubsection {
  heading: string;
  statusNote?: string;
  paragraphs?: string[];
  bullets?: string[];
  afterBullets?: string[];
}

interface LegalSection {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  numbered?: string[];
  afterBullets?: string[];
  subsections?: LegalSubsection[];
}

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'tos-1',
    number: '1',
    title: 'About Tressle',
    paragraphs: [
      'Tressle is a digital platform designed to provide developers, designers, creators, and other technology professionals with access to development resources.',
      'These resources may include:',
    ],
    bullets: [
      'User interface (UI) designs and design systems.',
      'Code snippets and programming examples.',
      'Reusable components and libraries.',
      'Development patterns and implementation references.',
      'Website and application templates.',
      'Creative and technical resources.',
      'Community-contributed materials.',
      'Other digital resources intended to support software development and design.',
    ],
    afterBullets: [
      'Tressle may introduce, modify, expand, or discontinue features as the platform evolves.',
      'Platform Operator: INTEC',
      'Contact: pendivsupport@gmail.com',
      'Website: https://tressles.vercel.app',
    ],
  },
  {
    id: 'tos-2',
    number: '2',
    title: 'Eligibility and Account Registration',
    paragraphs: [
      'You must satisfy the minimum age requirements applicable to your jurisdiction and the platform before creating an account.',
      'If you are below the age of legal majority in your jurisdiction, you may use Tressle only where legally permitted and with any required parent or legal guardian authorization.',
      'When registering, you agree to:',
    ],
    bullets: [
      'Provide accurate and current information.',
      'Maintain the confidentiality of your login credentials.',
      'Keep your account information updated.',
      'Protect your account against unauthorized access.',
      'Notify Tressle if you suspect account compromise.',
      'Accept responsibility for activities conducted through your account, subject to applicable law.',
    ],
    afterBullets: [
      'Tressle may provide several authentication methods, including:',
      'Email and password · Google authentication · GitHub authentication · Microsoft authentication · Passkeys and other authentication methods introduced by Tressle.',
      'The availability of authentication methods may change.',
      "You must not impersonate another person, create accounts through deceptive means, or use another person's credentials without authorization.",
    ],
  },
  {
    id: 'tos-3',
    number: '3',
    title: 'User Accounts and Security',
    paragraphs: [
      'You are responsible for maintaining reasonable security over your account.',
      'Tressle may implement security mechanisms such as:',
    ],
    bullets: [
      'Email verification.',
      'Multi-factor authentication.',
      'Password recovery.',
      'Session management.',
      'Suspicious login detection.',
      'Account security notifications.',
      'Account access restrictions.',
    ],
    afterBullets: [
      'Tressle reserves the right to temporarily restrict account access when necessary to investigate suspected security incidents, prevent abuse, or protect users and the platform.',
    ],
  },
  {
    id: 'tos-4',
    number: '4',
    title: 'Acceptable Use',
    paragraphs: [
      'You agree to use Tressle responsibly, lawfully, and in accordance with these Terms.',
      'You must not:',
    ],
    numbered: [
      'Use Tressle to conduct fraudulent, deceptive, or illegal activities.',
      'Upload malicious software, malware, viruses, or harmful code.',
      'Attempt unauthorized access to Tressle systems, accounts, or infrastructure.',
      'Exploit vulnerabilities or interfere with platform operations.',
      'Distribute stolen, unlawfully obtained, or unauthorized intellectual property.',
      'Copy, scrape, harvest, or extract platform resources through unauthorized automated methods.',
      'Manipulate platform features, rankings, reviews, downloads, or engagement.',
      'Harass, threaten, impersonate, or abuse other users.',
      'Publish phishing links, scams, or deceptive material.',
      'Circumvent authentication, access controls, licensing restrictions, or subscription limitations.',
      "Interfere with other users' ability to access or use Tressle.",
      'Use Tressle in violation of applicable laws or regulations.',
    ],
    afterBullets: [
      'Tressle may investigate suspected violations and take appropriate enforcement action.',
    ],
  },
  {
    id: 'tos-5',
    number: '5',
    title: 'Platform Resources and Licensing',
    paragraphs: [
      'Tressle may provide resources created by Tressle, its contributors, third-party creators, or other authorized sources.',
      'Each resource may have its own license or usage conditions.',
      'Depending on the applicable license, resources may be:',
    ],
    bullets: [
      'Free to use.',
      'Available for personal projects.',
      'Available for commercial projects.',
      'Available for modification.',
      'Available for redistribution under specified conditions.',
      'Restricted to particular users, plans, or purposes.',
    ],
    afterBullets: [
      'You must review and comply with the license attached to each resource.',
      "Unless expressly authorized by the applicable license, you must not: redistribute resources as standalone products, resell downloaded resources without authorization, claim another creator's work as your own, remove copyright or attribution notices, or use resources in ways prohibited by their licenses.",
      'Access to a resource does not automatically transfer ownership of its underlying intellectual property.',
    ],
  },
  {
    id: 'tos-6',
    number: '6',
    title: 'Intellectual Property Rights',
    subsections: [
      {
        heading: '6.1 Tressle Intellectual Property',
        paragraphs: [
          'All platform software, interface designs, trademarks, logos, branding, documentation, editorial content, and proprietary systems provided by Tressle remain the intellectual property of Tressle or its respective licensors.',
          'Except as expressly granted under these Terms or an applicable license, no rights or licenses are transferred to you.',
        ],
      },
      {
        heading: '6.2 User-Generated Content',
        paragraphs: [
          'You retain ownership of original content, components, templates, or materials you submit to Tressle ("User Content").',
          'By submitting User Content, you grant Tressle a worldwide, non-exclusive, royalty-free license to host, store, reproduce, display, format, and distribute your User Content solely as needed to operate, maintain, and promote the platform in accordance with your selected license.',
          'You represent and warrant that you hold all rights necessary to submit User Content and that it does not infringe third-party rights or violate applicable law.',
        ],
      },
      {
        heading: '6.3 Reporting Intellectual Property Violations',
        paragraphs: [
          'Tressle respects intellectual property rights and responds to valid infringement notices. If you believe content on Tressle infringes your copyright, trademark, or other rights, please send a detailed notice identifying the work, the allegedly infringing material, and your contact information to our official contact address.',
        ],
      },
    ],
  },
  {
    id: 'tos-7',
    number: '7',
    title: 'User Contributions and Community',
    paragraphs: [
      'Community features such as discussions, showcases, comments, and feature requests are provided to foster constructive collaboration.',
      'Tressle does not guarantee the accuracy, completeness, or suitability of community-submitted materials and is not obligated to pre-screen user submissions, though Tressle may remove or moderate content that violates these Terms.',
    ],
  },
  {
    id: 'tos-8',
    number: '8',
    title: 'Third-Party Services and Integrations',
    paragraphs: [
      'Tressle integrates with third-party services, including identity providers (such as Google and GitHub), external hosting infrastructure, and linked tools.',
      "Your use of third-party services is governed by those providers' respective terms and privacy policies. Tressle is not responsible for the availability, accuracy, or practices of third-party platforms.",
    ],
  },
  {
    id: 'tos-9',
    number: '9',
    title: 'Subscriptions and Payments',
    paragraphs: [
      'Certain Tressle resources, collections, or features may be offered on a paid or subscription basis.',
      'Prices, billing cycles, taxes, and refund eligibility are disclosed prior to completing any transaction. Paid licenses remain subject to the specific license terms associated with each purchased item or plan.',
    ],
  },
  {
    id: 'tos-10',
    number: '10',
    title: 'Availability and Changes to the Platform',
    paragraphs: [
      'Tressle strives to maintain reliable platform availability but does not guarantee uninterrupted or error-free operation.',
      'Maintenance, upgrades, security patches, or technical events may result in temporary downtime. Features, endpoints, or resource availability may be modified or retired as the platform develops.',
    ],
  },
  {
    id: 'tos-11',
    number: '11',
    title: 'Suspension and Termination',
    paragraphs: [
      'You may stop using Tressle or close your account at any time.',
      'Tressle may suspend or terminate your access if you materially breach these Terms, compromise platform security, engage in prohibited activity, or if required by law. Sections that by their nature should survive termination—including intellectual property, disclaimers, limitation of liability, indemnification, and governing law—will remain in effect.',
    ],
  },
  {
    id: 'tos-12',
    number: '12',
    title: 'Disclaimers',
    paragraphs: [
      'Tressle and all platform resources are provided on an "as is" and "as available" basis to the maximum extent permitted by applicable law.',
      'Tressle disclaims all implied warranties, including merchantability, fitness for a particular purpose, non-infringement, and uninterrupted availability. You remain responsible for testing and validating code, components, and templates before deploying them in production environments.',
    ],
  },
  {
    id: 'tos-13',
    number: '13',
    title: 'Limitation of Liability',
    paragraphs: [
      'To the fullest extent permitted by applicable law, Tressle and its operators, affiliates, and contributors shall not be liable for indirect, incidental, consequential, special, or punitive damages, or for loss of profits, data, or goodwill arising from your use of the platform.',
      "Where liability cannot be excluded by law, Tressle's aggregate liability shall not exceed the greater of the total fees paid by you to Tressle in the twelve (12) months preceding the claim or the minimum amount required by applicable law.",
    ],
  },
  {
    id: 'tos-14',
    number: '14',
    title: 'Indemnification',
    paragraphs: [
      'You agree to defend, indemnify, and hold harmless Tressle and its operators from claims, liabilities, damages, and reasonable legal expenses arising out of your violation of these Terms, misuse of platform resources, or infringement of any third-party intellectual property or legal rights.',
    ],
  },
  {
    id: 'tos-15',
    number: '15',
    title: 'Privacy',
    paragraphs: [
      'Your use of Tressle is also subject to the Tressle Privacy Policy, which explains how account details, authentication credentials, and platform telemetry are collected, used, and safeguarded.',
    ],
  },
  {
    id: 'tos-16',
    number: '16',
    title: 'Changes to These Terms',
    paragraphs: [
      'Tressle may update these Terms from time to time to reflect platform changes, security improvements, or legal requirements.',
      'When material updates are made, the "Last Updated" date will be revised and notice may be displayed within the platform. Continued use of Tressle after updated Terms take effect constitutes acceptance of the revised Terms.',
    ],
  },
  {
    id: 'tos-17',
    number: '17',
    title: 'Governing Law and Disputes',
    paragraphs: [
      'These Terms are governed by and construed in accordance with the laws of the Republic of the Philippines, without regard to conflict-of-law principles.',
      'Before initiating formal proceedings, the parties agree to make a good-faith effort to resolve any dispute informally. Any unresolved dispute shall be brought before the competent courts in the Republic of the Philippines, subject to mandatory consumer protections under applicable law.',
    ],
  },
  {
    id: 'tos-18',
    number: '18',
    title: 'Contact Information',
    paragraphs: [
      'Questions, legal notices, or intellectual property inquiries regarding these Terms of Service may be directed to Tressle through the official contact details listed in Section 1.',
    ],
  },
];

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'pp-1',
    number: '1',
    title: 'Who We Are',
    paragraphs: [
      'Tressle is a digital platform providing development and design resources, including UI designs, patterns, code snippets, templates, components, and other resources.',
      'Data Controller / Personal Information Controller: INTEC',
      'Contact Email: pendivsupport@gmail.com',
      'Website: https://tressles.vercel.app',
      'For purposes of this Policy, "Tressle," "we," "our," and "us" refer to the platform operator identified above.',
    ],
  },
  {
    id: 'pp-2',
    number: '2',
    title: 'Information We Collect',
    paragraphs: [
      'Depending on the features you use and how you interact with Tressle, we may collect the following categories of information.',
    ],
    subsections: [
      {
        heading: '2.1 Account Information',
        paragraphs: ['When you register for an account, we may collect:'],
        bullets: [
          'Full name.',
          'Username.',
          'Email address.',
          'Password credentials in securely hashed form.',
          'Profile picture, if provided.',
          'Account preferences.',
          'Account creation date.',
          'Authentication provider information.',
        ],
        afterBullets: [
          'If you register through Google, GitHub, Microsoft, or another supported authentication provider, we may receive information made available through that provider according to the permissions you authorize.',
          'Tressle does not need to receive your third-party account password to authenticate you through an external provider.',
        ],
      },
      {
        heading: '2.2 Authentication and Security Information',
        paragraphs: ['To maintain account security, we may process:'],
        bullets: [
          'Login and logout records.',
          'Session identifiers.',
          'Authentication events.',
          'Email verification records.',
          'Password reset records.',
          'Multi-factor authentication settings.',
          'Security notifications.',
          'Trusted device information, where implemented.',
          'IP addresses.',
          'Relevant device and browser information.',
          'Security and fraud-prevention logs.',
        ],
      },
      {
        heading: '2.3 User-Generated Content',
        paragraphs: ["When you use Tressle's content and collaboration features, we may process:"],
        bullets: [
          'Uploaded code snippets.',
          'Templates and components.',
          'UI designs and patterns.',
          'Workspace information.',
          'Collections and saved resources.',
          'Comments and discussions.',
          'Feedback and suggestions.',
          'Public profile information.',
          'Other content you voluntarily submit.',
        ],
        afterBullets: [
          'The visibility of your content depends on the applicable feature and your privacy or sharing settings.',
        ],
      },
      {
        heading: '2.4 Usage Information',
        paragraphs: ['We may collect information about how you interact with Tressle, including:'],
        bullets: [
          'Pages and resources viewed.',
          'Search queries.',
          'Downloads and exports.',
          'Feature interactions.',
          'Workspace activity.',
          'Preferences and settings.',
          'Error reports.',
          'Performance information.',
          'General interaction and usage statistics.',
        ],
        afterBullets: [
          'This information helps us understand platform performance and improve the user experience.',
        ],
      },
      {
        heading: '2.5 Device and Technical Information',
        paragraphs: ['When you access Tressle, certain technical information may be processed automatically:'],
        bullets: [
          'IP address.',
          'Browser type and version.',
          'Operating system.',
          'Device type.',
          'Language preferences.',
          'Time zone.',
          'Referring pages.',
          'Connection and diagnostic information.',
        ],
      },
      {
        heading: '2.6 Payment Information',
        paragraphs: [
          'If Tressle introduces paid services or subscriptions, payments may be processed by external payment providers.',
          'Depending on the payment arrangement, we may receive:',
        ],
        bullets: [
          'Transaction identifiers.',
          'Subscription status.',
          'Billing history.',
          'Payment confirmation.',
          'Limited billing information.',
          'Refund and cancellation records.',
        ],
        afterBullets: [
          'Full payment card details should be handled by the applicable payment processor rather than stored directly by Tressle, unless a separately disclosed and appropriately secured payment arrangement is implemented.',
        ],
      },
    ],
  },
  {
    id: 'pp-3',
    number: '3',
    title: 'How We Use Your Information',
    paragraphs: ['Tressle may use collected information for the following purposes.'],
    subsections: [
      {
        heading: 'Account Management',
        bullets: [
          'Create and maintain user accounts.',
          'Authenticate users.',
          'Manage account preferences.',
          'Provide account recovery.',
        ],
      },
      {
        heading: 'Platform Operations',
        bullets: [
          'Provide access to development resources.',
          'Manage libraries, workspaces, and collections.',
          'Process downloads and exports.',
          'Support comments and community interactions.',
          'Maintain platform functionality.',
        ],
      },
      {
        heading: 'Security and Fraud Prevention',
        bullets: [
          'Detect suspicious activity.',
          'Prevent unauthorized access.',
          'Investigate security incidents.',
          'Protect users and platform infrastructure.',
          'Enforce platform rules.',
        ],
      },
      {
        heading: 'Service Improvement',
        bullets: [
          'Understand feature usage.',
          'Diagnose technical problems.',
          'Improve performance.',
          'Develop new features.',
          'Evaluate platform reliability.',
        ],
      },
      {
        heading: 'Communication',
        bullets: [
          'Send account verification messages.',
          'Provide security alerts.',
          'Respond to support requests.',
          'Communicate important service updates.',
          'Send optional promotional communications where permitted.',
        ],
      },
      {
        heading: 'Payments and Subscriptions',
        bullets: [
          'Process eligible purchases.',
          'Manage subscription access.',
          'Maintain transaction records.',
          'Address payment disputes.',
        ],
      },
      {
        heading: 'Legal Compliance',
        bullets: [
          'Comply with applicable laws.',
          'Respond to valid legal requests.',
          'Establish, exercise, or defend legal claims.',
        ],
      },
    ],
  },
  {
    id: 'pp-4',
    number: '4',
    title: 'Legal Basis for Processing',
    paragraphs: [
      'Where applicable, Tressle processes personal information under one or more lawful grounds, including:',
    ],
    bullets: [
      'Your consent.',
      'Performance of a contract or steps necessary to provide requested services.',
      'Compliance with legal obligations.',
      'Legitimate interests, where permitted and appropriately balanced against your rights.',
      'Other lawful grounds recognized under applicable legislation.',
    ],
    afterBullets: [
      'Where processing requires consent, you may withdraw that consent, subject to applicable legal limitations.',
      'Withdrawal does not affect the lawfulness of processing conducted before withdrawal.',
    ],
  },
  {
    id: 'pp-5',
    number: '5',
    title: 'Cookies and Similar Technologies',
    paragraphs: [
      'Tressle may use cookies and similar technologies to support its services.',
      'These technologies may be used for:',
    ],
    subsections: [
      {
        heading: 'Essential Cookies',
        bullets: [
          'Authentication.',
          'Session management.',
          'Account security.',
          'Core platform functionality.',
        ],
      },
      {
        heading: 'Preference Cookies',
        bullets: [
          'Remembering user preferences.',
          'Maintaining interface settings.',
          'Improving usability.',
        ],
      },
      {
        heading: 'Analytics Cookies',
        bullets: [
          'Understanding website traffic.',
          'Measuring feature usage.',
          'Identifying performance problems.',
        ],
      },
      {
        heading: 'Other Technologies',
        paragraphs: [
          'Tressle may use similar technologies, such as local storage or diagnostic tools, where appropriate.',
          'Where required by law, non-essential cookies and tracking technologies will be subject to appropriate user consent or controls.',
          'You may manage cookies through your browser settings and any controls provided by Tressle.',
        ],
      },
    ],
  },
  {
    id: 'pp-6',
    number: '6',
    title: 'How We Share Information',
    paragraphs: [
      'Tressle does not sell personal information to third parties as part of its intended privacy practices.',
      'However, information may be shared in the following circumstances.',
    ],
    subsections: [
      {
        heading: '6.1 Service Providers',
        paragraphs: ['We may work with trusted providers that help operate Tressle, including:'],
        bullets: [
          'Cloud hosting providers.',
          'Database and storage providers.',
          'Authentication providers.',
          'Email delivery services.',
          'Security and fraud-prevention services.',
          'Analytics providers.',
          'Payment processors.',
          'Customer support providers.',
        ],
        afterBullets: [
          'These providers may process information only as necessary to perform their services, subject to applicable contractual and legal safeguards.',
        ],
      },
      {
        heading: '6.2 Authentication Providers',
        paragraphs: [
          'If you use an external authentication service, certain authentication information may be exchanged between Tressle and that provider.',
          "The provider's own privacy policy will also apply to its processing activities.",
        ],
      },
      {
        heading: '6.3 Publicly Shared Content',
        paragraphs: [
          'Information you intentionally publish through public profiles, public collections, comments, or publicly accessible resources may be visible to other users and visitors.',
          'Do not publish information you intend to keep private through public features.',
        ],
      },
      {
        heading: '6.4 Legal Requirements',
        paragraphs: ['We may disclose information when reasonably necessary to:'],
        bullets: [
          'Comply with applicable laws.',
          'Respond to valid legal processes.',
          'Protect the rights and safety of users.',
          'Investigate fraud or unlawful activity.',
          "Protect Tressle's systems and infrastructure.",
        ],
      },
      {
        heading: '6.5 Business Transfers',
        paragraphs: [
          'If Tressle undergoes a merger, acquisition, restructuring, or transfer of business assets, personal information may be transferred as part of that transaction, subject to applicable privacy requirements.',
        ],
      },
    ],
  },
  {
    id: 'pp-7',
    number: '7',
    title: 'International Data Transfers',
    paragraphs: [
      'Tressle may use service providers and infrastructure located in different countries.',
      'As a result, personal information may be processed or stored outside your country of residence.',
      'Where international transfers occur, Tressle will implement appropriate safeguards and comply with applicable data protection requirements.',
    ],
  },
  {
    id: 'pp-8',
    number: '8',
    title: 'Data Retention',
    paragraphs: [
      'Tressle retains personal information only for as long as reasonably necessary for the purposes described in this Policy, subject to legal and operational requirements.',
      'Retention periods may vary depending on the information category.',
      'Examples include:',
    ],
    bullets: [
      'Account information: while your account remains active and for a reasonable period afterward where necessary.',
      'Authentication records: for security, fraud prevention, and account administration.',
      'User-generated content: while published or retained under the applicable feature and deletion settings.',
      'Transaction records: for applicable financial, accounting, and legal requirements.',
      'Security logs: for an appropriate period based on security needs.',
      'Support communications: for the period necessary to resolve and document requests.',
    ],
    afterBullets: [
      'When information is no longer required, Tressle will delete, anonymize, or securely dispose of it, subject to applicable legal retention obligations.',
      'Active account records are retained while your account remains active; authentication session records are retained up to 30 days; security logs are retained up to 12 months; and purchase or transaction records are retained as required by applicable law.',
    ],
  },
  {
    id: 'pp-9',
    number: '9',
    title: 'Data Security',
    paragraphs: [
      'Tressle takes reasonable and appropriate measures to protect personal information.',
      'Depending on the implemented systems, these measures may include:',
    ],
    bullets: [
      'Encryption in transit.',
      'Appropriate encryption at rest.',
      'Secure password hashing.',
      'Access restrictions.',
      'Authentication controls.',
      'Security monitoring.',
      'Backup and recovery procedures.',
      'Vulnerability management.',
      'Incident response procedures.',
      'Internal access controls.',
    ],
    afterBullets: [
      'No internet-based service can guarantee absolute security.',
      'If a personal data breach occurs, Tressle will respond in accordance with applicable laws and regulatory requirements, including any required notifications.',
    ],
  },
  {
    id: 'pp-10',
    number: '10',
    title: 'Your Privacy Rights',
    paragraphs: ['Subject to applicable law, you may have the right to:'],
    subsections: [
      {
        heading: 'Right to Be Informed',
        paragraphs: ['Understand what personal information Tressle processes and why.'],
      },
      {
        heading: 'Right to Access',
        paragraphs: ['Request access to personal information concerning you.'],
      },
      {
        heading: 'Right to Rectification',
        paragraphs: ['Request correction of inaccurate or incomplete information.'],
      },
      {
        heading: 'Right to Erasure or Blocking',
        paragraphs: ['Request deletion or blocking of personal information where legally applicable.'],
      },
      {
        heading: 'Right to Object',
        paragraphs: ['Object to certain types of processing under applicable law.'],
      },
      {
        heading: 'Right to Data Portability',
        paragraphs: ['Request a copy of eligible personal information in an appropriate format.'],
      },
      {
        heading: 'Right to Withdraw Consent',
        paragraphs: ['Withdraw consent where processing is based on consent.'],
      },
      {
        heading: 'Right to Lodge a Complaint',
        paragraphs: ['Submit a complaint to the relevant data protection authority where applicable.'],
      },
    ],
    afterBullets: [
      'To exercise your rights, contact: pendivsupport@gmail.com',
      'Tressle may request reasonable verification of your identity before processing certain requests.',
      'We will handle requests within the timeframes required by applicable law.',
    ],
  },
  {
    id: 'pp-11',
    number: '11',
    title: 'Account Deletion',
    paragraphs: [
      'You may request deletion of your Tressle account through Account Settings or by contacting pendivsupport@gmail.com.',
      'When an account is deleted, Tressle will take appropriate steps to delete or anonymize associated personal information, subject to:',
    ],
    bullets: [
      'Applicable legal obligations.',
      'Security and fraud-prevention requirements.',
      'Financial and transaction recordkeeping.',
      'Active disputes or legal claims.',
      'Other lawful retention grounds.',
    ],
    afterBullets: [
      'Publicly distributed content, backups, or content shared with other users may require additional handling depending on the circumstances and applicable law.',
    ],
  },
  {
    id: 'pp-12',
    number: '12',
    title: "Children's Privacy",
    paragraphs: [
      'Tressle is not intended to collect personal information from children in circumstances where such collection would violate applicable laws.',
      'Where age restrictions, parental consent, or guardian authorization are required, Tressle will implement appropriate measures.',
      'If we discover that personal information has been collected unlawfully from a child, we will take appropriate steps to address the situation.',
      "For questions concerning children's privacy, contact pendivsupport@gmail.com.",
    ],
  },
  {
    id: 'pp-13',
    number: '13',
    title: 'Third-Party Websites and Services',
    paragraphs: [
      'Tressle may contain links to external websites, resources, or services.',
      'We do not control the independent privacy practices of these third parties.',
      'Users should review the applicable privacy policies before providing information to external services.',
    ],
  },
  {
    id: 'pp-14',
    number: '14',
    title: 'Automated Processing and Analytics',
    paragraphs: ['Tressle may use automated systems to:'],
    bullets: [
      'Detect suspicious activity.',
      'Identify potential security threats.',
      'Monitor technical performance.',
      'Generate aggregated usage statistics.',
      'Improve search and resource discovery.',
    ],
    afterBullets: [
      'Where automated decision-making or profiling that significantly affects individuals is introduced, Tressle will provide the information and safeguards required by applicable law.',
    ],
  },
  {
    id: 'pp-15',
    number: '15',
    title: 'Changes to This Privacy Policy',
    paragraphs: ['Tressle may update this Privacy Policy to reflect:'],
    bullets: [
      'New platform features.',
      'Changes in data collection practices.',
      'New service providers.',
      'Changes in legal requirements.',
      'Security and operational improvements.',
    ],
    afterBullets: [
      'The latest version will be published on this page with an updated Last Updated date.',
      'Where material changes require notification or consent, Tressle will provide the appropriate notice or obtain the necessary consent.',
    ],
  },
  {
    id: 'pp-16',
    number: '16',
    title: 'Contact and Privacy Inquiries',
    paragraphs: [
      'For privacy-related questions, requests, or complaints, contact:',
      'Tressle Privacy Team',
      'Legal Entity: INTEC',
      'Privacy Contact: pendivsupport@gmail.com',
      'Website: https://tressles.vercel.app',
      'Business Address: INTEC — Republic of the Philippines',
      'For matters concerning the Philippines Data Privacy Act, individuals may also contact the National Privacy Commission: https://privacy.gov.ph/',
    ],
  },
];

const COOKIE_SECTIONS: LegalSection[] = [
  {
    id: 'ck-1',
    number: '1',
    title: 'Introduction',
    paragraphs: [
      'Tressle ("we," "our," or "us") uses cookies and similar technologies to provide, maintain, secure, and improve our website and services.',
      'This Cookie Policy explains what cookies are, how Tressle uses them, what information they may collect, and how you can manage your preferences.',
      'This Policy applies to all visitors and registered users accessing Tressle through supported websites and applications.',
    ],
  },
  {
    id: 'ck-2',
    number: '2',
    title: 'What Are Cookies?',
    paragraphs: [
      'Cookies are small text files stored on your device when you visit a website.',
      'They allow websites to remember certain information about your visit, including preferences, authentication sessions, and other settings.',
      'Tressle may also use similar technologies, including:',
    ],
    bullets: [
      'Local storage.',
      'Session storage.',
      'Tracking pixels.',
      'Web beacons.',
      'Software development and analytics technologies.',
    ],
    afterBullets: ['These technologies may serve similar purposes to traditional cookies.'],
  },
  {
    id: 'ck-3',
    number: '3',
    title: 'Categories of Cookies We Use',
    paragraphs: ['Tressle organizes cookies into the following categories.'],
    subsections: [
      {
        heading: '3.1 Strictly Necessary Cookies',
        statusNote: 'Always active',
        paragraphs: [
          'These cookies are essential for Tressle to operate properly.',
          'They may be used for:',
        ],
        bullets: [
          'User authentication.',
          'Login session management.',
          'Account security.',
          'Fraud prevention.',
          'Session integrity.',
          'Security verification.',
          'Remembering essential consent preferences.',
        ],
        afterBullets: [
          "These cookies cannot be disabled through Tressle's cookie preference interface because the platform requires them to provide requested functionality.",
        ],
      },
      {
        heading: '3.2 Functional Cookies',
        paragraphs: [
          'These cookies allow Tressle to remember your preferences and improve your experience.',
          'They may support:',
        ],
        bullets: [
          'Theme preferences.',
          'Interface customization.',
          'Language preferences.',
          'Display settings.',
          'Previously selected configurations.',
          'Other personalization features.',
        ],
        afterBullets: ['Disabling these cookies may cause certain preferences to reset.'],
      },
      {
        heading: '3.3 Analytics and Performance Cookies',
        paragraphs: [
          'These cookies help Tressle understand how visitors interact with the platform.',
          'They may collect information concerning:',
        ],
        bullets: [
          'Pages visited.',
          'Feature usage.',
          'Navigation patterns.',
          'Session duration.',
          'Performance metrics.',
          'Technical errors.',
          'General website traffic.',
        ],
        afterBullets: [
          'This information helps us improve platform performance, usability, and reliability.',
        ],
      },
      {
        heading: '3.4 Marketing and Advertising Cookies',
        paragraphs: [
          'If Tressle introduces advertising, promotional partnerships, or marketing integrations, these cookies may be used to:',
        ],
        bullets: [
          'Measure advertising effectiveness.',
          'Understand promotional interactions.',
          'Manage advertising frequency.',
          'Measure campaign performance.',
          'Support relevant advertising.',
        ],
        afterBullets: [
          'Marketing cookies will only be activated where applicable and after obtaining the required consent.',
        ],
      },
    ],
  },
  {
    id: 'ck-4',
    number: '4',
    title: 'Information Collected Through Cookies',
    paragraphs: [
      'Depending on the technologies implemented and your preferences, cookies may process:',
    ],
    bullets: [
      'Session identifiers.',
      'Device and browser information.',
      'Website interaction information.',
      'General usage statistics.',
      'Preference settings.',
      'Authentication-related information.',
      'Referral and navigation information.',
    ],
    afterBullets: [
      'Tressle does not intend to use cookies to collect information beyond what is reasonably necessary for their disclosed purposes.',
    ],
  },
  {
    id: 'ck-5',
    number: '5',
    title: 'Third-Party Cookies',
    paragraphs: [
      'Tressle may use third-party services that place or access cookies and similar technologies.',
      'These may include:',
    ],
    bullets: [
      'Analytics providers.',
      'Authentication providers.',
      'Security providers.',
      'Embedded content providers.',
      'Advertising partners, if introduced.',
    ],
    afterBullets: [
      'Third-party providers may process information according to their own privacy policies.',
      'Tressle will disclose relevant third-party processing practices where required.',
    ],
  },
  {
    id: 'ck-6',
    number: '6',
    title: 'Managing Cookie Preferences',
    paragraphs: [
      'When you first visit Tressle, you may be presented with a Cookie Consent Popup.',
      'You may choose to:',
    ],
    bullets: ['Accept All Cookies.', 'Reject Optional Cookies.', 'Customize Preferences.'],
    afterBullets: [
      'Strictly necessary cookies remain active regardless of your optional cookie selections.',
      'You may change your preferences at any time through the Cookie Settings option available on the website.',
      'Where applicable, withdrawing consent will stop future optional cookie processing, although it will not retroactively invalidate processing conducted before withdrawal.',
    ],
  },
  {
    id: 'ck-7',
    number: '7',
    title: 'Browser Cookie Controls',
    paragraphs: [
      'Most browsers allow you to manage cookies through their settings.',
      'You may be able to:',
    ],
    bullets: [
      'View stored cookies.',
      'Delete existing cookies.',
      'Block certain cookies.',
      'Block all cookies.',
      'Configure automatic cookie deletion.',
    ],
    afterBullets: [
      'Blocking certain cookies may affect Tressle functionality, particularly authentication and session management.',
    ],
  },
  {
    id: 'ck-8',
    number: '8',
    title: 'Cookie Retention',
    paragraphs: ['Cookies may be categorized according to their duration.'],
    subsections: [
      {
        heading: 'Session Cookies',
        paragraphs: ['These are generally removed when the browser session ends.'],
      },
      {
        heading: 'Persistent Cookies',
        paragraphs: ['These remain on your device until they expire or are manually deleted.'],
        afterBullets: [
          "The actual duration depends on the cookie's purpose and implementation.",
          'Tressle will maintain appropriate cookie retention periods and disclose relevant information through its cookie preference interface where required.',
        ],
      },
    ],
  },
  {
    id: 'ck-9',
    number: '9',
    title: 'Changes to This Cookie Policy',
    paragraphs: [
      'We may update this Cookie Policy when our technologies, services, legal obligations, or cookie practices change.',
      'Updates will be published on this page with a revised Last Updated date.',
      'Where required, we will request renewed consent before introducing new optional cookie categories or materially changing their purposes.',
    ],
  },
  {
    id: 'ck-10',
    number: '10',
    title: 'Contact Information',
    paragraphs: [
      'For questions about this Cookie Policy or your cookie preferences, contact:',
      'Tressle Privacy Team',
      'Email: pendivsupport@gmail.com',
      'Website: https://tressles.vercel.app',
      'You may also consult the Tressle Privacy Policy at https://tressles.vercel.app/#privacy.',
    ],
  },
];

const LICENSE_SECTIONS: LegalSection[] = [
  {
    id: 'lic-1',
    number: '1',
    title: 'Introduction',
    paragraphs: [
      'This License Agreement ("Agreement") establishes the terms and conditions governing the use, modification, reproduction, distribution, and commercialization of digital resources made available through Tressle.',
      'Tressle is a development and design resource platform providing access to:',
    ],
    bullets: [
      'UI components and interface designs.',
      'Code snippets and programming resources.',
      'Website and application templates.',
      'Design systems and patterns.',
      'Software development resources.',
      'Reusable libraries and components.',
      'Other digital materials.',
    ],
    afterBullets: [
      'This Agreement applies to resources distributed by Tressle or made available through its platform, unless a separate license explicitly governs a particular resource.',
      'By downloading, accessing, or using a resource, you agree to the applicable license terms.',
    ],
  },
  {
    id: 'lic-2',
    number: '2',
    title: 'Ownership and Intellectual Property',
    paragraphs: ['Resources available through Tressle may belong to:'],
    numbered: [
      'Tressle or its operating organization.',
      'Independent creators and contributors.',
      'Third-party developers and organizations.',
      'Other authorized intellectual property owners.',
    ],
    afterBullets: [
      'Downloading or accessing a resource does not automatically transfer ownership to you.',
      'The original creator or rights holder retains ownership of their intellectual property unless otherwise expressly agreed.',
      'Tressle does not claim ownership of independently created third-party resources merely because they are distributed through the platform.',
    ],
  },
  {
    id: 'lic-3',
    number: '3',
    title: 'License Categories',
    paragraphs: [
      'Tressle may provide different license categories depending on the resource, creator, and intended usage.',
    ],
    subsections: [
      {
        heading: '3.1 Free License',
        paragraphs: [
          'The Free License permits users to access and use designated resources without purchasing a license.',
          'Unless a resource specifies additional restrictions, permitted activities may include:',
        ],
        bullets: [
          'Personal projects.',
          'Educational projects.',
          'Testing and experimentation.',
          'Modification and customization.',
          'Integration into personal software projects.',
          "Integration into commercial projects where expressly permitted by the resource's license.",
        ],
        afterBullets: [
          'The Free License does not automatically authorize redistribution or resale of the original resource as a standalone product.',
        ],
      },
      {
        heading: '3.2 Personal License',
        paragraphs: [
          'The Personal License permits an individual to use a resource for personal, non-commercial projects.',
          'Permitted activities may include:',
        ],
        bullets: [
          'Personal websites.',
          'Learning projects.',
          'Portfolio demonstrations.',
          'Personal applications.',
          'Private experimentation.',
          'Personal modifications.',
        ],
        afterBullets: [
          'Unless explicitly authorized, this license does not permit commercial deployment, client work, or redistribution for commercial purposes.',
        ],
      },
      {
        heading: '3.3 Commercial License',
        paragraphs: [
          'The Commercial License permits the use of designated resources in commercial environments and projects.',
          'Depending on the specific resource license, permitted activities may include:',
        ],
        bullets: [
          'Commercial websites.',
          'Business applications.',
          'Client projects.',
          'SaaS products.',
          'Commercial software.',
          'Paid digital products.',
          'Internal business systems.',
        ],
        afterBullets: [
          'The license may be subject to project limits, user limits, deployment limits, or other restrictions disclosed at purchase.',
          'A Commercial License does not automatically grant permission to resell or redistribute the original resource independently.',
        ],
      },
      {
        heading: '3.4 Extended License',
        paragraphs: [
          'Tressle may offer Extended Licenses for resources requiring broader commercial or distribution permissions.',
          'Depending on the specific agreement, these may permit:',
        ],
        bullets: [
          'Broader commercial deployment.',
          'Use across multiple projects.',
          'Distribution within larger software products.',
          'Integration into products distributed to customers.',
          'Additional usage rights beyond standard commercial licensing.',
        ],
        afterBullets: [
          "The exact rights must be specified by the resource's individual license.",
        ],
      },
      {
        heading: '3.5 Open-Source License',
        paragraphs: [
          'Certain resources may be distributed under recognized open-source licenses.',
          'Examples include:',
        ],
        bullets: [
          'MIT License.',
          'Apache License 2.0.',
          'GNU General Public License.',
          'BSD Licenses.',
          'Mozilla Public License.',
        ],
        afterBullets: [
          'These resources are governed by their respective license conditions.',
          'Where an open-source license conflicts with this general Agreement, the applicable open-source license controls the relevant rights and obligations.',
        ],
      },
    ],
  },
  {
    id: 'lic-4',
    number: '4',
    title: 'Permitted Uses',
    paragraphs: ['Subject to the applicable resource license, users may be permitted to:'],
    bullets: [
      'Download available resources.',
      'Study and examine source code.',
      'Modify and customize resources.',
      'Integrate components into software applications.',
      'Adapt templates for permitted projects.',
      'Use design patterns as implementation references.',
      'Incorporate licensed resources into larger projects.',
      'Develop original products using permitted resources.',
    ],
    afterBullets: [
      'Users must comply with all attribution, copyright, redistribution, and commercial-use requirements attached to individual resources.',
    ],
  },
  {
    id: 'lic-5',
    number: '5',
    title: 'Prohibited Uses',
    paragraphs: ['Unless expressly authorized by the applicable license, you must not:'],
    numbered: [
      'Resell original Tressle resources as standalone products.',
      'Redistribute paid resources without authorization.',
      "Claim another creator's work as your own.",
      'Remove copyright notices or licensing information.',
      'Share purchased resources with unauthorized individuals.',
      'Repackage resources into competing resource libraries.',
      'Upload copyrighted materials without appropriate rights.',
      'Distribute resources in violation of their original licenses.',
      'Use resources for unlawful purposes.',
      'Circumvent licensing restrictions or access controls.',
      'Use resources in ways that infringe third-party intellectual property.',
      'Represent licensed resources as exclusively owned original creations when that is not the case.',
    ],
  },
  {
    id: 'lic-6',
    number: '6',
    title: 'Attribution Requirements',
    paragraphs: [
      'Certain resources may require attribution.',
      'Where attribution is required, users must provide appropriate credit according to the applicable license.',
      'Attribution requirements may specify:',
    ],
    bullets: [
      'Creator name.',
      'Original resource name.',
      'Link to the original resource.',
      'License identification.',
      'Copyright notices.',
    ],
    afterBullets: [
      'Not all Tressle resources require attribution.',
      'Users must review the specific licensing information accompanying each resource.',
    ],
  },
  {
    id: 'lic-7',
    number: '7',
    title: 'Modification and Derivative Works',
    paragraphs: [
      'Unless restricted by the applicable license, users may modify licensed resources.',
      'Examples include:',
    ],
    bullets: [
      'Changing component styling.',
      'Modifying source code.',
      'Adjusting layouts.',
      'Replacing visual assets.',
      'Integrating components into larger applications.',
      'Adapting templates.',
      'Extending existing functionality.',
    ],
    afterBullets: [
      'Modification does not automatically transfer ownership of the original resource.',
      'Ownership of derivative works and the applicable rights in modified materials will be determined by the original license and applicable intellectual property law.',
    ],
  },
  {
    id: 'lic-8',
    number: '8',
    title: 'Commercial Distribution',
    paragraphs: [
      'Users may distribute products incorporating Tressle resources when their applicable licenses permit such distribution.',
      'However, unless specifically authorized, users may not:',
    ],
    bullets: [
      'Sell the original resource independently.',
      'Sell substantially unchanged copies of licensed resources.',
      'Create competing marketplaces using restricted resources.',
      'Distribute source files in a manner that enables unauthorized extraction of licensed materials.',
      'Transfer individual licenses to unrelated parties.',
    ],
    afterBullets: ['Commercial distribution rights must be verified for each resource.'],
  },
  {
    id: 'lic-9',
    number: '9',
    title: 'Third-Party Resources',
    paragraphs: [
      'Some resources available through Tressle may originate from independent creators or external providers.',
      'Such resources may have different licensing requirements.',
      'Tressle may display licensing information provided by the resource owner, but users remain responsible for reviewing and complying with the applicable license.',
      'Where a third-party license governs a resource, that license takes precedence over conflicting general Tressle licensing provisions concerning the resource.',
    ],
  },
  {
    id: 'lic-10',
    number: '10',
    title: 'Purchases and License Activation',
    paragraphs: [
      'Certain resources may require payment before commercial or extended usage rights are granted.',
      'Where applicable:',
    ],
    bullets: [
      'License prices will be displayed before purchase.',
      'License scope will be disclosed.',
      'Payment confirmation may be required.',
      "License information may be associated with the user's account.",
      'Additional license documentation may be provided.',
    ],
    afterBullets: [
      'Purchasing a resource does not necessarily grant ownership of the underlying intellectual property.',
      'Refunds and cancellations are governed by the applicable purchase terms and mandatory consumer protection laws.',
    ],
  },
  {
    id: 'lic-11',
    number: '11',
    title: 'License Verification',
    paragraphs: [
      'Tressle may implement mechanisms to verify resource licenses.',
      'These may include:',
    ],
    bullets: [
      'License identifiers.',
      'Purchase records.',
      'Account-associated license records.',
      'Download histories.',
      'License certificates.',
      'Verification interfaces.',
    ],
    afterBullets: ['Users must not falsify, manipulate, or misrepresent license ownership.'],
  },
  {
    id: 'lic-12',
    number: '12',
    title: 'Creator Responsibilities',
    paragraphs: ['Creators who submit resources to Tressle must:'],
    bullets: [
      'Own the submitted materials or possess sufficient authorization.',
      'Provide accurate licensing information.',
      'Identify applicable third-party dependencies.',
      'Disclose relevant attribution requirements.',
      'Avoid submitting infringing or unlawfully obtained materials.',
      'Respect the intellectual property rights of others.',
    ],
    afterBullets: [
      'Creators are responsible for ensuring that their submitted resources can legally be distributed under the licenses they select.',
      'Tressle may restrict or remove resources that appear to violate intellectual property rights or applicable platform policies.',
    ],
  },
  {
    id: 'lic-13',
    number: '13',
    title: 'License Termination',
    paragraphs: ['A license may be terminated where:'],
    bullets: [
      'The licensee materially violates its conditions.',
      'The resource is used unlawfully.',
      'The license was obtained through fraud.',
      'The licensee engages in unauthorized redistribution.',
      'Other termination conditions in the individual license apply.',
    ],
    afterBullets: [
      'Where applicable, the licensee may be given an opportunity to correct the violation.',
      'Upon valid termination, the licensee must stop the activities no longer authorized by the license and address remaining copies or distributions as required by the applicable license and law.',
    ],
  },
  {
    id: 'lic-14',
    number: '14',
    title: 'No Transfer of Ownership',
    paragraphs: [
      'Unless explicitly agreed in writing, purchasing or downloading a Tressle resource does not transfer copyright, trademark, patent, or other intellectual property ownership.',
      'Users receive only the rights expressly granted under the applicable license.',
    ],
  },
  {
    id: 'lic-15',
    number: '15',
    title: 'Disclaimer of Warranties',
    paragraphs: [
      'Resources are provided subject to the warranties, if any, expressly stated in their applicable licenses.',
      'Tressle does not guarantee that every resource:',
    ],
    bullets: [
      'Is free from defects.',
      'Is compatible with every framework.',
      'Meets every technical requirement.',
      'Is suitable for every commercial project.',
      'Will receive continuous updates.',
      'Will remain available indefinitely.',
    ],
    afterBullets: [
      'Nothing in this section excludes warranties or rights that cannot legally be excluded.',
    ],
  },
  {
    id: 'lic-16',
    number: '16',
    title: 'Limitation of Liability',
    paragraphs: [
      'To the maximum extent permitted by applicable law, Tressle and its operator will not be responsible for indirect, incidental, or consequential damages arising from the use or misuse of licensed resources.',
      'Nothing in this Agreement excludes liability that cannot legally be excluded.',
    ],
  },
  {
    id: 'lic-17',
    number: '17',
    title: 'License Interpretation and Conflicts',
    paragraphs: [
      'If an individual resource has a separate license, that license governs the specific resource.',
      'If the resource is governed by an open-source license, the relevant open-source license takes precedence concerning its licensed rights and obligations.',
      'This Agreement governs general Tressle licensing matters where no more specific license applies.',
    ],
  },
  {
    id: 'lic-18',
    number: '18',
    title: 'Changes to This Agreement',
    paragraphs: [
      'Tressle may update this Agreement to reflect changes in licensing practices, platform functionality, business operations, or legal requirements.',
      'Updated versions will be published with a revised Last Updated date.',
      'Changes will not retroactively remove rights already granted under a valid license, except where permitted by the applicable license or law.',
    ],
  },
  {
    id: 'lic-19',
    number: '19',
    title: 'Governing Law',
    paragraphs: [
      'This Agreement will be governed by the laws of the Republic of the Philippines, without prejudice to mandatory legal protections applicable in other jurisdictions.',
    ],
  },
  {
    id: 'lic-20',
    number: '20',
    title: 'Contact Information',
    paragraphs: [
      'For licensing questions, commercial permissions, copyright concerns, or license verification, contact:',
      'Tressle Licensing Department',
      'Email: pendivsupport@gmail.com',
      'Website: https://tressles.vercel.app',
      'Legal Entity: INTEC',
    ],
  },
];

const INLINE_TOKEN_RE =
  /(pendivsupport@gmail\.com|https:\/\/pendiv\.vercel\.app\/#(?:privacy|terms|cookies|license)|https:\/\/pendiv\.vercel\.app|https:\/\/privacy\.gov\.ph\/|Account Settings)/g;

function renderRichLegalText(
  text: string,
  onSwitchMode: (next: LegalMode) => void,
  onOpenSettings?: () => void
): ReactNode {
  const parts = text.split(INLINE_TOKEN_RE);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part === 'pendivsupport@gmail.com') {
      return (
        <a
          key={idx}
          href="mailto:pendivsupport@gmail.com"
          className="font-medium text-[#BDBDBD] underline decoration-[#BDBDBD]/40 underline-offset-4 transition-colors hover:text-[#BDBDBD] hover:decoration-[#BDBDBD]"
        >
          pendivsupport@gmail.com
        </a>
      );
    }
    if (part === 'https://tressles.vercel.app/#privacy') {
      return (
        <a
          key={idx}
          href={getRoutePath('privacy')}
          onClick={(e) => {
            if (shouldHandleSpaClick(e)) {
              e.preventDefault();
              onSwitchMode('privacy');
            }
          }}
          className="font-medium text-[#BDBDBD] underline decoration-[#BDBDBD]/40 underline-offset-4 transition-colors hover:text-[#BDBDBD] hover:decoration-[#BDBDBD]"
        >
          https://tressles.vercel.app/privacy
        </a>
      );
    }
    if (part === 'https://tressles.vercel.app') {
      return (
        <a
          key={idx}
          href="https://tressles.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#BDBDBD] underline decoration-[#BDBDBD]/40 underline-offset-4 transition-colors hover:text-[#BDBDBD] hover:decoration-[#BDBDBD]"
        >
          https://tressles.vercel.app
        </a>
      );
    }
    if (part === 'https://privacy.gov.ph/') {
      return (
        <a
          key={idx}
          href="https://privacy.gov.ph/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#BDBDBD] underline decoration-[#BDBDBD]/40 underline-offset-4 transition-colors hover:text-[#BDBDBD] hover:decoration-[#BDBDBD]"
        >
          https://privacy.gov.ph/
        </a>
      );
    }
    if (part === 'Account Settings') {
      return (
        <a
          key={idx}
          href={getRoutePath('settings')}
          onClick={(e) => {
            if (shouldHandleSpaClick(e)) {
              e.preventDefault();
              onOpenSettings?.();
            }
          }}
          className="font-medium text-[#BDBDBD] underline decoration-[#BDBDBD]/40 underline-offset-4 transition-colors hover:text-[#BDBDBD] hover:decoration-[#BDBDBD]"
        >
          Account Settings
        </a>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function AnimatedCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`pendiv-checkbox-box peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#BDBDBD] ${
          checked ? 'is-checked' : ''
        }`}
      >
        <svg viewBox="0 0 16 16" className="pendiv-checkbox-tick">
          <path d="M3.2 8.4l3.1 3.1 6.5-6.6" />
        </svg>
      </span>
    </span>
  );
}

const COOKIE_PREFS_KEY = 'pendiv_cookie_preferences_v1';

interface CookiePrefsState {
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  updatedAt?: string;
}

function loadCookiePrefs(): CookiePrefsState {
  try {
    const raw = window.localStorage.getItem(COOKIE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CookiePrefsState>;
      return {
        functional: Boolean(parsed.functional ?? true),
        analytics: Boolean(parsed.analytics ?? false),
        marketing: Boolean(parsed.marketing ?? false),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      };
    }
  } catch {
    // Default preferences
  }
  return { functional: true, analytics: false, marketing: false };
}

export function LegalView({ mode, onSwitchMode, onOpenSettings, onNotify }: LegalViewProps) {
  const [cookiePrefs, setCookiePrefs] = useState<CookiePrefsState>(() =>
    typeof window === 'undefined'
      ? { functional: true, analytics: false, marketing: false }
      : loadCookiePrefs()
  );

  const sections =
    mode === 'terms'
      ? TERMS_SECTIONS
      : mode === 'privacy'
      ? PRIVACY_SECTIONS
      : mode === 'cookies'
      ? COOKIE_SECTIONS
      : LICENSE_SECTIONS;

  const saveCookiePrefs = (next: CookiePrefsState, label: string) => {
    const stamped: CookiePrefsState = {
      ...next,
      updatedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setCookiePrefs(stamped);
    try {
      window.localStorage.setItem(COOKIE_PREFS_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage errors
    }
    onNotify?.(label);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-5 py-7 md:px-8 md:py-9">
      {/* Header + Segmented Legal Document Switcher */}
      <div className="flex flex-col gap-4 border-b border-white/[0.12] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[12px] font-medium text-white/50">
            Tressle Legal · Effective Date: January 2, 2027 · Last Updated: January 2, 2027
          </p>
          <h1 className="mt-1.5 text-[28px] font-semibold tracking-[-0.03em] text-white">
            {mode === 'terms'
              ? 'Tressle Terms of Service'
              : mode === 'privacy'
              ? 'Tressle Privacy Policy'
              : mode === 'cookies'
              ? 'Tressle Cookie Policy'
              : 'Tressle License Agreement'}
          </h1>
          <p className="mt-1.5 max-w-[65ch] text-[13.5px] leading-relaxed text-white/60">
            {mode === 'terms'
              ? 'These Terms of Service govern your access to and use of Tressle, including its website, applications, features, services, content, and development resources.'
              : mode === 'privacy'
              ? 'This Privacy Policy explains how Tressle collects, uses, stores, processes, shares, and protects information when you access or use our platform.'
              : mode === 'cookies'
              ? 'This Cookie Policy explains what cookies are, how Tressle uses them, what information they may collect, and how you can manage your preferences.'
              : 'This License Agreement establishes the terms governing the use, modification, reproduction, distribution, and commercialization of digital resources on Tressle.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Legal documents"
          className="flex w-fit shrink-0 flex-wrap items-center gap-1 rounded-lg border border-white/[0.14] bg-[#000000] p-1"
        >
          <a
            href={getRoutePath('terms')}
            role="tab"
            aria-selected={mode === 'terms'}
            onClick={(e) => {
              if (shouldHandleSpaClick(e)) {
                e.preventDefault();
                onSwitchMode('terms');
              }
            }}
            className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              mode === 'terms'
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'text-white/65 hover:text-white'
            }`}
          >
            Terms of Service
          </a>
          <a
            href={getRoutePath('privacy')}
            role="tab"
            aria-selected={mode === 'privacy'}
            onClick={(e) => {
              if (shouldHandleSpaClick(e)) {
                e.preventDefault();
                onSwitchMode('privacy');
              }
            }}
            className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              mode === 'privacy'
                ? 'bg-[#BDBDBD] text-[#000000]'
                : 'text-white/65 hover:text-white'
            }`}
          >
            Privacy Policy
          </a>
          <a
            href={getRoutePath('cookies')}
            role="tab"
            aria-selected={mode === 'cookies'}
            onClick={(e) => {
              if (shouldHandleSpaClick(e)) {
                e.preventDefault();
                onSwitchMode('cookies');
              }
            }}
            className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              mode === 'cookies'
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'text-white/65 hover:text-white'
            }`}
          >
            Cookie Policy
          </a>
          <a
            href={getRoutePath('license')}
            role="tab"
            aria-selected={mode === 'license'}
            onClick={(e) => {
              if (shouldHandleSpaClick(e)) {
                e.preventDefault();
                onSwitchMode('license');
              }
            }}
            className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              mode === 'license'
                ? 'bg-[#BDBDBD] text-[#000000]'
                : 'text-white/65 hover:text-white'
            }`}
          >
            License Agreement
          </a>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* Desktop Table of Contents */}
        <aside className="hidden lg:block">
          <div className="sticky top-6 space-y-1">
            <div className="pb-2 text-[12px] font-semibold text-white/75">
              Sections
            </div>
            <nav
              aria-label={
                mode === 'terms'
                  ? 'Terms of Service sections'
                  : mode === 'privacy'
                  ? 'Privacy Policy sections'
                  : mode === 'cookies'
                  ? 'Cookie Policy sections'
                  : 'License Agreement sections'
              }
              className="space-y-0.5"
            >
              {sections.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={(e) => {
                    if (shouldHandleSpaClick(e)) {
                      e.preventDefault();
                      scrollToSection(sec.id);
                    }
                  }}
                  className="block w-full truncate rounded-md px-2 py-1 text-left text-[12px] text-white/55 transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  {sec.number}. {sec.title}
                </a>
              ))}
            </nav>
          </div>
        </aside>

        {/* Main Legal Document Body */}
        <article className="max-w-[72ch] space-y-8 text-[14.5px] leading-[1.7] text-[#BDBDBD]">
          {mode === 'terms' ? (
            <section className="space-y-3 border-b border-white/[0.09] pb-6">
              <p className="font-medium text-white">Welcome to Tressle.</p>
              <p>
                These Terms of Service (&quot;Terms&quot;) govern your access to and use of Tressle,
                including its website, applications, features, services, content, and development
                resources.
              </p>
              <p>
                By accessing or using Tressle, you agree to these Terms. If you do not agree, you
                must not use the platform.
              </p>
            </section>
          ) : mode === 'privacy' ? (
            <>
              {/* Tressle Open Graph / Social Share Card Link Preview */}
              <div className="overflow-hidden rounded-2xl border border-white/[0.14] bg-black">
                <img
                  src={tressleOgCard}
                  alt="Tressle — The next-generation platform redefining how people connect, share, and experience the digital/real world."
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fallbackApplied) {
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = '/assets/tressle-og.png';
                    }
                  }}
                  className="block h-auto w-full object-cover"
                  loading="eager"
                />
              </div>
              <section className="space-y-3 border-b border-white/[0.09] pb-6">
                <p className="font-medium text-white">
                  At Tressle, we recognize the importance of privacy and the responsible handling of personal information.
                </p>
                <p>
                  This Privacy Policy explains how Tressle collects, uses, stores, processes, shares,
                  and protects information when you access or use our platform.
                </p>
                <p>
                  It applies to Tressle&apos;s website, applications, services, accounts, and associated
                  features.
                </p>
              </section>
            </>
          ) : mode === 'cookies' ? (
            <section
              id="cookie-settings"
              className="rounded-2xl border border-white/[0.14] bg-[#000000] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-white">
                  Cookie Settings
                </h2>
                {cookiePrefs.updatedAt && (
                  <span className="text-[12px] text-white/50 tabular-nums">
                    Saved {cookiePrefs.updatedAt}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-white/65">
                Manage optional cookie categories below. Strictly necessary cookies remain active for
                authentication, session security, and core functionality.
              </p>

              <div className="mt-4 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-white">
                      Strictly Necessary Cookies
                    </div>
                    <div className="text-[12px] text-white/55">
                      Required for login sessions, passkeys, and security.
                    </div>
                  </div>
                  <span className="shrink-0 text-[12px] font-semibold text-[#BDBDBD]">
                    Always active
                  </span>
                </div>

                <label className="pendiv-checkbox flex cursor-pointer items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-white">Functional Cookies</div>
                    <div className="text-[12px] text-white/55">
                      Remember interface preferences and display customization.
                    </div>
                  </div>
                  <AnimatedCheckbox
                    label="Functional Cookies"
                    checked={cookiePrefs.functional}
                    onChange={(checked) =>
                      saveCookiePrefs(
                        { ...cookiePrefs, functional: checked },
                        'Updated Functional cookie preference'
                      )
                    }
                  />
                </label>

                <label className="pendiv-checkbox flex cursor-pointer items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-white">
                      Analytics and Performance Cookies
                    </div>
                    <div className="text-[12px] text-white/55">
                      Measure reliability, feature usage, and technical diagnostics.
                    </div>
                  </div>
                  <AnimatedCheckbox
                    label="Analytics and Performance Cookies"
                    checked={cookiePrefs.analytics}
                    onChange={(checked) =>
                      saveCookiePrefs(
                        { ...cookiePrefs, analytics: checked },
                        'Updated Analytics cookie preference'
                      )
                    }
                  />
                </label>

                <label className="pendiv-checkbox flex cursor-pointer items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-white">
                      Marketing and Advertising Cookies
                    </div>
                    <div className="text-[12px] text-white/55">
                      Activated only where applicable and explicitly consented.
                    </div>
                  </div>
                  <AnimatedCheckbox
                    label="Marketing and Advertising Cookies"
                    checked={cookiePrefs.marketing}
                    onChange={(checked) =>
                      saveCookiePrefs(
                        { ...cookiePrefs, marketing: checked },
                        'Updated Marketing cookie preference'
                      )
                    }
                  />
                </label>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    saveCookiePrefs(
                      { functional: true, analytics: true, marketing: true },
                      'Accepted all cookies'
                    )
                  }
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#FFFFFF] px-4 text-[12.5px] font-semibold text-[#000000] transition-colors hover:bg-[#BDBDBD] whitespace-nowrap"
                >
                  Accept All Cookies
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveCookiePrefs(
                      { functional: false, analytics: false, marketing: false },
                      'Rejected optional cookies'
                    )
                  }
                  className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.16] bg-white/[0.04] px-4 text-[12.5px] font-medium text-white/85 transition-colors hover:bg-white/[0.08] hover:text-white whitespace-nowrap"
                >
                  Reject Optional Cookies
                </button>
              </div>
            </section>
          ) : null}

          {sections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-6 space-y-3 border-b border-white/[0.08] pb-7 last:border-b-0"
            >
              <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-white">
                {sec.number}. {sec.title}
              </h2>

              {sec.paragraphs?.map((para, idx) => (
                <p key={idx}>{renderRichLegalText(para, onSwitchMode, onOpenSettings)}</p>
              ))}

              {sec.bullets && (
                <ul className="list-disc space-y-1.5 pl-5 text-[#BDBDBD]">
                  {sec.bullets.map((item, idx) => (
                    <li key={idx}>{renderRichLegalText(item, onSwitchMode, onOpenSettings)}</li>
                  ))}
                </ul>
              )}

              {sec.numbered && (
                <ol className="list-decimal space-y-1.5 pl-5 text-[#BDBDBD]">
                  {sec.numbered.map((item, idx) => (
                    <li key={idx}>{renderRichLegalText(item, onSwitchMode, onOpenSettings)}</li>
                  ))}
                </ol>
              )}

              {sec.subsections && (
                <div className="space-y-5 pt-1">
                  {sec.subsections.map((sub) => (
                    <div key={sub.heading} className="space-y-2.5">
                      <h3 className="flex flex-wrap items-center gap-2 text-[15.5px] font-semibold text-white">
                        <span>{sub.heading}</span>
                        {sub.statusNote && (
                          <>
                            <span aria-hidden="true" className="text-white/35">
                              ·
                            </span>
                            <span className="text-[13px] font-semibold text-[#BDBDBD]">
                              {sub.statusNote}
                            </span>
                          </>
                        )}
                      </h3>
                      {sub.paragraphs?.map((p, idx) => (
                        <p key={idx}>{renderRichLegalText(p, onSwitchMode, onOpenSettings)}</p>
                      ))}
                      {sub.bullets && (
                        <ul className="list-disc space-y-1.5 pl-5 text-[#BDBDBD]">
                          {sub.bullets.map((b, idx) => (
                            <li key={idx}>{renderRichLegalText(b, onSwitchMode, onOpenSettings)}</li>
                          ))}
                        </ul>
                      )}
                      {sub.afterBullets?.map((p, idx) => (
                        <p key={idx}>{renderRichLegalText(p, onSwitchMode, onOpenSettings)}</p>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {sec.afterBullets?.map((para, idx) => (
                <p key={idx}>{renderRichLegalText(para, onSwitchMode, onOpenSettings)}</p>
              ))}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}


