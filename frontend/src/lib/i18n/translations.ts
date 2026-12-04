import type { IssueType, PriorityLevel, ReportStatus, SeverityLevel } from "@/lib/types";

export type Locale = "en" | "bn";

export interface TranslationBundle {
  nav: {
    publicMap: string;
    dashboard: string;
    reportHazard: string;
    myReports: string;
    admin: string;
    signIn: string;
    getStarted: string;
    register: string;
    signOut: string;
    checkingSession: string;
    notifications: string;
    noNotifications: string;
    markAllRead: string;
  };
  landing: {
    tagline: string;
    subtitle: string;
    reportCta: string;
    mapCta: string;
    totalReports: string;
    verifiedHazards: string;
    resolvedReports: string;
    statsOffline: string;
    statsLive: string;
    statsVerifiedNote: string;
    statsResolvedNote: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    aiNoticeTitle: string;
    aiNoticeBody: string;
  };
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    email: string;
    password: string;
    signingIn: string;
    needAccount: string;
    registerTitle: string;
    registerSubtitle: string;
    fullName: string;
    passwordHint: string;
    creatingAccount: string;
    createAccount: string;
    alreadyRegistered: string;
  };
  categories: Record<IssueType, string>;
  statuses: Record<ReportStatus, string>;
  severities: Record<SeverityLevel, string>;
  priorities: Record<PriorityLevel, string>;
  map: {
    title: string;
    subtitle: string;
    mapView: string;
    listView: string;
    searchPlaceholder: string;
    allCategories: string;
    allPublicStatuses: string;
    allSeverities: string;
    confirmIssue: string;
    confirmedIssue: string;
    signInToConfirm: string;
    rulePriorityTitle: string;
    areaHealthTitle: string;
    areaHealthEmpty: string;
  };
  reportNew: {
    title: string;
    subtitle: string;
    duplicateTitle: string;
    duplicateNote: string;
    reviewPreview: string;
    submitReport: string;
  };
  dashboard: {
    welcome: string;
    subtitle: string;
    newReport: string;
    recentReports: string;
    nearbyTitle: string;
    nearbyButton: string;
  };
  myReports: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
  };
  footer: string;
}

export const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: {
    nav: {
      publicMap: "Public Map",
      dashboard: "Dashboard",
      reportHazard: "Report Hazard",
      myReports: "My Reports",
      admin: "Admin",
      signIn: "Sign In",
      getStarted: "Get Started",
      register: "Register",
      signOut: "Sign Out",
      checkingSession: "Checking session...",
      notifications: "Notifications",
      noNotifications: "No notifications yet.",
      markAllRead: "Mark all read",
    },
    landing: {
      tagline: "See Your City. Improve Your City.",
      subtitle:
        "MetroLens helps citizens document potholes, waterlogging, waste piles, damaged sidewalks, streetlights, and road signage. Pothole photos are screened server-side via ONNX Runtime, confirmed by citizens, pinned on OpenStreetMap, and published only after moderator verification.",
      reportCta: "Report a Road Hazard",
      mapCta: "View Verified Public Map",
      totalReports: "Total Submitted Reports",
      verifiedHazards: "Verified Hazards",
      resolvedReports: "Resolved Reports",
      statsOffline: "Live database stats unavailable while backend is offline or waking.",
      statsLive: "Live count from PostgreSQL records.",
      statsVerifiedNote: "Moderator-verified reports visible on the public map.",
      statsResolvedNote: "Marked resolved by platform administrators.",
      step1Title: "Upload and Pothole Screening",
      step1Desc:
        "FastAPI validates photos in memory, strips EXIF metadata, and runs YOLOv8s ONNX pothole detection on CPU with bounding boxes and confidence scores.",
      step2Title: "Human Confirmation and Pinning",
      step2Desc:
        "Citizens confirm or reject AI boxes, capture GPS or pick an OpenStreetMap location, review heuristic severity, and preview before submitting.",
      step3Title: "Moderator Verification",
      step3Desc:
        "Authorized moderators inspect signed private storage evidence. Only verified and resolved reports appear publicly—never citizen PII or raw photos.",
      aiNoticeTitle: "AI Detection Scope & Transparency",
      aiNoticeBody:
        "AI screening applies to pothole photos only and may miss hazards in low light, heavy rain, or glare. Waterlogging, garbage, streetlight, sidewalk, and road sign reports are submitted manually without AI detection claims. Bounding-box severity estimates are transparent heuristics—not structural engineering assessments—and MetroLens does not claim automated government dispatch.",
    },
    auth: {
      signInTitle: "Sign in to MetroLens",
      signInSubtitle: "Access your citizen dashboard, run pothole screening, and track reports.",
      email: "Email",
      password: "Password",
      signingIn: "Signing in...",
      needAccount: "Need an account?",
      registerTitle: "Create Citizen Account",
      registerSubtitle: "Report road hazards and track verification updates in your area.",
      fullName: "Full Name",
      passwordHint: "Minimum 6 characters",
      creatingAccount: "Creating account...",
      createAccount: "Create Account",
      alreadyRegistered: "Already registered?",
    },
    categories: {
      pothole: "Pothole / Road Damage",
      waterlogging: "Waterlogging",
      garbage: "Garbage / Waste",
      broken_streetlight: "Broken Streetlight",
      damaged_sidewalk: "Damaged Sidewalk",
      road_sign_damage: "Road Sign Damage",
      other: "Other Civic Issues",
    },
    statuses: {
      pending: "Submitted",
      submitted: "Submitted",
      under_review: "Under Review",
      verified: "Verified",
      in_progress: "In Progress",
      resolved: "Resolved",
      rejected: "Rejected",
    },
    severities: {
      low: "Low",
      medium: "Medium",
      high: "High",
    },
    priorities: {
      low: "Low Priority",
      medium: "Medium Priority",
      high: "High Priority",
      critical: "Critical Priority",
    },
    map: {
      title: "Public Verified Hazard Map",
      subtitle:
        "Displays moderator-approved public hazards only. Citizen identities, private photos, and internal notes are never exposed.",
      mapView: "Map",
      listView: "List",
      searchPlaceholder: "Search area or hazard description...",
      allCategories: "All Categories",
      allPublicStatuses: "All Public Statuses",
      allSeverities: "All Severities",
      confirmIssue: "Confirm Issue",
      confirmedIssue: "Confirmed by You",
      signInToConfirm: "Sign in to confirm this issue",
      rulePriorityTitle: "Rule-Based Priority (Not AI)",
      areaHealthTitle: "Area Health Overview",
      areaHealthEmpty: "No approved area-level reports available yet.",
    },
    reportNew: {
      title: "Submit Civic Hazard Report",
      subtitle:
        "AI pothole screening is available exclusively for pothole reports. All other categories are submitted as manual citizen reports.",
      duplicateTitle: "Possible Duplicate Reports Nearby",
      duplicateNote:
        "Active reports of the same category already exist nearby. You may still submit if this is a distinct hazard.",
      reviewPreview: "Review Report Preview",
      submitReport: "Confirm & Submit Report",
    },
    dashboard: {
      welcome: "Welcome",
      subtitle: "Track your submitted road hazard reports, monitor moderation progress, and report new issues.",
      newReport: "New Hazard Report",
      recentReports: "Recent Reports",
      nearbyTitle: "Nearby Verified Issues",
      nearbyButton: "Check Nearby Public Issues",
    },
    myReports: {
      title: "My Reports",
      subtitle: "Search, filter, and inspect timelines for every hazard report you have submitted.",
      searchPlaceholder: "Search description or area...",
    },
    footer:
      "MetroLens · See Your City. Improve Your City. · AGPL-3.0 Open Source · Map tiles © OpenStreetMap contributors · AI pothole screening is advisory only.",
  },
  bn: {
    nav: {
      publicMap: "পাবলিক ম্যাপ",
      dashboard: "ড্যাশবোর্ড",
      reportHazard: "সমস্যা জানান",
      myReports: "আমার রিপোর্ট",
      admin: "অ্যাডমিন",
      signIn: "সাইন ইন",
      getStarted: "শুরু করুন",
      register: "নিবন্ধন",
      signOut: "সাইন আউট",
      checkingSession: "সেশন যাচাই হচ্ছে...",
      notifications: "বিজ্ঞপ্তি",
      noNotifications: "এখনও কোনো বিজ্ঞপ্তি নেই।",
      markAllRead: "সব পঠিত চিহ্নিত করুন",
    },
    landing: {
      tagline: "আপনার শহর দেখুন। আপনার শহর গড়ুন।",
      subtitle:
        "MetroLens নাগরিকদের রাস্তার গর্ত, জলাবদ্ধতা, আবর্জনা, ভাঙা ফুটপাত, নষ্ট সড়কবাতি এবং ট্রাফিক চিহ্নের ছবি ও অবস্থান জমা দিতে সাহায্য করে। শুধু রাস্তার গর্তের ছবিতে সার্ভার-সাইড ONNX AI যাচাই ব্যবহৃত হয় এবং মডারেটর অনুমোদনের পরই ম্যাপে প্রকাশ করা হয়।",
      reportCta: "রাস্তার সমস্যা রিপোর্ট করুন",
      mapCta: "যাচাইকৃত পাবলিক ম্যাপ দেখুন",
      totalReports: "মোট জমাকৃত রিপোর্ট",
      verifiedHazards: "যাচাইকৃত সমস্যা",
      resolvedReports: "সমাধানকৃত রিপোর্ট",
      statsOffline: "সার্ভার অফলাইন বা চালু হওয়ার সময় লাইভ পরিসংখ্যান পাওয়া যায়নি।",
      statsLive: "PostgreSQL ডাটাবেস থেকে সরাসরি প্রাপ্ত সংখ্যা।",
      statsVerifiedNote: "মডারেটর যাচাইয়ের পর পাবলিক ম্যাপে প্রকাশিত।",
      statsResolvedNote: "অ্যাডমিনিস্ট্রেটর দ্বারা সমাধান হিসেবে চিহ্নিত।",
      step1Title: "ছবি আপলোড ও গর্ত শনাক্তকরণ",
      step1Desc:
        "FastAPI মেমোরিতে ছবি যাচাই করে EXIF ডেটা সরিয়ে YOLOv8s ONNX মডেলের মাধ্যমে সম্ভাব্য গর্ত ও কনফিডেন্স স্কোর দেখায়।",
      step2Title: "নাগরিক নিশ্চিতকরণ ও পিন",
      step2Desc:
        "নাগরিকরা AI ফলাফল নিশ্চিত বা বাতিল করেন, GPS বা ম্যাপ পিন যোগ করেন এবং জমা দেওয়ার আগে প্রিভিউ যাচাই করেন।",
      step3Title: "মডারেটর যাচাই ও প্রকাশ",
      step3Desc:
        "অনুমোদিত মডারেটররা প্রাইভেট প্রমাণ দেখে রিপোর্ট অনুমোদন করেন। ব্যক্তিগত তথ্য বা প্রাইভেট ছবি কখনো প্রকাশ করা হয় না।",
      aiNoticeTitle: "AI ব্যবহারের সীমাবদ্ধতা ও স্বচ্ছতা",
      aiNoticeBody:
        "AI স্ক্রিনিং শুধুমাত্র রাস্তার গর্তের জন্য প্রযোজ্য এবং কম আলো, বৃষ্টি বা ঝাপসা ছবিতে কম কাজ করতে পারে। অন্যান্য সব ক্যাটাগরি ম্যানুয়ালি জমা হয়। বাউন্ডিং-বক্স ভিত্তিক তীব্রতা একটি স্বচ্ছ অনুমান মাত্র এবং কোনো স্বয়ংক্রিয় সরকারি ব্যবস্থার সাথে যুক্ত নয়।",
    },
    auth: {
      signInTitle: "MetroLens-এ সাইন ইন করুন",
      signInSubtitle: "আপনার ড্যাশবোর্ড, রিপোর্ট জমা এবং অগ্রগতি ট্র্যাকিংয়ে প্রবেশ করুন।",
      email: "ইমেইল",
      password: "পাসওয়ার্ড",
      signingIn: "সাইন ইন হচ্ছে...",
      needAccount: "নতুন অ্যাকাউন্ট প্রয়োজন?",
      registerTitle: "নাগরিক অ্যাকাউন্ট তৈরি করুন",
      registerSubtitle: "রাস্তার সমস্যা জানান এবং যাচাইয়ের অগ্রগতি অনুসরণ করুন।",
      fullName: "পূর্ণ নাম",
      passwordHint: "কমপক্ষে ৬ অক্ষর",
      creatingAccount: "অ্যাকাউন্ট তৈরি হচ্ছে...",
      createAccount: "অ্যাকাউন্ট তৈরি করুন",
      alreadyRegistered: "আগে থেকেই নিবন্ধিত?",
    },
    categories: {
      pothole: "গর্ত / রাস্তার ক্ষতি",
      waterlogging: "জলাবদ্ধতা",
      garbage: "আবর্জনা / বর্জ্য",
      broken_streetlight: "নষ্ট সড়কবাতি",
      damaged_sidewalk: "ক্ষতিগ্রস্ত ফুটপাত",
      road_sign_damage: "ক্ষতিগ্রস্ত সড়ক চিহ্ন",
      other: "অন্যান্য নাগরিক সমস্যা",
    },
    statuses: {
      pending: "জমাকৃত",
      submitted: "জমাকৃত",
      under_review: "পর্যালোচনাধীন",
      verified: "যাচাইকৃত",
      in_progress: "কাজ চলমান",
      resolved: "সমাধানকৃত",
      rejected: "প্রত্যাখ্যাত",
    },
    severities: {
      low: "কম",
      medium: "মাঝারি",
      high: "বেশি",
    },
    priorities: {
      low: "নিম্ন অগ্রাধিকার",
      medium: "মাঝারি অগ্রাধিকার",
      high: "উচ্চ অগ্রাধিকার",
      critical: "জরুরি অগ্রাধিকার",
    },
    map: {
      title: "যাচাইকৃত পাবলিক সমস্যা ম্যাপ",
      subtitle:
        "শুধুমাত্র মডারেটর অনুমোদিত সমস্যা দেখানো হয়। নাগরিকের ব্যক্তিগত তথ্য বা প্রাইভেট ছবি প্রকাশ করা হয় না।",
      mapView: "ম্যাপ",
      listView: "তালিকা",
      searchPlaceholder: "এলাকা বা বিবরণ দিয়ে খুঁজুন...",
      allCategories: "সব ক্যাটাগরি",
      allPublicStatuses: "সব পাবলিক অবস্থা",
      allSeverities: "সব তীব্রতা",
      confirmIssue: "সমস্যাটি নিশ্চিত করুন",
      confirmedIssue: "আপনি নিশ্চিত করেছেন",
      signInToConfirm: "নিশ্চিত করতে সাইন ইন করুন",
      rulePriorityTitle: "নিয়ম-ভিত্তিক অগ্রাধিকার (AI নয়)",
      areaHealthTitle: "এলাকাভিত্তিক সূচক সারসংক্ষেপ",
      areaHealthEmpty: "এখনও অনুমোদিত এলাকাভিত্তিক ডেটা নেই।",
    },
    reportNew: {
      title: "নাগরিক সমস্যা রিপোর্ট করুন",
      subtitle:
        "AI স্ক্রিনিং শুধুমাত্র রাস্তার গর্তের জন্য উপলব্ধ। অন্যান্য সব ক্যাটাগরি ম্যানুয়াল রিপোর্ট হিসেবে জমা হয়।",
      duplicateTitle: "কাছাকাছি সম্ভাব্য একই ধরনের রিপোর্ট পাওয়া গেছে",
      duplicateNote:
        "একই ক্যাটাগরির সক্রিয় রিপোর্ট কাছাকাছি রয়েছে। এটি ভিন্ন সমস্যা হলে তবুও জমা দিতে পারেন।",
      reviewPreview: "রিপোর্ট প্রিভিউ দেখুন",
      submitReport: "নিশ্চিত করে রিপোর্ট জমা দিন",
    },
    dashboard: {
      welcome: "স্বাগতম",
      subtitle: "আপনার জমাকৃত রিপোর্টের অবস্থা দেখুন এবং নতুন সমস্যা জানান।",
      newReport: "নতুন রিপোর্ট",
      recentReports: "সাম্প্রতিক রিপোর্ট",
      nearbyTitle: "কাছাকাছি যাচাইকৃত সমস্যা",
      nearbyButton: "কাছাকাছি পাবলিক সমস্যা দেখুন",
    },
    myReports: {
      title: "আমার রিপোর্টসমূহ",
      subtitle: "আপনার সব রিপোর্ট খুঁজুন, ফিল্টার করুন এবং টাইমলাইন দেখুন।",
      searchPlaceholder: "বিবরণ বা এলাকা দিয়ে খুঁজুন...",
    },
    footer:
      "MetroLens · আপনার শহর দেখুন। আপনার শহর গড়ুন। · AGPL-3.0 Open Source · Map tiles © OpenStreetMap contributors · AI গর্ত শনাক্তকরণ শুধুমাত্র সহায়ক নির্দেশনা।",
  },
};
