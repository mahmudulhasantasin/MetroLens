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
    googleDisclosure: string;
    trustItems: [string, string, string];
    previewLabel: string;
    previewLocationLabel: string;
    previewJurisdictionLabel: string;
    previewDepartmentLabel: string;
    previewStatusLabel: string;
    previewRuleNote: string;
    workflowTitle: string;
    workflowSubtitle: string;
    directoryTitle: string;
    directorySubtitle: string;
    directoryCategoryCol: string;
    directoryDepartmentCol: string;
    directoryCta: string;
  };
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    email: string;
    password: string;
    signingIn: string;
    demoLogin: string;
    demoSigningIn: string;
    signedInToast: string;
    signInFailed: string;
    needAccount: string;
    registerTitle: string;
    registerSubtitle: string;
    fullName: string;
    passwordHint: string;
    creatingAccount: string;
    createAccount: string;
    accountCreatedToast: string;
    confirmEmailNotice: string;
    registrationFailed: string;
    alreadyRegistered: string;
    orDivider: string;
    citizenTab: string;
    authorityTab: string;
    citizenAccessLabel: string;
    authorityAccessLabel: string;
    authoritySubtitle: string;
    authorityDemoLogin: string;
    authorityDemoSigningIn: string;
    authorityRoleRequired: string;
  };
  categories: Record<IssueType, string>;
  categoryDescriptions: Record<IssueType, string>;
  statuses: Record<ReportStatus, string>;
  severities: Record<SeverityLevel, string>;
  priorities: Record<PriorityLevel, string>;
  map: {
    title: string;
    subtitle: string;
    mapView: string;
    listView: string;
    searchPlaceholder: string;
    searchLabel: string;
    filterCategory: string;
    filterStatus: string;
    filterSeverity: string;
    resetFilters: string;
    allCategories: string;
    allPublicStatuses: string;
    allSeverities: string;
    confirmIssue: string;
    confirmedIssue: string;
    signInToConfirm: string;
    rulePriorityTitle: string;
    areaHealthTitle: string;
    areaHealthEmpty: string;
    loadingMap: string;
    loadingHazards: string;
    noHazardsTitle: string;
    noHazardsDescription: string;
    publicHazardDetail: string;
    selectedDetailsAria: string;
    areaHealthMethodology: string;
    highSeverity: string;
    legendVerified: string;
    loadFailed: string;
    areaHealthUnavailable: string;
    communityConfirmedToast: string;
    communityRemovedToast: string;
    communityFailedToast: string;
  };
  chrome: {
    skipToContent: string;
    location: string;
    verifiedOnly: string;
    accessControl: string;
    signInRequired: string;
    signInDescription: string;
    signIn: string;
    createAccount: string;
    reportsGateDescription: string;
    moderatorRequired: string;
    moderatorDescription: string;
    returnToDashboard: string;
    footerBody: string;
    footerRecord: string;
    footerDisclosures: string;
    footerDisclosure1: string;
    footerDisclosure2: string;
    footerDisclosure3: string;
  };
  reportNew: {
    title: string;
    subtitle: string;
    authGateDesc: string;
    stepsAriaLabel: string;
    step1Label: string;
    step2Label: string;
    step3Label: string;
    issueCategory: string;
    aiOptionBadge: string;
    manualModePrefix: string;
    manualModeSuffix: string;
    switchCategoryPrefix: string;
    modeManualLabel: string;
    modeManualDesc: string;
    modeAiLabel: string;
    modeAiDesc: string;
    aiAutoDetectNotice: string;
    aiAutoDetectedBadge: string;
    citizenSelectedBadge: string;
    aiAutoDetectUnavailable: string;
    aiAnalyzingPhoto: string;
    aiDetectedCategoryLabel: string;
    overrideManually: string;
    categoryToggleHint: string;
    customProblemLabel: string;
    customProblemPlaceholder: string;
    customProblemRequiredError: string;
    photoLabel: string;
    choosePhoto: string;
    takePhoto: string;
    exifNotice: string;
    fileTooLargeError: string;
    missingPhotoError: string;
    confirmAiRequiredError: string;
    missingLocationError: string;
    shortDescriptionError: string;
    gpsUnavailableError: string;
    gpsFailedError: string;
    gpsCapturedToast: string;
    aiFailedError: string;
    submitFailedError: string;
    submittedToastTitle: string;
    copiedToast: string;
    copyFailedToast: string;
    aiScreeningTitle: string;
    aiScreeningHint: string;
    runAiButton: string;
    rerunAiButton: string;
    runningAiButton: string;
    detectionsLabel: string;
    latencyLabel: string;
    modelLabel: string;
    suggestedHeuristic: string;
    confirmAiResult: string;
    confirmPothole: string;
    rejectFalsePositive: string;
    noPotholeDetected: string;
    pinLocationTitle: string;
    useCurrentGps: string;
    selectedLocationPrefix: string;
    locationHint: string;
    duplicateTitle: string;
    duplicateNote: string;
    pendingNearbyNote: string;
    areaLabel: string;
    areaHint: string;
    areaPlaceholder: string;
    severityLabel: string;
    severitySourcePrefix: string;
    descriptionLabel: string;
    descriptionHint: string;
    descriptionPlaceholder: string;
    reviewPreview: string;
    previewHeading: string;
    previewSubheading: string;
    aiDetectedConfirmed: string;
    aiDetectedRejected: string;
    aiScreenedNone: string;
    manualReportBadge: string;
    coordinatesLabel: string;
    areaLandmarkLabel: string;
    notSpecified: string;
    descriptionHeading: string;
    backToEdit: string;
    uploadingSubmitting: string;
    submitReport: string;
    submittedHeading: string;
    submittedSubheading: string;
    trackingIdLabel: string;
    copyButton: string;
    referenceUuid: string;
    submittedAtLabel: string;
    viewReportTimeline: string;
    submitAnother: string;
    backToDashboard: string;
  };
  dashboard: {
    welcome: string;
    subtitle: string;
    authGateDesc: string;
    loadFailed: string;
    newReport: string;
    totalSubmitted: string;
    totalSubmittedHint: string;
    pendingReview: string;
    submittedCountSuffix: string;
    underReviewCountSuffix: string;
    verifiedActive: string;
    verifiedActiveHint: string;
    resolvedLabel: string;
    resolvedHint: string;
    statusOverviewTitle: string;
    statusBarAriaLabel: string;
    recentReports: string;
    viewAll: string;
    emptyTitle: string;
    emptyDescription: string;
    submitFirst: string;
    nearbyTitle: string;
    nearbyPrivacyHint: string;
    nearbyButton: string;
    nearbyGeoUnavailable: string;
    nearbyFetchFailed: string;
    nearbyPermissionDenied: string;
    retryLocation: string;
    nearbyEmpty: string;
    kmAway: string;
    openFullMap: string;
  };
  contributions: {
    title: string;
    subtitle: string;
    points: string;
    pointsNote: string;
    level: string;
    nextLevel: string;
    maxLevel: string;
    progress: string;
    breakdownTitle: string;
    badgesTitle: string;
    earned: string;
    locked: string;
    pointsSuffix: string;
    toastTitle: string;
    toastBody: string;
    dashboardCta: string;
    signInNote: string;
  };
  reportDetail: {
    publicBadge: string;
    publicNotice: string;
    backToPublicMap: string;
    backToMyReports: string;
    signInForPrivate: string;
    notFound: string;
    statusTimeline: string;
    pinnedLocation: string;
    submittedDetails: string;
    communityConfirmations: string;
  };
  myReports: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchLabel: string;
    filterCategory: string;
    filterStatus: string;
    allStatuses: string;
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
      tagline: "Routing Dhaka's civic issues to the right city corporation and department.",
      subtitle:
        "MetroLens helps Dhaka residents report potholes, waterlogging, waste piles, damaged sidewalks, streetlights, and road signage. Each report is matched to Dhaka North (DNCC) or Dhaka South (DSCC) with a proposed department, reviewed by moderators, and published on the public map once verified.",
      reportCta: "Report a Road Hazard",
      mapCta: "View Verified Public Map",
      totalReports: "Published Civic Reports",
      verifiedHazards: "Verified & Active Hazards",
      resolvedReports: "Resolved Reports",
      statsOffline: "",
      statsLive: "Verified and active community reports.",
      statsVerifiedNote: "Moderator-verified reports visible on the public map.",
      statsResolvedNote: "Marked resolved by platform administrators.",
      step1Title: "Upload Photo & AI Assist",
      step1Desc:
        "Upload a hazard photo with location privacy protection. Optional AI screening can highlight visible issues before you confirm.",
      step2Title: "Jurisdiction & Department Match",
      step2Desc:
        "Pin your Dhaka location on the map to automatically identify DNCC or DSCC and the proposed department for the issue category.",
      step3Title: "Moderator Verification",
      step3Desc:
        "Moderators review submitted evidence and update repair status. Only verified and resolved reports appear on the public map.",
      aiNoticeTitle: "AI-assisted screening",
      aiNoticeBody:
        "AI suggestions and bounding-box severity estimates are advisory only—you always confirm or edit before submitting. Department labels are rule-based proposals and do not represent automated government dispatch.",
      googleDisclosure:
        "Disclosure: Photos submitted for AI screening may be processed by the Google Gemini API.",
      trustItems: [
        "DNCC & DSCC boundary matching",
        "7 civic hazard categories",
        "Moderator-verified public map",
      ],
      previewLabel: "Interactive routing preview (sample)",
      previewLocationLabel: "Location",
      previewJurisdictionLabel: "City Corporation",
      previewDepartmentLabel: "Proposed Department",
      previewStatusLabel: "Visibility",
      previewRuleNote: "Rule-based proposal · Admin verifies before public map",
      workflowTitle: "From street photo to verified public record",
      workflowSubtitle:
        "Every report follows a transparent, human-verified path with zero private data exposed.",
      directoryTitle: "Supported Civic Issues & Proposed Departments",
      directorySubtitle:
        "Select any category when reporting; MetroLens pairs your Dhaka location with the relevant city corporation and department.",
      directoryCategoryCol: "Issue Category",
      directoryDepartmentCol: "Proposed Department (Rule-Based)",
      directoryCta: "Start a report",
    },
    auth: {
      signInTitle: "Sign in to MetroLens",
      signInSubtitle: "Access your citizen dashboard, submit hazard reports, and track updates.",
      email: "Email",
      password: "Password",
      signingIn: "Signing in...",
      demoLogin: "Demo Citizen Login",
      demoSigningIn: "Signing in as demo citizen...",
      signedInToast: "Signed in to MetroLens",
      signInFailed: "Sign in failed.",
      needAccount: "Need an account?",
      registerTitle: "Create Citizen Account",
      registerSubtitle: "Report road hazards and track verification updates in your area.",
      fullName: "Full Name",
      passwordHint: "Minimum 6 characters",
      creatingAccount: "Creating account...",
      createAccount: "Create Account",
      accountCreatedToast: "Account created",
      confirmEmailNotice: "Account created! Please check your email to confirm your address before signing in.",
      registrationFailed: "Registration failed.",
      alreadyRegistered: "Already registered?",
      orDivider: "or",
      citizenTab: "Citizen",
      authorityTab: "Authority",
      citizenAccessLabel: "Citizen access",
      authorityAccessLabel: "Authority access",
      authoritySubtitle: "Sign in with your municipal moderator credentials to verify reports and update status.",
      authorityDemoLogin: "Demo Authority Login",
      authorityDemoSigningIn: "Signing in as authority...",
      authorityRoleRequired: "This account does not have authority (admin) privileges.",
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
    categoryDescriptions: {
      pothole: "Road surface craters, asphalt collapse, or deep wheel-track damage.",
      waterlogging: "Standing stormwater, blocked drains, or flooded roadway sections.",
      garbage: "Uncollected roadside waste piles, illegal dumping, or overflowing bins.",
      broken_streetlight: "Unlit, flickering, or physically damaged public street lamps.",
      damaged_sidewalk: "Cracked pavement slabs, open utility pits, or obstructed footpaths.",
      road_sign_damage: "Bent, missing, obscured, or unreadable traffic and street signage.",
      other: "Any public infrastructure hazard not covered by the categories above.",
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
      searchLabel: "Search public hazards",
      filterCategory: "Filter by issue category",
      filterStatus: "Filter by public status",
      filterSeverity: "Filter by severity",
      resetFilters: "Reset Filters",
      allCategories: "All Categories",
      allPublicStatuses: "All Public Statuses",
      allSeverities: "All Severities",
      confirmIssue: "Confirm Issue",
      confirmedIssue: "Confirmed by You",
      signInToConfirm: "Sign in to confirm this issue",
      rulePriorityTitle: "Rule-Based Priority (Not AI)",
      areaHealthTitle: "Area Health Overview",
      areaHealthEmpty: "No approved area-level reports available yet.",
      loadingMap: "Loading OpenStreetMap.",
      loadingHazards: "Loading approved public hazards…",
      noHazardsTitle: "No approved public hazards match these filters",
      noHazardsDescription:
        "Only moderator-verified, in-progress, and resolved hazards appear here.",
      publicHazardDetail: "Public hazard detail",
      selectedDetailsAria: "Selected hazard details",
      areaHealthMethodology:
        "Transparent aggregate indicator computed from moderator-approved public reports per area. It is not an official municipal rating.",
      highSeverity: "High severity",
      legendVerified: "Verified · coloured by category",
      loadFailed: "Failed to load public hazards.",
      areaHealthUnavailable: "Area health unavailable.",
      communityConfirmedToast: "Community confirmation recorded.",
      communityRemovedToast: "Community confirmation removed.",
      communityFailedToast: "Could not update community confirmation.",
    },
    chrome: {
      skipToContent: "Skip to content",
      location: "Dhaka",
      verifiedOnly: "Verified reports only · Moderated record",
      accessControl: "MetroLens · Access control",
      signInRequired: "Sign in required",
      signInDescription: "Sign in with your MetroLens account to continue.",
      signIn: "Sign In",
      createAccount: "Create Account",
      reportsGateDescription: "Sign in to view and filter your submitted hazard reports.",
      moderatorRequired: "Moderator access required",
      moderatorDescription:
        "This workspace is restricted to verified civic moderators. Citizen accounts can still report hazards and follow the public record.",
      returnToDashboard: "Return to Citizen Dashboard",
      footerBody:
        "A moderated public record of Dhaka’s road and civic hazards. Verified entries only; private evidence and reporter identities stay private.",
      footerRecord: "The record",
      footerDisclosures: "Disclosures",
      footerDisclosure1: "Department assignments are rule-based proposals, not government dispatch.",
      footerDisclosure2: "Bounding-box severity is a heuristic estimate, never an AI prediction.",
      footerDisclosure3: "Photos submitted for screening may be processed by the Google Gemini API.",
    },
    reportNew: {
      title: "Submit Civic Hazard Report",
      subtitle:
        "Optional AI Vision screening supports all 7 civic hazard categories (with local ONNX fallback for potholes). You can always confirm, reject, or submit manually.",
      authGateDesc: "Sign in to upload road hazard photos and run optional AI hazard screening.",
      stepsAriaLabel: "Reporting workflow steps",
      step1Label: "1. Evidence & Location",
      step2Label: "2. Review Preview",
      step3Label: "3. Tracking ID",
      issueCategory: "Issue Category",
      aiOptionBadge: "AI Ready",
      manualModePrefix: "Manual mode:",
      manualModeSuffix: "reports are submitted for human moderator review without AI inference.",
      switchCategoryPrefix: "AI detected a different hazard category:",
      modeManualLabel: "Citizen selects",
      modeManualDesc: "Pick the hazard category yourself",
      modeAiLabel: "AI auto-detect",
      modeAiDesc: "Upload a photo and let AI detect the hazard",
      aiAutoDetectNotice: "Attach or capture a photo in step 02 below. AI will inspect the image and select the hazard category automatically.",
      aiAutoDetectedBadge: "AI-detected",
      citizenSelectedBadge: "Citizen selected",
      aiAutoDetectUnavailable: "AI screening is currently disabled on the server. Please select the category manually.",
      aiAnalyzingPhoto: "Analyzing photo with AI to detect hazard type...",
      aiDetectedCategoryLabel: "Detected category:",
      overrideManually: "Change manually",
      categoryToggleHint: "Click to choose from all 7 categories",
      customProblemLabel: "Specify Custom Problem",
      customProblemPlaceholder: "e.g., Broken drainage cover, fallen tree branch, exposed electric pole",
      customProblemRequiredError: "Please specify your custom problem title (at least 3 characters).",
      photoLabel: "Supporting Photo (JPEG, PNG, WebP ≤ 5 MB)",
      choosePhoto: "Choose road hazard photo",
      takePhoto: "Take Photo with Camera",
      exifNotice: "EXIF metadata is stripped automatically before storage",
      fileTooLargeError: "Image exceeds the 5 MB upload limit.",
      missingPhotoError: "Please attach a supporting photo (JPEG, PNG, or WebP).",
      confirmAiRequiredError: "Please confirm or reject the AI hazard detection before continuing.",
      missingLocationError: "Please capture GPS coordinates or click a pin on the map.",
      shortDescriptionError: "Please write at least 10 characters describing the hazard.",
      gpsUnavailableError: "Browser geolocation is unavailable. Click on the map instead.",
      gpsFailedError: "Could not acquire GPS fix. Click on the map to pick a location manually.",
      gpsCapturedToast: "GPS coordinates captured",
      aiFailedError: "AI detection failed.",
      submitFailedError: "Report submission failed.",
      submittedToastTitle: "Hazard report submitted",
      copiedToast: "Tracking ID copied",
      copyFailedToast: "Could not copy to clipboard",
      aiScreeningTitle: "Optional AI Hazard Screening (Vision LLM + ONNX Fallback)",
      aiScreeningHint: "Analyzes your photo server-side for all 7 civic categories; you remain in full control.",
      runAiButton: "Run AI Screening",
      rerunAiButton: "Re-run Screening",
      runningAiButton: "Analyzing...",
      detectionsLabel: "Detections",
      latencyLabel: "Latency",
      modelLabel: "Model",
      suggestedHeuristic: "Suggested heuristic severity:",
      confirmAiResult: "Confirm AI result:",
      confirmPothole: "Confirm Hazard",
      rejectFalsePositive: "Reject False Positive",
      noPotholeDetected:
        "No matching hazard detected above confidence threshold. You can still submit this report for human review.",
      pinLocationTitle: "Pin Location (GPS or Map Click)",
      useCurrentGps: "Use Current GPS",
      selectedLocationPrefix: "Selected:",
      locationHint: "Click anywhere on the map or press Use Current GPS.",
      duplicateTitle: "Possible Duplicate Reports Nearby",
      duplicateNote:
        "Active approved reports of the same category already exist nearby. You may still submit if this is a distinct hazard.",
      pendingNearbyNote: "unmoderated report(s) in this category are also awaiting moderator review nearby.",
      areaLabel: "Area / Neighborhood",
      areaHint: "Optional locality name for public map search",
      areaPlaceholder: "e.g., Banani Road 11",
      severityLabel: "Severity",
      severitySourcePrefix: "Source:",
      descriptionLabel: "Hazard Description",
      descriptionHint: "Include lane impact, nearby landmarks, or pedestrian risk (min 10 chars)",
      descriptionPlaceholder: "Describe the hazard location, road lane impact, and visibility...",
      reviewPreview: "Review Report Preview",
      previewHeading: "Preview Report Before Submission",
      previewSubheading: "Verify your photo, category, coordinates, and description before uploading.",
      aiDetectedConfirmed: "confirmed by you",
      aiDetectedRejected: "rejected by you",
      aiScreenedNone: "AI screened (no pothole box above threshold)",
      manualReportBadge: "Manual citizen report (no AI detection)",
      coordinatesLabel: "Coordinates",
      areaLandmarkLabel: "Area / Landmark",
      notSpecified: "Not specified",
      descriptionHeading: "Description",
      backToEdit: "Back to Edit",
      uploadingSubmitting: "Uploading & Submitting...",
      submitReport: "Confirm & Submit Report",
      submittedHeading: "Report Submitted for Moderation",
      submittedSubheading:
        "Your evidence has been stored privately. Moderators will review it before publishing to the public map.",
      trackingIdLabel: "Report Tracking ID",
      copyButton: "Copy",
      referenceUuid: "Reference UUID:",
      submittedAtLabel: "Submitted At",
      viewReportTimeline: "View Report & Status Timeline",
      submitAnother: "Submit Another Report",
      backToDashboard: "Back to Dashboard",
    },
    dashboard: {
      welcome: "Welcome",
      subtitle: "Track your submitted road hazard reports, monitor moderation progress, and report new issues.",
      authGateDesc: "Please sign in to view your citizen dashboard.",
      loadFailed: "Failed to load dashboard.",
      newReport: "New Hazard Report",
      totalSubmitted: "Total Submitted",
      totalSubmittedHint: "All hazard reports filed by you",
      pendingReview: "Pending & Review",
      submittedCountSuffix: "submitted",
      underReviewCountSuffix: "under review",
      verifiedActive: "Verified Active",
      verifiedActiveHint: "Published on the public hazard map",
      resolvedLabel: "Resolved",
      resolvedHint: "Closed after remediation",
      statusOverviewTitle: "Report Status Overview",
      statusBarAriaLabel: "Status distribution bar",
      recentReports: "Recent Reports",
      viewAll: "View all",
      emptyTitle: "No reports submitted yet",
      emptyDescription:
        "Document a road pothole, streetlight fault, drainage blockage, or waste pile to track its moderation status.",
      submitFirst: "Submit First Report",
      nearbyTitle: "Nearby Verified Issues",
      nearbyPrivacyHint:
        "Optionally share your browser location to inspect approved public hazards within 10 km. Coordinates stay in memory for this lookup only.",
      nearbyButton: "Check Nearby Public Issues",
      nearbyGeoUnavailable: "Browser geolocation is unavailable on this device.",
      nearbyFetchFailed: "Could not fetch nearby public hazards.",
      nearbyPermissionDenied: "Location permission was declined. Enable location access or browse the Public Map.",
      retryLocation: "Retry Location",
      nearbyEmpty: "No verified public hazards found within 10 km of your location.",
      kmAway: "km away",
      openFullMap: "Open Full Public Map",
    },
    contributions: {
      title: "Civic Points",
      subtitle: "Recognition for real reports and community confirmations — never for page visits.",
      points: "Points",
      pointsNote: "Derived from your verified platform activity.",
      level: "Level",
      nextLevel: "Next",
      maxLevel: "Highest level reached",
      progress: "Progress",
      breakdownTitle: "How your points add up",
      badgesTitle: "Badges",
      earned: "Earned",
      locked: "Locked",
      pointsSuffix: "pts",
      toastTitle: "Civic points updated",
      toastBody: "Thanks for keeping the record accurate.",
      dashboardCta: "View your contributions",
      signInNote: "Sign in to see your civic points and badges.",
    },
    reportDetail: {
      publicBadge: "Public Verified Record",
      publicNotice:
        "Public summary view. Citizen identities, private photos, and internal moderator notes are withheld for privacy.",
      backToPublicMap: "Back to Public Map",
      backToMyReports: "Back to My Reports",
      signInForPrivate: "Sign in to view your private evidence photo and moderation timeline",
      notFound: "Report not found or not yet approved for public display.",
      statusTimeline: "Status Timeline",
      pinnedLocation: "Pinned Location",
      submittedDetails: "Submitted Details",
      communityConfirmations: "Community Confirmations",
    },
    myReports: {
      title: "My Reports",
      subtitle: "Search, filter, and inspect timelines for every hazard report you have submitted.",
      searchPlaceholder: "Search description or area...",
      searchLabel: "Search my reports",
      filterCategory: "Filter my reports by category",
      filterStatus: "Filter my reports by status",
      allStatuses: "All statuses",
    },
    footer:
      "MetroLens · Dhaka Civic Reporting · Map tiles © OpenStreetMap contributors · Boundaries © OCHA COD-AB (CC BY) · Photos may be processed by Google Gemini API",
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
      tagline: "ঢাকার নাগরিকের সমস্যা, সঠিক সিটি কর্পোরেশনের সঠিক বিভাগে পৌঁছে দেওয়ার প্ল্যাটফর্ম",
      subtitle:
        "MetroLens-এর মাধ্যমে ঢাকার নাগরিকরা রাস্তার গর্ত, জলাবদ্ধতা, আবর্জনা, ভাঙা ফুটপাত, সড়কবাতি ও ট্রাফিক চিহ্নের ছবি ও অবস্থান জানাতে পারেন। প্রতিটি রিপোর্ট ঢাকা উত্তর (DNCC) বা ঢাকা দক্ষিণ (DSCC) এবং প্রস্তাবিত বিভাগের সাথে যুক্ত হয় এবং মডারেটর যাচাইয়ের পর পাবলিক ম্যাপে প্রকাশিত হয়।",
      reportCta: "রাস্তার সমস্যা রিপোর্ট করুন",
      mapCta: "যাচাইকৃত পাবলিক ম্যাপ দেখুন",
      totalReports: "প্রকাশিত নাগরিক রিপোর্ট",
      verifiedHazards: "যাচাইকৃত সক্রিয় সমস্যা",
      resolvedReports: "সমাধানকৃত রিপোর্ট",
      statsOffline: "",
      statsLive: "যাচাইকৃত ও চলমান নাগরিক রিপোর্ট।",
      statsVerifiedNote: "মডারেটর যাচাইয়ের পর পাবলিক ম্যাপে প্রকাশিত।",
      statsResolvedNote: "অ্যাডমিনিস্ট্রেটর দ্বারা সমাধান হিসেবে চিহ্নিত।",
      step1Title: "ছবি আপলোড ও AI সহায়তা",
      step1Desc:
        "গোপনীয়তা বজায় রেখে সমস্যার ছবি আপলোড করুন। চাইলে AI স্ক্রিনিংয়ের সহায়তা নিয়ে সমস্যা চিহ্নিত করতে পারেন।",
      step2Title: "সিটি কর্পোরেশন ও বিভাগ নির্ধারণ",
      step2Desc:
        "ঢাকার ম্যাপে অবস্থান পিন করলে স্বয়ংক্রিয়ভাবে DNCC বা DSCC এবং সমস্যার ধরন অনুযায়ী প্রস্তাবিত বিভাগ দেখানো হয়।",
      step3Title: "মডারেটর যাচাই ও প্রকাশ",
      step3Desc:
        "মডারেটররা প্রমাণ যাচাই করে রিপোর্টের অবস্থা হালনাগাদ করেন। কেবল যাচাইকৃত ও সমাধানকৃত রিপোর্টই পাবলিক ম্যাপে দেখা যায়।",
      aiNoticeTitle: "AI-সহায়ক যাচাই",
      aiNoticeBody:
        "AI পরামর্শ ও তীব্রতার অনুমান শুধুমাত্র সহায়ক নির্দেশনা—জমা দেওয়ার আগে আপনি নিজেই যাচাই ও পরিবর্তন করতে পারবেন। প্রস্তাবিত বিভাগ নিয়ম-ভিত্তিক এবং এটি কোনো স্বয়ংক্রিয় সরকারি ব্যবস্থার সাথে যুক্ত নয়।",
      googleDisclosure:
        "তথ্য-ব্যবহার: AI যাচাইয়ের জন্য পাঠানো ছবি Google Gemini API দ্বারা প্রক্রিয়াজাত হতে পারে।",
      trustItems: [
        "DNCC ও DSCC সীমানা নির্ধারণ",
        "৭টি নাগরিক সমস্যার ধরন",
        "মডারেটর-যাচাইকৃত পাবলিক ম্যাপ",
      ],
      previewLabel: "ইন্টারঅ্যাক্টিভ রাউটিং প্রিভিউ (নমুনা)",
      previewLocationLabel: "অবস্থান",
      previewJurisdictionLabel: "সিটি কর্পোরেশন",
      previewDepartmentLabel: "প্রস্তাবিত বিভাগ",
      previewStatusLabel: "প্রকাশনা",
      previewRuleNote: "নিয়ম-ভিত্তিক প্রস্তাব · পাবলিক ম্যাপে প্রকাশের আগে অ্যাডমিন যাচাই",
      workflowTitle: "রাস্তার ছবি থেকে যাচাইকৃত পাবলিক রেকর্ড",
      workflowSubtitle:
        "প্রতিটি রিপোর্ট স্বচ্ছ ও মানব-যাচাইকৃত প্রক্রিয়ার মধ্য দিয়ে যায়; ব্যক্তিগত তথ্য কখনো প্রকাশ হয় না।",
      directoryTitle: "যেসব নাগরিক সমস্যা জানানো যায় ও প্রস্তাবিত বিভাগ",
      directorySubtitle:
        "রিপোর্ট করার সময় ধরন নির্বাচন করলে MetroLens আপনার ঢাকার অবস্থান অনুযায়ী সিটি কর্পোরেশন ও বিভাগ নির্ধারণ করে।",
      directoryCategoryCol: "সমস্যার ধরন",
      directoryDepartmentCol: "প্রস্তাবিত বিভাগ (নিয়ম-ভিত্তিক)",
      directoryCta: "রিপোর্ট শুরু করুন",
    },
    auth: {
      signInTitle: "MetroLens-এ সাইন ইন করুন",
      signInSubtitle: "আপনার ড্যাশবোর্ড, রিপোর্ট জমা এবং অগ্রগতি ট্র্যাকিংয়ে প্রবেশ করুন।",
      email: "ইমেইল",
      password: "পাসওয়ার্ড",
      signingIn: "সাইন ইন হচ্ছে...",
      demoLogin: "ডেমো নাগরিক লগইন",
      demoSigningIn: "ডেমো অ্যাকাউন্টে লগইন হচ্ছে...",
      signedInToast: "MetroLens-এ সাইন ইন সম্পন্ন হয়েছে",
      signInFailed: "সাইন ইন ব্যর্থ হয়েছে।",
      needAccount: "নতুন অ্যাকাউন্ট প্রয়োজন?",
      registerTitle: "নাগরিক অ্যাকাউন্ট তৈরি করুন",
      registerSubtitle: "রাস্তার সমস্যা জানান এবং যাচাইয়ের অগ্রগতি অনুসরণ করুন।",
      fullName: "পূর্ণ নাম",
      passwordHint: "কমপক্ষে ৬ অক্ষর",
      creatingAccount: "অ্যাকাউন্ট তৈরি হচ্ছে...",
      createAccount: "অ্যাকাউন্ট তৈরি করুন",
      accountCreatedToast: "অ্যাকাউন্ট তৈরি হয়েছে",
      confirmEmailNotice: "অ্যাকাউন্ট তৈরি হয়েছে! সাইন ইন করার আগে আপনার ইমেইল যাচাই করুন।",
      registrationFailed: "নিবন্ধন ব্যর্থ হয়েছে।",
      alreadyRegistered: "আগে থেকেই নিবন্ধিত?",
      orDivider: "অথবা",
      citizenTab: "নাগরিক",
      authorityTab: "কর্তৃপক্ষ",
      citizenAccessLabel: "নাগরিক প্রবেশ",
      authorityAccessLabel: "কর্তৃপক্ষ প্রবেশ",
      authoritySubtitle: "রিপোর্ট যাচাই ও অবস্থা হালনাগাদ করতে পৌর মডারেটর অ্যাকাউন্ট দিয়ে সাইন ইন করুন।",
      authorityDemoLogin: "ডেমো কর্তৃপক্ষ লগইন",
      authorityDemoSigningIn: "কর্তৃপক্ষ হিসেবে সাইন ইন হচ্ছে...",
      authorityRoleRequired: "এই অ্যাকাউন্টে কর্তৃপক্ষ (অ্যাডমিন) অনুমতি নেই।",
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
    categoryDescriptions: {
      pothole: "রাস্তার গর্ত, অ্যাসফল্ট ভেঙে যাওয়া বা চাকার দাগে গভীর ক্ষতি।",
      waterlogging: "জমে থাকা বৃষ্টির পানি, বন্ধ ড্রেন বা প্লাবিত সড়ক অংশ।",
      garbage: "রাস্তার পাশে জমে থাকা বর্জ্য, অবৈধ আবর্জনা ফেলা বা উপচে পড়া ডাস্টবিন।",
      broken_streetlight: "জ্বলে না, ঝিকিমিকি করে বা ভেঙে যাওয়া রাস্তার বাতি।",
      damaged_sidewalk: "ভাঙা ফুটপাত, খোলা ইউটিলিটি গর্ত বা চলাচলে বাধা।",
      road_sign_damage: "বাঁকা, অনুপস্থিত, ঢাকা পড়া বা অস্পষ্ট ট্রাফিক চিহ্ন।",
      other: "উপরের তালিকার বাইরে যেকোনো নাগরিক অবকাঠামো সমস্যা।",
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
      searchLabel: "পাবলিক সমস্যা খুঁজুন",
      filterCategory: "ক্যাটাগরি অনুযায়ী ফিল্টার",
      filterStatus: "পাবলিক অবস্থা অনুযায়ী ফিল্টার",
      filterSeverity: "তীব্রতা অনুযায়ী ফিল্টার",
      resetFilters: "ফিল্টার রিসেট",
      areaHealthEmpty: "এখনও অনুমোদিত এলাকাভিত্তিক ডেটা নেই।",
      loadingMap: "OpenStreetMap লোড হচ্ছে।",
      loadingHazards: "অনুমোদিত পাবলিক সমস্যা লোড হচ্ছে…",
      noHazardsTitle: "এই ফিল্টারে কোনো অনুমোদিত পাবলিক সমস্যা নেই",
      noHazardsDescription:
        "শুধুমাত্র মডারেটর-যাচাইকৃত, চলমান ও সমাধানকৃত সমস্যা এখানে দেখা যায়।",
      publicHazardDetail: "পাবলিক সমস্যার বিবরণ",
      selectedDetailsAria: "নির্বাচিত সমস্যার বিবরণ",
      areaHealthMethodology:
        "মডারেটর-অনুমোদিত পাবলিক রিপোর্ট থেকে এলাকাভিত্তিক স্বচ্ছ সূচক। এটি কোনো সরকারি অবকাঠামো রেটিং নয়।",
      highSeverity: "উচ্চ তীব্রতা",
      legendVerified: "যাচাইকৃত · ক্যাটাগরি অনুযায়ী রঙ",
      loadFailed: "পাবলিক সমস্যা লোড করা যায়নি।",
      areaHealthUnavailable: "এলাকাভিত্তিক স্বাস্থ্য সূচক পাওয়া যাচ্ছে না।",
      communityConfirmedToast: "কমিউনিটি কনফার্মেশন রেকর্ড হয়েছে।",
      communityRemovedToast: "কমিউনিটি কনফার্মেশন সরানো হয়েছে।",
      communityFailedToast: "কমিউনিটি কনফার্মেশন আপডেট করা যায়নি।",
    },
    chrome: {
      skipToContent: "মূল কনটেন্টে যান",
      location: "ঢাকা",
      verifiedOnly: "শুধু যাচাইকৃত রিপোর্ট · মডারেটেড রেকর্ড",
      accessControl: "MetroLens · অ্যাক্সেস নিয়ন্ত্রণ",
      signInRequired: "সাইন ইন প্রয়োজন",
      signInDescription: "চালিয়ে যেতে আপনার MetroLens অ্যাকাউন্টে সাইন ইন করুন।",
      signIn: "সাইন ইন",
      createAccount: "অ্যাকাউন্ট তৈরি করুন",
      reportsGateDescription: "আপনার জমা দেওয়া রিপোর্ট দেখতে ও ফিল্টার করতে সাইন ইন করুন।",
      moderatorRequired: "মডারেটর অ্যাক্সেস প্রয়োজন",
      moderatorDescription:
        "এই ওয়ার্কস্পেস শুধু যাচাইকৃত নাগরিক মডারেটরদের জন্য। নাগরিক অ্যাকাউন্ট থেকেও সমস্যা রিপোর্ট করা ও পাবলিক রেকর্ড দেখা যাবে।",
      returnToDashboard: "নাগরিক ড্যাশবোর্ডে ফিরুন",
      footerBody:
        "ঢাকার সড়ক ও নাগরিক সমস্যার একটি মডারেটেড পাবলিক রেকর্ড। শুধু যাচাইকৃত তথ্য; ব্যক্তিগত প্রমাণ ও রিপোর্টারের পরিচয় গোপন থাকে।",
      footerRecord: "রেকর্ড",
      footerDisclosures: "স্বচ্ছতা",
      footerDisclosure1: "বিভাগ নির্ধারণ নিয়ম-ভিত্তিক প্রস্তাব, সরকারি ডিসপ্যাচ নয়।",
      footerDisclosure2: "বাউন্ডিং-বক্স তীব্রতা একটি অনুমান, কখনোই AI পূর্বাভাস নয়।",
      footerDisclosure3: "যাচাইয়ের জন্য পাঠানো ছবি Google Gemini API দ্বারা প্রক্রিয়াজাত হতে পারে।",
    },
    reportNew: {
      title: "নাগরিক সমস্যা রিপোর্ট করুন",
      subtitle:
        "ঐচ্ছিক AI Vision স্ক্রিনিং ৭টি নাগরিক ক্যাটাগরিতেই কাজ করে (রাস্তার গর্তের জন্য স্থানীয় ONNX ফলব্যাকসহ)। আপনি যেকোনো সময় ফলাফল নিশ্চিত, বাতিল বা ম্যানুয়াল জমা দিতে পারবেন।",
      authGateDesc: "রাস্তার সমস্যার ছবি আপলোড ও ঐচ্ছিক AI যাচাই চালাতে সাইন ইন করুন।",
      stepsAriaLabel: "রিপোর্ট জমার ধাপসমূহ",
      step1Label: "১. ছবি ও অবস্থান",
      step2Label: "২. প্রিভিউ যাচাই",
      step3Label: "৩. ট্র্যাকিং আইডি",
      issueCategory: "সমস্যার ধরন",
      aiOptionBadge: "AI প্রস্তুত",
      manualModePrefix: "ম্যানুয়াল মোড:",
      manualModeSuffix: "রিপোর্টগুলো AI ছাড়াই মডারেটর পর্যালোচনার জন্য জমা হয়।",
      switchCategoryPrefix: "AI ভিন্ন একটি ক্যাটাগরি শনাক্ত করেছে:",
      modeManualLabel: "নাগরিক নির্বাচন",
      modeManualDesc: "নিজেই সমস্যার ধরন বেছে নিন",
      modeAiLabel: "AI সরাসরি শনাক্ত",
      modeAiDesc: "ছবি দিলে AI নিজেই ধরন শনাক্ত করবে",
      aiAutoDetectNotice: "নিচের ০২ নম্বর ধাপে ছবি যুক্ত করুন বা তুলুন। AI ছবিটি বিশ্লেষণ করে স্বয়ংক্রিয়ভাবে সমস্যার ধরন নির্ধারণ করবে।",
      aiAutoDetectedBadge: "AI শনাক্তকৃত",
      citizenSelectedBadge: "নাগরিক নির্বাচিত",
      aiAutoDetectUnavailable: "সার্ভারে AI স্ক্রিনিং বর্তমানে বন্ধ আছে। অনুগ্রহ করে নিজেই ধরন নির্বাচন করুন।",
      aiAnalyzingPhoto: "সমস্যার ধরন শনাক্ত করতে AI দিয়ে ছবি বিশ্লেষণ হচ্ছে...",
      aiDetectedCategoryLabel: "শনাক্তকৃত ধরন:",
      overrideManually: "ম্যানুয়ালি পরিবর্তন করুন",
      categoryToggleHint: "সবগুলো ধরন দেখতে ক্লিক করুন",
      customProblemLabel: "কাস্টম সমস্যার নাম লিখুন",
      customProblemPlaceholder: "যেমন: ভাঙা ড্রেনের ঢাকনা, রাস্তায় গাছ পড়ে যাওয়া, ঝুঁকিপূর্ণ বৈদ্যুতিক খুঁটি",
      customProblemRequiredError: "অনুগ্রহ করে কাস্টম সমস্যার নাম লিখুন (কমপক্ষে ৩ অক্ষর)।",
      photoLabel: "সহায়ক ছবি (JPEG, PNG, WebP ≤ ৫ MB)",
      choosePhoto: "রাস্তার সমস্যার ছবি নির্বাচন করুন",
      takePhoto: "ক্যামেরা দিয়ে ছবি তুলুন",
      exifNotice: "সংরক্ষণের আগে EXIF মেটাডেটা স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়",
      fileTooLargeError: "ছবির আকার ৫ MB আপলোড সীমা ছাড়িয়েছে।",
      missingPhotoError: "অনুগ্রহ করে একটি সহায়ক ছবি (JPEG, PNG, বা WebP) যুক্ত করুন।",
      confirmAiRequiredError: "এগিয়ে যাওয়ার আগে AI শনাক্তকরণ ফলাফল নিশ্চিত বা বাতিল করুন।",
      missingLocationError: "অনুগ্রহ করে GPS অবস্থান নিন বা ম্যাপে পিন করুন।",
      shortDescriptionError: "অনুগ্রহ করে কমপক্ষে ১০ অক্ষরে সমস্যার বিবরণ লিখুন।",
      gpsUnavailableError: "ব্রাউজার লোকেশন পাওয়া যাচ্ছে না। অনুগ্রহ করে ম্যাপে ক্লিক করুন।",
      gpsFailedError: "GPS পাওয়া যায়নি। ম্যাপে ক্লিক করে ম্যানুয়ালি অবস্থান নির্বাচন করুন।",
      gpsCapturedToast: "GPS অবস্থান সংগৃহীত হয়েছে",
      aiFailedError: "AI শনাক্তকরণ ব্যর্থ হয়েছে।",
      submitFailedError: "রিপোর্ট জমা দেওয়া যায়নি।",
      submittedToastTitle: "রিপোর্ট জমা হয়েছে",
      copiedToast: "ট্র্যাকিং আইডি কপি হয়েছে",
      copyFailedToast: "ক্লিপবোর্ডে কপি করা যায়নি",
      aiScreeningTitle: "ঐচ্ছিক AI সমস্যা শনাক্তকরণ (Vision LLM + ONNX ফলব্যাক)",
      aiScreeningHint: "৭টি নাগরিক ক্যাটাগরিতেই সার্ভার-সাইড বিশ্লেষণ চালায়; চূড়ান্ত সিদ্ধান্ত আপনার।",
      runAiButton: "AI যাচাই চালান",
      rerunAiButton: "পুনরায় যাচাই করুন",
      runningAiButton: "বিশ্লেষণ চলছে...",
      detectionsLabel: "শনাক্ত",
      latencyLabel: "সময়",
      modelLabel: "মডেল",
      suggestedHeuristic: "প্রস্তাবিত হিউরিস্টিক তীব্রতা:",
      confirmAiResult: "AI ফলাফল নিশ্চিত করুন:",
      confirmPothole: "সমস্যা নিশ্চিত করুন",
      rejectFalsePositive: "ভুল শনাক্ত বাতিল করুন",
      noPotholeDetected:
        "নির্ধারিত সীমার উপরে কোনো সমস্যা শনাক্ত হয়নি। তবুও আপনি মানব পর্যালোচনার জন্য জমা দিতে পারেন।",
      pinLocationTitle: "অবস্থান পিন করুন (GPS বা ম্যাপ ক্লিক)",
      useCurrentGps: "বর্তমান GPS নিন",
      selectedLocationPrefix: "নির্বাচিত:",
      locationHint: "ম্যাপের যেকোনো স্থানে ক্লিক করুন বা বর্তমান GPS বোতাম চাপুন।",
      duplicateTitle: "কাছাকাছি সম্ভাব্য একই ধরনের রিপোর্ট পাওয়া গেছে",
      duplicateNote:
        "একই ক্যাটাগরির অনুমোদিত রিপোর্ট কাছাকাছি রয়েছে। এটি ভিন্ন সমস্যা হলে তবুও জমা দিতে পারেন।",
      pendingNearbyNote: "টি অ-অনুমোদিত রিপোর্টও কাছাকাছি মডারেটর পর্যালোচনার অপেক্ষায় রয়েছে।",
      areaLabel: "এলাকা / মহল্লা",
      areaHint: "পাবলিক ম্যাপে খোঁজার জন্য ঐচ্ছিক এলাকার নাম",
      areaPlaceholder: "যেমন: বনানী রোড ১১",
      severityLabel: "তীব্রতা",
      severitySourcePrefix: "উৎস:",
      descriptionLabel: "সমস্যার বিবরণ",
      descriptionHint: "লেনের প্রভাব, কাছের ল্যান্ডমার্ক বা পথচারী ঝুঁকি লিখুন (কমপক্ষে ১০ অক্ষর)",
      descriptionPlaceholder: "সমস্যার স্থান, রাস্তার প্রভাব ও দৃশ্যমানতা বর্ণনা করুন...",
      reviewPreview: "রিপোর্ট প্রিভিউ দেখুন",
      previewHeading: "জমা দেওয়ার আগে প্রিভিউ যাচাই করুন",
      previewSubheading: "আপলোড করার আগে ছবি, ধরন, অবস্থান ও বিবরণ মিলিয়ে নিন।",
      aiDetectedConfirmed: "আপনি নিশ্চিত করেছেন",
      aiDetectedRejected: "আপনি বাতিল করেছেন",
      aiScreenedNone: "AI যাচাই সম্পন্ন (সীমার উপরে গর্ত মেলেনি)",
      manualReportBadge: "ম্যানুয়াল নাগরিক রিপোর্ট (AI ছাড়া)",
      coordinatesLabel: "স্থানাঙ্ক",
      areaLandmarkLabel: "এলাকা / ল্যান্ডমার্ক",
      notSpecified: "উল্লেখ নেই",
      descriptionHeading: "বিবরণ",
      backToEdit: "সম্পাদনায় ফিরুন",
      uploadingSubmitting: "আপলোড ও জমা হচ্ছে...",
      submitReport: "নিশ্চিত করে রিপোর্ট জমা দিন",
      submittedHeading: "মডারেশনের জন্য রিপোর্ট জমা হয়েছে",
      submittedSubheading:
        "আপনার ছবি ব্যক্তিগতভাবে সংরক্ষিত হয়েছে। পাবলিক ম্যাপে প্রকাশের আগে মডারেটর যাচাই করবেন।",
      trackingIdLabel: "রিপোর্ট ট্র্যাকিং আইডি",
      copyButton: "কপি",
      referenceUuid: "রেফারেন্স UUID:",
      submittedAtLabel: "জমার সময়",
      viewReportTimeline: "রিপোর্ট ও টাইমলাইন দেখুন",
      submitAnother: "আরেকটি রিপোর্ট জমা দিন",
      backToDashboard: "ড্যাশবোর্ডে ফিরুন",
    },
    dashboard: {
      welcome: "স্বাগতম",
      subtitle: "আপনার জমাকৃত রিপোর্টের অবস্থা দেখুন এবং নতুন সমস্যা জানান।",
      authGateDesc: "আপনার ড্যাশবোর্ড দেখতে সাইন ইন করুন।",
      loadFailed: "ড্যাশবোর্ড লোড করা যায়নি।",
      newReport: "নতুন রিপোর্ট",
      totalSubmitted: "মোট জমাকৃত",
      totalSubmittedHint: "আপনার জমা দেওয়া সব রিপোর্ট",
      pendingReview: "অপেক্ষমাণ ও পর্যালোচনা",
      submittedCountSuffix: "জমাকৃত",
      underReviewCountSuffix: "পর্যালোচনাধীন",
      verifiedActive: "যাচাইকৃত সক্রিয়",
      verifiedActiveHint: "পাবলিক ম্যাপে প্রকাশিত",
      resolvedLabel: "সমাধানকৃত",
      resolvedHint: "সমাধানের পর বন্ধ",
      statusOverviewTitle: "রিপোর্ট অবস্থার সারসংক্ষেপ",
      statusBarAriaLabel: "অবস্থা বণ্টন বার",
      recentReports: "সাম্প্রতিক রিপোর্ট",
      viewAll: "সব দেখুন",
      emptyTitle: "এখনও কোনো রিপোর্ট জমা হয়নি",
      emptyDescription: "রাস্তার গর্ত, বাতি নষ্ট, জলাবদ্ধতা বা বর্জ্যের সমস্যা জমা দিয়ে অগ্রগতি ট্র্যাক করুন।",
      submitFirst: "প্রথম রিপোর্ট জমা দিন",
      nearbyTitle: "কাছাকাছি যাচাইকৃত সমস্যা",
      nearbyPrivacyHint:
        "১০ কিমির মধ্যে অনুমোদিত পাবলিক সমস্যা দেখতে ঐচ্ছিকভাবে আপনার অবস্থান শেয়ার করুন। স্থানাঙ্ক সংরক্ষণ করা হয় না।",
      nearbyButton: "কাছাকাছি পাবলিক সমস্যা দেখুন",
      nearbyGeoUnavailable: "এই ডিভাইসে ব্রাউজার লোকেশন পাওয়া যাচ্ছে না।",
      nearbyFetchFailed: "কাছাকাছি পাবলিক সমস্যা আনা যায়নি।",
      nearbyPermissionDenied: "লোকেশন অনুমতি বাতিল হয়েছে। অনুমতি দিন অথবা পাবলিক ম্যাপ দেখুন।",
      retryLocation: "আবার চেষ্টা করুন",
      nearbyEmpty: "আপনার অবস্থানের ১০ কিমির মধ্যে কোনো যাচাইকৃত সমস্যা পাওয়া যায়নি।",
      kmAway: "কিমি দূরে",
      openFullMap: "সম্পূর্ণ পাবলিক ম্যাপ খুলুন",
    },
    contributions: {
      title: "নাগরিক পয়েন্ট",
      subtitle: "বাস্তব রিপোর্ট ও কমিউনিটি কনফার্মেশনের স্বীকৃতি — পেজ ভিজিটের জন্য নয়।",
      points: "পয়েন্ট",
      pointsNote: "আপনার যাচাইকৃত প্ল্যাটফর্ম কার্যক্রম থেকে হিসাব করা।",
      level: "লেভেল",
      nextLevel: "পরবর্তী",
      maxLevel: "সর্বোচ্চ লেভেলে পৌঁছেছেন",
      progress: "অগ্রগতি",
      breakdownTitle: "পয়েন্ট কীভাবে যোগ হচ্ছে",
      badgesTitle: "ব্যাজ",
      earned: "অর্জিত",
      locked: "লক করা",
      pointsSuffix: "পয়েন্ট",
      toastTitle: "নাগরিক পয়েন্ট আপডেট হয়েছে",
      toastBody: "রেকর্ডটি নির্ভুল রাখার জন্য ধন্যবাদ।",
      dashboardCta: "আপনার অবদান দেখুন",
      signInNote: "নাগরিক পয়েন্ট ও ব্যাজ দেখতে সাইন ইন করুন।",
    },
    reportDetail: {
      publicBadge: "পাবলিক যাচাইকৃত তথ্য",
      publicNotice:
        "পাবলিক সারসংক্ষেপ দৃশ্য। গোপনীয়তার স্বার্থে নাগরিকের পরিচয়, প্রাইভেট ছবি ও অভ্যন্তরীণ নোট দেখানো হয় না।",
      backToPublicMap: "পাবলিক ম্যাপে ফিরুন",
      backToMyReports: "আমার রিপোর্টে ফিরুন",
      signInForPrivate: "প্রাইভেট ছবি ও পূর্ণ টাইমলাইন দেখতে সাইন ইন করুন",
      notFound: "রিপোর্ট পাওয়া যায়নি বা এখনও পাবলিক প্রদর্শনের জন্য অনুমোদিত হয়নি।",
      statusTimeline: "অবস্থার টাইমলাইন",
      pinnedLocation: "পিন করা অবস্থান",
      submittedDetails: "জমাকৃত বিবরণ",
      communityConfirmations: "নাগরিক নিশ্চিতকরণ",
    },
    myReports: {
      title: "আমার রিপোর্টসমূহ",
      searchLabel: "আমার রিপোর্ট খুঁজুন",
      filterCategory: "ক্যাটাগরি অনুযায়ী আমার রিপোর্ট ফিল্টার",
      filterStatus: "অবস্থা অনুযায়ী আমার রিপোর্ট ফিল্টার",
      allStatuses: "সব অবস্থা",
      subtitle: "আপনার সব রিপোর্ট খুঁজুন, ফিল্টার করুন এবং টাইমলাইন দেখুন।",
      searchPlaceholder: "বিবরণ বা এলাকা দিয়ে খুঁজুন...",
    },
    footer:
      "MetroLens · ঢাকা নাগরিক সমস্যা প্রতিবেদন · Map tiles © OpenStreetMap contributors · Boundaries © OCHA COD-AB (CC BY) · Photos may be processed by Google Gemini API",
  },
};
