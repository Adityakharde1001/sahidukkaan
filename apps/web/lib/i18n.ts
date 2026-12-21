"use client";

import { useEffect, useState } from "react";

export type SupportedLocale = "en" | "hi" | "mr";

export const LOCALE_STORAGE_KEY = "sahidukkaan_locale";
export const LOCALE_CHANGE_EVENT = "sahidukkaan:locale-change";

const CATEGORY_TRANSLATIONS: Record<
  SupportedLocale,
  Record<string, { title: string; description: string }>
> = {
  en: {
    "clothing-fashion": {
      title: "Clothing & Fashion",
      description: "Ethnic wear, sarees, men's formal shirts, kids wear & tailoring shops.",
    },
    "footwear-shoes": {
      title: "Footwear & Shoes",
      description: "Running shoes, leather formals, chappals & daily footwear stores.",
    },
    "salons-beauty": {
      title: "Salons & Beauty",
      description: "Barber shops, hair salons, grooming & bridal beauty parlours.",
    },
    "food-dining": {
      title: "Food & Dining",
      description: "Restaurants, cafés, biryani spots, bakeries & pure veg family dining.",
    },
    "grocery-daily-needs": {
      title: "Grocery & Daily Needs",
      description: "Local kirana stores, supermarkets, dairy & fresh fruits & vegetables.",
    },
    "electronics-mobiles": {
      title: "Electronics & Mobiles",
      description: "Smartphone stores, mobile repair, laptop service & home electronics.",
    },
    "healthcare-wellness": {
      title: "Healthcare & Wellness",
      description: "Hospitals, clinics, pharmacies, diagnostics labs & specialist doctors.",
    },
    "fuel-gas-stations": {
      title: "Fuel & Gas Stations",
      description: "Petrol pumps, diesel stations, CNG pumps & roadside fuel access.",
    },
    "automotive-bike-services": {
      title: "Automotive & Bike Services",
      description: "Two-wheeler workshops, car service stations, tyre & battery repair.",
    },
    "home-living": {
      title: "Home & Living",
      description: "Furniture showrooms, modular kitchen stores, curtains & home decor.",
    },
    "more-categories": {
      title: "More Categories",
      description: "Browse jewellery, opticals, hardware, fitness & essential services.",
    },
    "jewellery-accessories": {
      title: "Jewellery & Accessories",
      description: "Goldsmiths, silver ornaments, bridal jewellery & fashion accessories.",
    },
    "pharmacy-medical": {
      title: "Pharmacy & Medical",
      description: "24-hour chemists, medical stores, surgical & wellness supplies.",
    },
    "opticals-eye-care": {
      title: "Opticals & Eye Care",
      description: "Spectacles, sunglasses, contact lenses & eye testing clinics.",
    },
    "appliances-electronics": {
      title: "Appliances & Electronics",
      description: "Refrigerators, washing machines, TVs, air coolers & repairs.",
    },
    "bakery-cakes": {
      title: "Bakery & Cakes",
      description: "Fresh birthday cakes, pastries, biscuits & local bread bakeries.",
    },
    "hardware-construction": {
      title: "Hardware & Construction",
      description: "Paints, cement, plumbing pipes, tools & sanitaryware suppliers.",
    },
    "fitness-sports": {
      title: "Fitness & Sports",
      description: "Gyms, fitness centres, yoga studios & sports equipment shops.",
    },
    "events-services": {
      title: "Events & Services",
      description: "Caterers, photographers, decorators, event planners & essential home trades.",
    },
  },
  hi: {
    "clothing-fashion": {
      title: "कपड़े और फ़ैशन",
      description: "साड़ी, एथनिक वियर, मेन्स शर्ट्स, बच्चों के कपड़े और टेलरिंग दुकानें।",
    },
    "footwear-shoes": {
      title: "जूते और चप्पल",
      description: "स्पोर्ट्स शूज, फॉर्मल जूते, चप्पल और रोज़मर्रा के फुटवियर स्टोर।",
    },
    "salons-beauty": {
      title: "सैलून और ब्यूटी",
      description: "हेयर सैलून, बार्बर शॉप, ग्रूमिंग और ब्राइडल ब्यूटी पार्लर।",
    },
    "food-dining": {
      title: "भोजन और रेस्टोरेंट",
      description: "रेस्टोरेंट, कैफे, बिरयानी, बेकरी और पारिवारिक भोजनालय।",
    },
    "grocery-daily-needs": {
      title: "किराना और रोज़मर्रा का सामान",
      description: "स्थानीय किराना स्टोर, सुपरमार्केट, डेयरी, ताज़े फल और सब्ज़ियाँ।",
    },
    "electronics-mobiles": {
      title: "इलेक्ट्रॉनिक्स और मोबाइल",
      description: "मोबाइल दुकानें, मोबाइल रिपेयर, लैपटॉप सर्विस और इलेक्ट्रॉनिक उत्पाद।",
    },
    "healthcare-wellness": {
      title: "स्वास्थ्य और चिकित्सा",
      description: "अस्पताल, क्लिनिक, मेडिकल स्टोर, डायग्नोस्टिक लैब और डॉक्टर।",
    },
    "fuel-gas-stations": {
      title: "पेट्रोल पंप और गैस स्टेशन",
      description: "पेट्रोल पंप, डीज़ल स्टेशन, सीएनजी और ईवी चार्जिंग पॉइंट।",
    },
    "automotive-bike-services": {
      title: "वाहन और बाइक सर्विस",
      description: "टू-व्हीलर गैरेज, कार सर्विस सेंटर, टायर और बैटरी रिपेयर।",
    },
    "home-living": {
      title: "घर और फर्नीचर",
      description: "फर्नीचर शोरूम, मॉड्यूलर किचन, पर्दे और घरेलू सजावट।",
    },
    "more-categories": {
      title: "अन्य श्रेणियाँ",
      description: "ज्वेलरी, ऑप्टिकल्स, हार्डवेयर, फिटनेस और अन्य सेवाएँ देखें।",
    },
    "jewellery-accessories": {
      title: "ज्वेलरी और एक्सेसरीज़",
      description: "सोना-चांदी के आभूषण, ब्राइडल ज्वेलरी और फैशन एक्सेसरीज़।",
    },
    "pharmacy-medical": {
      title: "फार्मेसी और मेडिकल",
      description: "दवाइयों की दुकानें, मेडिकल स्टोर और हेल्थ सप्लाई।",
    },
    "opticals-eye-care": {
      title: "ऑप्टिकल्स और नेत्र देखभाल",
      description: "चश्मे, सनग्लासेस, लेंस और आंखों की जांच के क्लिनिक।",
    },
    "appliances-electronics": {
      title: "घरेलू उपकरण",
      description: "फ्रिज, वॉशिंग मशीन, टीवी, कूलर और उपकरण रिपेयर।",
    },
    "bakery-cakes": {
      title: "बेकरी और केक",
      description: "ताज़ा केक, पेस्ट्री, बिस्कुट और स्थानीय बेकरी उत्पाद।",
    },
    "hardware-construction": {
      title: "हार्डवेयर और निर्माण",
      description: "पेंट, सीमेंट, प्लंबिंग पाइप, टूल्स और सैनिटरीवेयर दुकानें।",
    },
    "fitness-sports": {
      title: "फ़िटनेस और खेल",
      description: "जिम, योग केंद्र और खेल सामग्री की दुकानें।",
    },
    "events-services": {
      title: "इवेंट्स और सेवाएँ",
      description: "कैटरिंग, फोटोग्राफी, डेकोरेशन और आवश्यक स्थानीय सेवाएँ।",
    },
  },
  mr: {
    "clothing-fashion": {
      title: "कपडे आणि फॅशन",
      description: "साड्या, पारंपरिक वस्त्रे, पुरुषांचे शर्ट्स, लहान मुलांचे कपडे व टेलरिंग.",
    },
    "footwear-shoes": {
      title: "फुटवेअर आणि शूज",
      description: "स्पोर्ट्स शूज, फॉर्मल बूट, चपला आणि दैनंदिन पादत्राणे दुकाने.",
    },
    "salons-beauty": {
      title: "सलून आणि ब्युटी",
      description: "हेअर सलून, मेन्स पार्लर, ग्रूमिंग आणि ब्रायडल ब्युटी पार्लर.",
    },
    "food-dining": {
      title: "जेवण आणि रेस्टॉरंट्स",
      description: "रेस्टॉरंट्स, कॅफे, बेकरी, स्नॅक्स आणि कौटुंबिक भोजनालये.",
    },
    "grocery-daily-needs": {
      title: "किराणा आणि दैनंदिन गरजा",
      description: "स्थानिक किराणा दुकाने, सुपरमार्केट, डेअरी व ताजी भाजीपाला.",
    },
    "electronics-mobiles": {
      title: "इलेक्ट्रॉनिक्स आणि मोबाईल्स",
      description: "मोबाईल दुकाने, मोबाईल दुरुस्ती, लॅपटॉप सेवा आणि इलेक्ट्रॉनिक्स.",
    },
    "healthcare-wellness": {
      title: "आरोग्य आणि वैद्यकीय सेवा",
      description: "रुग्णालये, क्लिनिक्स, मेडिकल स्टोअर्स, लॅब आणि तज्ज्ञ डॉक्टर.",
    },
    "fuel-gas-stations": {
      title: "पेट्रोल पंप आणि गॅस स्टेशन",
      description: "पेट्रोल व डिझेल पंप, सीएनजी स्टेशन आणि ईव्ही चार्जिंग पॉईंट्स.",
    },
    "automotive-bike-services": {
      title: "वाहन आणि दुचाकी सेवा",
      description: "दुचाकी गॅरेज, कार सर्व्हिस सेंटर, टायर आणि बॅटरी दुरुस्ती.",
    },
    "home-living": {
      title: "घर आणि फर्निचर",
      description: "फर्निचर शोरूम, पडदे, मॉड्युलर किचन आणि गृहसजावट.",
    },
    "more-categories": {
      title: "इतर श्रेणी",
      description: "ज्वेलरी, ऑप्टिकल्स, हार्डवेअर, फिटनेस आणि इतर सेवा पहा.",
    },
    "jewellery-accessories": {
      title: "दागिने आणि ज्वेलरी",
      description: "सोन्या-चांदीचे दागिने, ब्रायडल ज्वेलरी आणि फॅशन अॅक्सेसरीज.",
    },
    "pharmacy-medical": {
      title: "फार्मसी आणि मेडिकल",
      description: "औषधांची दुकाने, मेडिकल स्टोअर्स आणि सर्जिकल साहित्य.",
    },
    "opticals-eye-care": {
      title: "ऑप्टिकल्स आणि नेत्रसेवा",
      description: "चष्मे, गॉगल्स, लेन्स आणि डोळे तपासणी केंद्रे.",
    },
    "appliances-electronics": {
      title: "घरगुती उपकरणे",
      description: "फ्रिज, वॉशिंग मशीन, टीव्ही, कूलर व दुरुस्ती सेवा.",
    },
    "bakery-cakes": {
      title: "बेकरी आणि केक्स",
      description: "ताजे केक, पेस्ट्री, बिस्किटे आणि स्थानिक बेकरी उत्पादने.",
    },
    "hardware-construction": {
      title: "हार्डवेअर आणि बांधकाम",
      description: "रंग, सिमेंट, प्लंबिंग पाईप्स, टूल्स आणि सॅनिटरी साहित्य.",
    },
    "fitness-sports": {
      title: "फिटनेस आणि क्रीडा",
      description: "जिम, योग केंद्रे आणि क्रीडा साहित्याची दुकाने.",
    },
    "events-services": {
      title: "इव्हेंट्स आणि सेवा",
      description: "केटरिंग, फोटोग्राफी, डेकोरेशन आणि इतर घरगुती सेवा.",
    },
  },
};

const DICTIONARY = {
  en: {
    explore: "Explore",
    food: "Food & Dining",
    offers: "Deals & Offers",
    wholesale: "Wholesale",
    merchant: "Merchant Hub",
    heroLine1: "Find, Shop, Eat, Book & More",
    heroSubtitle:
      "Discover verified local shops, restaurants, salons, clinics, electronics and essential services near you.",
    searchPlaceholder: "Search saree shops, footwear, salons, biryani, petrol pump, pharmacy...",
    searchBtn: "Search",
    selectCity: "Select City",
    allCities: "All Cities",
    inPrefix: "in",
    nav: {
      home: "Home",
      explore: "Explore",
      categories: "Categories",
      food: "Food & Dining",
      offers: "Deals & Offers",
      wholesale: "Wholesale B2B",
      merchant: "Merchant Hub",
      delivery: "Delivery Partner",
      admin: "Admin Panel",
      account: "Account",
      orders: "Orders & Bookings",
      saved: "Saved Places",
      settings: "Settings",
      help: "Help & Support",
      listBusiness: "List Business",
      login: "Log in",
      signup: "Sign up",
      logout: "Log out",
      notifications: "Notifications",
      markAllRead: "Mark all read",
      noNotifications: "No notifications yet.",
      langLabel: "Language",
      menuBtn: "Menu",
      closeMenu: "Close menu",
    },
    drawer: {
      discover: "Discover & Shop",
      partners: "Partners & Supply",
      accountSupport: "Account & Support",
      legal: "Legal & Trust",
      merchantWorkspace: "Merchant Hub",
      wholesalePortal: "Wholesale B2B Portal",
      deliveryPortal: "Delivery Partner Portal",
    },
    footer: {
      tagline: "Shrirampur-first local marketplace for verified shops, services, and suppliers.",
      rightsNotice: "SahiDukkaan · Phase 1 Shrirampur Launch",
      about: "About SahiDukkaan",
      contact: "Contact & Support",
      privacy: "Privacy Policy",
      terms: "Terms of Service",
      refund: "Refund & Cancellation",
      grievance: "Grievance Redressal",
    },
    home: {
      popularCategories: "Browse Local Categories",
      browseMore: "More Local Essentials",
      recentHeading: "Recently Viewed",
      offersHeading: "Active Local Deals",
      nearbyHeading: "Verified Businesses",
      viewAll: "View all",
      noBusinessesTitle: "No verified businesses listed in this town yet",
      noBusinessesDesc:
        "SahiDukkaan never adds fake listings. Own or know a genuine local business here? Submit it for verification.",
      listFirstBtn: "List a Local Business",
      changeCityBtn: "Change Location",
      exploreAllBtn: "Explore All Towns",
      benefits: {
        verifiedBusinesses: "Verified Businesses",
        localOffers: "Local Offers & Deals",
        nearbyResults: "Location-Accurate Results",
        trustedReviews: "Genuine Reviews",
        homeDelivery: "Order & Pickup When Enabled",
        safeReliable: "Transparent Marketplace",
      },
    },
    auth: {
      welcomeBack: "Welcome back",
      loginTitle: "Log in to SahiDukkaan.",
      loginDesc: "Continue discovering verified local businesses, services, and suppliers around you.",
      joinEyebrow: "Join SahiDukkaan",
      signupTitle: "Create your account.",
      signupDesc: "One account for local discovery, enquiries, orders, or managing a business.",
      fullNameLabel: "Full name",
      emailLabel: "Email address",
      phoneOptionalLabel: "Mobile number (optional)",
      passwordLabel: "Password",
      newPasswordLabel: "New password",
      confirmPasswordLabel: "Confirm password",
      showPass: "Show password",
      hidePass: "Hide password",
      loginBtn: "Log in",
      loggingIn: "Logging in…",
      signupBtn: "Create account",
      signingUp: "Creating account…",
      noAccount: "New to SahiDukkaan?",
      hasAccount: "Already have an account?",
      forgotPassword: "Forgot password?",
      backToLogin: "← Back to Login",
      forgotTitle: "Recover Account Password",
      forgotDesc: "Enter your registered email address to request account password recovery.",
      sendResetBtn: "Request Password Reset",
      resetTitle: "Set New Password",
      resetDesc: "Enter your recovery token and choose a strong new password (at least 8 characters).",
      tokenLabel: "Recovery token",
      resetSubmitBtn: "Reset Password",
      unconfiguredRecovery:
        "Self-service reset email is not active on this server until an SMTP email provider is configured. Please file an Account Support Ticket on Contact & Support.",
      invalidCreds: "Invalid email or password.",
      passwordMinError: "Password must be at least 8 characters.",
      passwordMismatchError: "Passwords do not match.",
    },
    registration: {
      authRequiredTitle: "Sign in to Register Your Business",
      authRequiredDesc:
        "Every SahiDukkaan listing is securely linked to an authenticated account so ownership transfers, verification documents, and moderation alerts reach the true owner.",
      whyAuthTitle: "Why we require sign-in before filling out this form:",
      whyAuthBullets: [
        "Protects your business listing from unauthorized edits or fake claims.",
        "Tracks mandatory and conditional compliance documents under your owner audit history.",
        "Allows our verification team to notify you in real time once reviewed.",
      ],
      docChecklistTitle: "Document Requirements by Business Type",
      mandatoryDocs: "Mandatory for verification: Owner ID / Address proof or Municipal Shop Act (Gumasta) licence.",
      conditionalDocs: "Conditional: FSSAI licence is required before approval for restaurants, cafés, bakeries, and food outlets.",
      optionalDocs: "Optional / B2B: GSTIN strengthens trust for wholesalers and GST-registered shops.",
      verificationDisclaimer:
        "Submitting GSTIN, FSSAI, or address data saves your business in Submitted / Pending state. A Verified badge is granted ONLY after human admin review.",
      pageTitle: "List Your Local Business",
      pageSubtitle: "Create one canonical SahiDukkaan business record for discovery, ordering, or B2B wholesale.",
      step1: "1. Business Type",
      step2: "2. Essential Business & Address Details",
      optionalToggleShow: "Add Optional Details (Description, GPS, GST / FSSAI) ▾",
      optionalToggleHide: "Hide Optional Details ▴",
      submitBtn: "Submit Business for Verification",
      submittingBtn: "Submitting Business…",
    },
    portals: {
      signInCta: "Log in to Open Workspace",
      createAccountCta: "Create Free Account",
      benefitsHeading: "What You Get",
      eligibilityHeading: "Eligibility & Requirements",
      workflowHeading: "How It Works",
      feesHeading: "Transparent Fees & Rollout Phase",
      merchantTitle: "Merchant Hub — Manage Your Storefront",
      merchantTagline: "Phase 1 Active in Shrirampur · ₹0 Onboarding & Standard Verified Listing",
      wholesaleTitle: "Wholesale B2B Trade Directory",
      wholesaleTagline: "Phase 4 Structured Rollout · Verified Supplier Profiles, MOQ & Quotation (RFQ) Workflow",
      deliveryTitle: "Delivery Partner Operations",
      deliveryTagline: "Phase 5 Structured Rollout · City Verification Required Before Accepting Dispatch Tasks",
    },
    legal: {
      aboutTitle: "About SahiDukkaan",
      contactTitle: "Contact & Customer Support",
      privacyTitle: "Privacy Policy",
      termsTitle: "Terms of Service",
      refundTitle: "Refund & Cancellation Policy",
      grievanceTitle: "Grievance Redressal",
      helpTitle: "Help & Support",
      pilotNotice:
        "Transparency Disclosure: SahiDukkaan is operating as a Shrirampur Phase 1 hyperlocal pilot. Registered corporate entity CIN, statutory address, and dedicated grievance officer particulars are marked pending formal legal counsel review and will be updated prior to commercial rollout.",
      submitTicketTitle: "Submit a Support Ticket or Correction Request",
      submitTicketDesc: "Requests are stored securely in PostgreSQL and routed directly to SahiDukkaan Operations.",
      categoryLabel: "Request Category",
      subjectLabel: "Subject",
      messageLabel: "Details",
      nameLabel: "Your Name",
      emailLabel: "Contact Email",
      phoneLabel: "Contact Phone (optional)",
      submitTicketBtn: "Submit Support Ticket",
      submittingTicket: "Submitting Ticket…",
      myTicketsHeading: "Your Submitted Support Tickets",
    },
    settings: {
      title: "Settings",
      subtitle: "Manage language preference, default browsing location, and account password.",
      languageTitle: "Display Language",
      languageDesc: "Choose English, Hindi (हिन्दी), or Marathi (मराठी) across the interface.",
      locationTitle: "Default Browsing City",
      clearSavedTitle: "Clear Local Cache",
      securityTitle: "Account Password",
    },
    common: {
      loading: "Loading…",
      retry: "Retry",
      save: "Save",
      cancel: "Cancel",
      submit: "Submit",
      viewProfile: "View Profile",
      reportIssue: "Report Incorrect Info",
      sponsored: "Sponsored",
      verified: "Verified",
      submitted: "Submitted",
      pending: "Pending Review",
      rejected: "Rejected",
      suspended: "Suspended",
      priceOnEnquiry: "Walk-in / Enquire for price",
      addToCart: "Add to Cart",
      added: "Added",
      bookNow: "Request Booking",
      noResults: "No matching records found.",
    },
  },
  hi: {
    explore: "खोजें",
    food: "भोजन और रेस्टोरेंट",
    offers: "ऑफ़र और छूट",
    wholesale: "होलसेल B2B",
    merchant: "मर्चेंट हब",
    heroLine1: "खोजें, खरीदें, खाएं, बुक करें और भी बहुत कुछ",
    heroSubtitle: "अपने शहर में सत्यापित स्थानीय दुकानें, रेस्टोरेंट, सैलून, क्लिनिक और ज़रूरी सेवाएँ खोजें।",
    searchPlaceholder: "साड़ी, जूते, सैलून, बिरयानी, पेट्रोल पंप, मेडिकल खोजें...",
    searchBtn: "खोजें",
    selectCity: "शहर चुनें",
    allCities: "सभी शहर",
    inPrefix: "में",
    nav: {
      home: "होम",
      explore: "खोजें",
      categories: "श्रेणियाँ",
      food: "भोजन और रेस्टोरेंट",
      offers: "ऑफ़र और डील्स",
      wholesale: "होलसेल B2B",
      merchant: "मर्चेंट हब",
      delivery: "डिलीवरी पार्टनर",
      admin: "एडमिन पैनल",
      account: "मेरा खाता",
      orders: "ऑर्डर और बुकिंग",
      saved: "सेव की गई जगहें",
      settings: "सेटिंग्स",
      help: "सहायता और सपोर्ट",
      listBusiness: "व्यवसाय जोड़ें",
      login: "लॉग इन",
      signup: "साइन अप",
      logout: "लॉग आउट",
      notifications: "सूचनाएँ",
      markAllRead: "सभी पढ़ा हुआ चिह्नित करें",
      noNotifications: "अभी कोई सूचना नहीं है।",
      langLabel: "भाषा",
      menuBtn: "मेनू",
      closeMenu: "मेनू बंद करें",
    },
    drawer: {
      discover: "खोजें और खरीदारी करें",
      partners: "पार्टनर और सप्लाई",
      accountSupport: "खाता और सहायता",
      legal: "कानूनी और विश्वास",
      merchantWorkspace: "मर्चेंट हब",
      wholesalePortal: "होलसेल B2B पोर्टल",
      deliveryPortal: "डिलीवरी पार्टनर पोर्टल",
    },
    footer: {
      tagline: "सत्यापित स्थानीय दुकानों, सेवाओं और आपूर्तिकर्ताओं के लिए श्रीरामपुर-प्रथम बाज़ार।",
      rightsNotice: "SahiDukkaan · चरण 1 श्रीरामपुर लॉन्च",
      about: "हमारे बारे में",
      contact: "संपर्क और सहायता",
      privacy: "गोपनीयता नीति",
      terms: "सेवा की शर्तें",
      refund: "रिफंड और रद्दीकरण नीति",
      grievance: "शिकायत निवारण",
    },
    home: {
      popularCategories: "स्थानीय श्रेणियाँ देखें",
      browseMore: "अन्य आवश्यक सेवाएँ",
      recentHeading: "हाल ही में देखे गए",
      offersHeading: "सक्रिय स्थानीय ऑफ़र",
      nearbyHeading: "सत्यापित व्यवसाय",
      viewAll: "सभी देखें",
      noBusinessesTitle: "इस शहर में अभी कोई सत्यापित व्यवसाय सूचीबद्ध नहीं है",
      noBusinessesDesc:
        "SahiDukkaan कभी भी नकली लिस्टिंग नहीं जोड़ता। क्या आपका यहाँ कोई वास्तविक व्यवसाय है? सत्यापन के लिए सबमिट करें।",
      listFirstBtn: "अपना व्यवसाय जोड़ें",
      changeCityBtn: "स्थान बदलें",
      exploreAllBtn: "सभी शहर देखें",
      benefits: {
        verifiedBusinesses: "सत्यापित व्यवसाय",
        localOffers: "स्थानीय ऑफ़र और छूट",
        nearbyResults: "सटीक स्थान परिणाम",
        trustedReviews: "वास्तविक समीक्षाएँ",
        homeDelivery: "ऑर्डर और पिकअप (जब सक्रिय हो)",
        safeReliable: "पारदर्शी बाज़ार",
      },
    },
    auth: {
      welcomeBack: "वापसी पर स्वागत है",
      loginTitle: "SahiDukkaan में लॉग इन करें।",
      loginDesc: "अपने आसपास की सत्यापित दुकानें, सेवाएँ और आपूर्तिकर्ता खोजना जारी रखें।",
      joinEyebrow: "SahiDukkaan से जुड़ें",
      signupTitle: "अपना खाता बनाएँ।",
      signupDesc: "खोज, पूछताछ, ऑर्डर या व्यवसाय प्रबंधन के लिए एक ही खाता।",
      fullNameLabel: "पूरा नाम",
      emailLabel: "ईमेल पता",
      phoneOptionalLabel: "मोबाइल नंबर (वैकल्पिक)",
      passwordLabel: "पासवर्ड",
      newPasswordLabel: "नया पासवर्ड",
      confirmPasswordLabel: "पासवर्ड की पुष्टि करें",
      showPass: "पासवर्ड दिखाएँ",
      hidePass: "पासवर्ड छिपाएँ",
      loginBtn: "लॉग इन करें",
      loggingIn: "लॉग इन हो रहा है…",
      signupBtn: "खाता बनाएँ",
      signingUp: "खाता बन रहा है…",
      noAccount: "SahiDukkaan पर नए हैं?",
      hasAccount: "क्या आपके पास पहले से खाता है?",
      forgotPassword: "पासवर्ड भूल गए?",
      backToLogin: "← लॉग इन पर वापस जाएँ",
      forgotTitle: "खाता पासवर्ड रिकवर करें",
      forgotDesc: "पासवर्ड रीसेट के लिए अपना पंजीकृत ईमेल पता दर्ज करें।",
      sendResetBtn: "पासवर्ड रीसेट अनुरोध भेजें",
      resetTitle: "नया पासवर्ड सेट करें",
      resetDesc: "अपना रीसेट टोकन और नया सुरक्षित पासवर्ड (कम से कम 8 अक्षर) दर्ज करें।",
      tokenLabel: "रिकवरी टोकन",
      resetSubmitBtn: "पासवर्ड रीसेट करें",
      unconfiguredRecovery:
        "इस सर्वर पर SMTP ईमेल प्रदाता कॉन्फ़िगर न होने के कारण स्व-सेवा रीसेट ईमेल अभी सक्रिय नहीं है। कृपया संपर्क और सहायता पर सपोर्ट टिकट दर्ज करें।",
      invalidCreds: "गलत ईमेल या पासवर्ड।",
      passwordMinError: "पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।",
      passwordMismatchError: "दोनों पासवर्ड मेल नहीं खाते।",
    },
    registration: {
      authRequiredTitle: "अपना व्यवसाय पंजीकृत करने के लिए लॉग इन करें",
      authRequiredDesc:
        "प्रत्येक SahiDukkaan व्यवसाय एक प्रमाणित खाते से जुड़ा होता है ताकि स्वामित्व, सत्यापन दस्तावेज़ और एडमिन सूचनाएँ सही मालिक तक पहुँचें।",
      whyAuthTitle: "फॉर्म भरने से पहले लॉग इन क्यों ज़रूरी है:",
      whyAuthBullets: [
        "आपकी दुकान को अनधिकृत बदलावों या गलत दावों से सुरक्षित रखता है।",
        "अनिवार्य और सशर्त दस्तावेज़ों को आपके खाते में सुरक्षित रखता है।",
        "सत्यापन पूरा होते ही आपको रीयल-टाइम सूचना देता है।",
      ],
      docChecklistTitle: "व्यवसाय प्रकार के अनुसार दस्तावेज़ आवश्यकताएँ",
      mandatoryDocs: "अनिवार्य: मालिक का पहचान/पता प्रमाण या शॉप एक्ट (गुमास्ता) लाइसेंस।",
      conditionalDocs: "सशर्त: रेस्टोरेंट, कैफे और फूड आउटलेट के लिए FSSAI लाइसेंस अनिवार्य है।",
      optionalDocs: "वैकल्पिक / B2B: थोक विक्रेताओं और पंजीकृत व्यापारियों के लिए GSTIN उपयोगी है।",
      verificationDisclaimer:
        "GSTIN या FSSAI दर्ज करने से सूची सबमिट/समीक्षा स्थिति में जाती है। 'सत्यापित' बैज केवल एडमिन जांच के बाद ही मिलता है।",
      pageTitle: "अपना स्थानीय व्यवसाय जोड़ें",
      pageSubtitle: "खोज, ऑर्डरिंग या B2B थोक व्यापार के लिए एक प्रामाणिक व्यवसाय प्रोफ़ाइल बनाएँ।",
      step1: "1. व्यवसाय का प्रकार",
      step2: "2. मुख्य व्यवसाय और पता विवरण",
      optionalToggleShow: "वैकल्पिक विवरण जोड़ें (विवरण, GPS, GST / FSSAI) ▾",
      optionalToggleHide: "वैकल्पिक विवरण छिपाएँ ▴",
      submitBtn: "सत्यापन के लिए सबमिट करें",
      submittingBtn: "सबमिट हो रहा है…",
    },
    portals: {
      signInCta: "वर्कस्पेस खोलने के लिए लॉग इन करें",
      createAccountCta: "निःशुल्क खाता बनाएँ",
      benefitsHeading: "आपको क्या मिलता है",
      eligibilityHeading: "पात्रता और आवश्यकताएँ",
      workflowHeading: "यह कैसे काम करता है",
      feesHeading: "पारदर्शी शुल्क और चरण स्थिति",
      merchantTitle: "मर्चेंट हब — अपनी दुकान प्रबंधित करें",
      merchantTagline: "श्रीरामपुर में चरण 1 सक्रिय · ₹0 ऑनबोर्डिंग शुल्क",
      wholesaleTitle: "होलसेल B2B व्यापार निर्देशिका",
      wholesaleTagline: "चरण 4 संरचित रोलआउट · सत्यापित सप्लायर, MOQ और कोटेशन (RFQ)",
      deliveryTitle: "डिलीवरी पार्टनर संचालन",
      deliveryTagline: "चरण 5 संरचित रोलआउट · कार्य स्वीकार करने से पहले शहर सत्यापन आवश्यक",
    },
    legal: {
      aboutTitle: "SahiDukkaan के बारे में",
      contactTitle: "संपर्क और ग्राहक सहायता",
      privacyTitle: "गोपनीयता नीति",
      termsTitle: "सेवा की शर्तें",
      refundTitle: "रिफंड और रद्दीकरण नीति",
      grievanceTitle: "शिकायत निवारण",
      helpTitle: "सहायता और सपोर्ट",
      pilotNotice:
        "पारदर्शिता सूचना: SahiDukkaan अभी श्रीरामपुर चरण 1 पायलट के रूप में संचालित है। पंजीकृत कंपनी CIN, वैधानिक पता और शिकायत अधिकारी का विवरण कानूनी समीक्षा के अधीन है और सार्वजनिक रोलआउट से पहले अपडेट किया जाएगा।",
      submitTicketTitle: "सहायता टिकट या सुधार अनुरोध भेजें",
      submitTicketDesc: "अनुरोध PostgreSQL में सुरक्षित दर्ज होते हैं और SahiDukkaan टीम द्वारा देखे जाते हैं।",
      categoryLabel: "अनुरोध श्रेणी",
      subjectLabel: "विषय",
      messageLabel: "विवरण",
      nameLabel: "आपका नाम",
      emailLabel: "संपर्क ईमेल",
      phoneLabel: "फ़ोन नंबर (वैकल्पिक)",
      submitTicketBtn: "सहायता टिकट सबमिट करें",
      submittingTicket: "सबमिट हो रहा है…",
      myTicketsHeading: "आपके सबमिट किए गए टिकट",
    },
    settings: {
      title: "सेटिंग्स",
      subtitle: "भाषा, डिफ़ॉल्ट शहर और खाते का पासवर्ड प्रबंधित करें।",
      languageTitle: "डिस्प्ले भाषा",
      languageDesc: "पूरे इंटरफ़ेस के लिए अंग्रेज़ी, हिन्दी या मराठी चुनें।",
      locationTitle: "डिफ़ॉल्ट ब्राउज़िंग शहर",
      clearSavedTitle: "स्थानीय कैश साफ़ करें",
      securityTitle: "खाता पासवर्ड",
    },
    common: {
      loading: "लोड हो रहा है…",
      retry: "पुनः प्रयास करें",
      save: "सहेजें",
      cancel: "रद्द करें",
      submit: "सबमिट करें",
      viewProfile: "प्रोफ़ाइल देखें",
      reportIssue: "गलत जानकारी की रिपोर्ट करें",
      sponsored: "प्रायोजित",
      verified: "सत्यापित",
      submitted: "सबमिट किया गया",
      pending: "समीक्षाधीन",
      rejected: "अस्वीकृत",
      suspended: "निलंबित",
      priceOnEnquiry: "सीधे संपर्क / पूछताछ मूल्य",
      addToCart: "कार्ट में जोड़ें",
      added: "जोड़ा गया",
      bookNow: "बुकिंग अनुरोध भेजें",
      noResults: "कोई मेल खाने वाला परिणाम नहीं मिला।",
    },
  },
  mr: {
    explore: "शोधा",
    food: "जेवण आणि रेस्टॉरंट्स",
    offers: "ऑफर्स आणि सूट",
    wholesale: "होलसेल B2B",
    merchant: "मर्चंट हब",
    heroLine1: "शोधा, खरेदी करा, जेवा, बुक करा आणि बरेच काही",
    heroSubtitle: "तुमच्या शहरातील प्रमाणित दुकाने, रेस्टॉरंट्स, सलून, क्लिनिक्स आणि आवश्यक सेवा शोधा.",
    searchPlaceholder: "साडी, फुटवेअर, सलून, बिर्याणी, पेट्रोल पंप, मेडिकल शोधा...",
    searchBtn: "शोधा",
    selectCity: "शहर निवडा",
    allCities: "सर्व शहरे",
    inPrefix: "मध्ये",
    nav: {
      home: "मुख्यपृष्ठ",
      explore: "शोधा",
      categories: "श्रेणी",
      food: "जेवण आणि रेस्टॉरंट्स",
      offers: "ऑफर्स आणि डील्स",
      wholesale: "होलसेल B2B",
      merchant: "मर्चंट हब",
      delivery: "डिलिव्हरी पार्टनर",
      admin: "अॅडमिन पॅनेल",
      account: "माझे खाते",
      orders: "ऑर्डर्स आणि बुकिंग्स",
      saved: "जतन केलेली ठिकाणे",
      settings: "सेटिंग्ज",
      help: "मदत आणि आधार",
      listBusiness: "व्यवसाय नोंदवा",
      login: "लॉग इन",
      signup: "साइन अप",
      logout: "लॉग आउट",
      notifications: "सूचना",
      markAllRead: "सर्व वाचले म्हणून नोंदवा",
      noNotifications: "सध्या कोणत्याही सूचना नाहीत.",
      langLabel: "भाषा",
      menuBtn: "मेनू",
      closeMenu: "मेनू बंद करा",
    },
    drawer: {
      discover: "शोधा आणि खरेदी करा",
      partners: "भागीदार आणि पुरवठा",
      accountSupport: "खाते आणि मदत",
      legal: "कायदेशीर आणि विश्वास",
      merchantWorkspace: "मर्चंट हब",
      wholesalePortal: "होलसेल B2B पोर्टल",
      deliveryPortal: "डिलिव्हरी पार्टनर पोर्टल",
    },
    footer: {
      tagline: "प्रमाणित स्थानिक दुकाने, सेवा आणि पुरवठादारांसाठी श्रीरामपूर-प्रथम बाजारपेठ.",
      rightsNotice: "SahiDukkaan · टप्पा 1 श्रीरामपूर प्रारंभ",
      about: "आमच्याविषयी",
      contact: "संपर्क आणि मदत",
      privacy: "गोपनीयता धोरण",
      terms: "सेवेच्या अटी",
      refund: "परतावा आणि रद्द धोरण",
      grievance: "तक्रार निवारण",
    },
    home: {
      popularCategories: "स्थानिक श्रेणी पहा",
      browseMore: "इतर आवश्यक सेवा",
      recentHeading: "नुकतेच पाहिलेले",
      offersHeading: "सक्रिय स्थानिक ऑफर्स",
      nearbyHeading: "प्रमाणित व्यवसाय",
      viewAll: "सर्व पहा",
      noBusinessesTitle: "या शहरात अद्याप कोणताही प्रमाणित व्यवसाय नोंदलेला नाही",
      noBusinessesDesc:
        "SahiDukkaan कधीही बनावट माहिती दाखवत नाही. तुमचा इथे खरा व्यवसाय आहे का? पडताळणीसाठी नोंदणी करा.",
      listFirstBtn: "तुमचा व्यवसाय नोंदवा",
      changeCityBtn: "शहर बदला",
      exploreAllBtn: "सर्व शहरे पहा",
      benefits: {
        verifiedBusinesses: "प्रमाणित व्यवसाय",
        localOffers: "स्थानिक ऑफर्स आणि सूट",
        nearbyResults: "अचूक स्थानिक माहिती",
        trustedReviews: "खऱ्या ग्राहक प्रतिक्रिया",
        homeDelivery: "ऑर्डर व पिकअप (उपलब्ध असल्यास)",
        safeReliable: "पारदर्शक व्यवहार",
      },
    },
    auth: {
      welcomeBack: "पुन्हा स्वागत आहे",
      loginTitle: "SahiDukkaan मध्ये लॉग इन करा.",
      loginDesc: "तुमच्या परिसरातील प्रमाणित दुकाने, सेवा आणि पुरवठादार शोधणे सुरू ठेवा.",
      joinEyebrow: "SahiDukkaan मध्ये सहभागी व्हा",
      signupTitle: "तुमचे खाते तयार करा.",
      signupDesc: "स्थानिक शोध, चौकशी, ऑर्डर किंवा व्यवसाय व्यवस्थापनासाठी एकच खाते.",
      fullNameLabel: "पूर्ण नाव",
      emailLabel: "ईमेल पत्ता",
      phoneOptionalLabel: "मोबाईल नंबर (ऐच्छिक)",
      passwordLabel: "पासवर्ड",
      newPasswordLabel: "नवीन पासवर्ड",
      confirmPasswordLabel: "पासवर्डची खात्री करा",
      showPass: "पासवर्ड दाखवा",
      hidePass: "पासवर्ड लपवा",
      loginBtn: "लॉग इन करा",
      loggingIn: "लॉग इन होत आहे…",
      signupBtn: "खाते तयार करा",
      signingUp: "खाते तयार होत आहे…",
      noAccount: "SahiDukkaan वर नवीन आहात?",
      hasAccount: "आधीच खाते आहे का?",
      forgotPassword: "पासवर्ड विसरलात?",
      backToLogin: "← लॉग इन वर परत जा",
      forgotTitle: "खाते पासवर्ड पुनर्संचयित करा",
      forgotDesc: "पासवर्ड पुनर्प्राप्तीसाठी तुमचा नोंदणीकृत ईमेल पत्ता प्रविष्ट करा.",
      sendResetBtn: "रीसेट विनंती पाठवा",
      resetTitle: "नवीन पासवर्ड सेट करा",
      resetDesc: "तुमचे रिकव्हरी टोकन आणि नवीन पासवर्ड (किमान 8 अक्षरे) प्रविष्ट करा.",
      tokenLabel: "रिकव्हरी टोकन",
      resetSubmitBtn: "पासवर्ड बदला",
      unconfiguredRecovery:
        "या सर्व्हरवर SMTP ईमेल सेवा कार्यान्वित नसल्यामुळे स्वयंचलित पासवर्ड रीसेट ईमेल पाठवणे बंद आहे. कृपया संपर्क आणि मदत पेजवर सपोर्ट तिकीट नोंदवा.",
      invalidCreds: "अवैध ईमेल किंवा पासवर्ड.",
      passwordMinError: "पासवर्ड किमान 8 अक्षरांचा असावा.",
      passwordMismatchError: "दोन्ही पासवर्ड जुळत नाहीत.",
    },
    registration: {
      authRequiredTitle: "तुमचा व्यवसाय नोंदवण्यासाठी लॉग इन करा",
      authRequiredDesc:
        "प्रत्येक व्यवसाय प्रमाणित खात्याशी जोडलेला असतो ज्यामुळे मालकी हक्क, कागदपत्रे आणि पडताळणी सूचना खऱ्या मालकाला मिळतात.",
      whyAuthTitle: "फॉर्म भरण्यापूर्वी लॉग इन का आवश्यक आहे:",
      whyAuthBullets: [
        "तुमच्या व्यवसायाची माहिती अनधिकृत बदलांपासून सुरक्षित ठेवते.",
        "आवश्यक आणि ऐच्छिक कागदपत्रांची नोंद तुमच्या मालकी खात्यात जतन करते.",
        "पडताळणी पूर्ण झाल्यावर तुम्हाला त्वरित सूचना मिळते.",
      ],
      docChecklistTitle: "व्यवसाय प्रकारानुसार कागदपत्रांची आवश्यकता",
      mandatoryDocs: "अनिवार्य: मालकाचे ओळख/पत्ता प्रमाणपत्र किंवा शॉप अॅक्ट (गुमास्ता) परवाना.",
      conditionalDocs: "अट आधारित: रेस्टॉरंट्स, कॅफे आणि खाद्य व्यावसायिकांसाठी FSSAI परवाना आवश्यक आहे.",
      optionalDocs: "ऐच्छिक / B2B: घाऊक विक्रेते आणि GST नोंदणीकृत दुकानांसाठी GSTIN उपयुक्त ठरते.",
      verificationDisclaimer:
        "GSTIN किंवा FSSAI क्रमांक भरल्याने नोंदणी 'सबमिट / प्रलंबित' स्थितीत जाते. 'प्रमाणित' बॅज फक्त अॅडमिन तपासणीनंतरच दिला जातो.",
      pageTitle: "तुमचा स्थानिक व्यवसाय नोंदवा",
      pageSubtitle: "स्थानिक शोध, ऑर्डर्स किंवा B2B घाऊक पुरवठ्यासाठी एकच प्रमाणित प्रोफाईल तयार करा.",
      step1: "1. व्यवसायाचा प्रकार",
      step2: "2. मुख्य व्यवसाय व पत्त्याचा तपशील",
      optionalToggleShow: "ऐच्छिक माहिती जोडा (वर्णन, GPS, GST / FSSAI) ▾",
      optionalToggleHide: "ऐच्छिक माहिती लपवा ▴",
      submitBtn: "पडताळणीसाठी व्यवसाय सबमिट करा",
      submittingBtn: "सबमिट होत आहे…",
    },
    portals: {
      signInCta: "वर्कस्पेस उघडण्यासाठी लॉग इन करा",
      createAccountCta: "मोफत खाते तयार करा",
      benefitsHeading: "तुम्हाला काय मिळते",
      eligibilityHeading: "पात्रता आणि आवश्यकता",
      workflowHeading: "कार्यपद्धती कशी चालते",
      feesHeading: "पारदर्शक शुल्क आणि टप्पा स्थिती",
      merchantTitle: "मर्चंट हब — तुमचे दुकान व्यवस्थापित करा",
      merchantTagline: "श्रीरामपूर टप्पा 1 सक्रिय · ₹0 ऑनबोर्डिंग शुल्क",
      wholesaleTitle: "होलसेल B2B व्यापार निर्देशिका",
      wholesaleTagline: "टप्पा 4 नियोजित कार्यप्रणाली · प्रमाणित पुरवठादार, MOQ आणि कोटेशन (RFQ)",
      deliveryTitle: "डिलिव्हरी पार्टनर कार्यप्रणाली",
      deliveryTagline: "टप्पा 5 नियोजित कार्यप्रणाली · काम स्वीकारण्यापूर्वी शहर पडताळणी आवश्यक",
    },
    legal: {
      aboutTitle: "SahiDukkaan विषयी",
      contactTitle: "संपर्क आणि ग्राहक सहाय्य",
      privacyTitle: "गोपनीयता धोरण",
      termsTitle: "सेवेच्या अटी",
      refundTitle: "परतावा आणि रद्द धोरण",
      grievanceTitle: "तक्रार निवारण",
      helpTitle: "मदत आणि आधार",
      pilotNotice:
        "पारदर्शकता सूचना: SahiDukkaan सध्या श्रीरामपूर टप्पा 1 पायलट म्हणून कार्यरत आहे. नोंदणीकृत कंपनी CIN, अधिकृत पत्ता आणि तक्रार निवारण अधिकाऱ्यांचा तपशील कायदेशीर पुनरावलोकनानंतर अद्यतनित केला जाईल.",
      submitTicketTitle: "मदत तिकीट किंवा दुरुस्ती विनंती पाठवा",
      submitTicketDesc: "विनंत्या PostgreSQL मध्ये सुरक्षित नोंदवल्या जातात व SahiDukkaan टीमकडे पाठवल्या जातात.",
      categoryLabel: "विनंती प्रकार",
      subjectLabel: "विषय",
      messageLabel: "तपशील",
      nameLabel: "तुमचे नाव",
      emailLabel: "संपर्क ईमेल",
      phoneLabel: "संपर्क क्रमांक (ऐच्छिक)",
      submitTicketBtn: "सपोर्ट तिकीट सबमिट करा",
      submittingTicket: "सबमिट होत आहे…",
      myTicketsHeading: "तुमची नोंदवलेली सपोर्ट तिकिटे",
    },
    settings: {
      title: "सेटिंग्ज",
      subtitle: "भाषा, डिफॉल्ट शहर आणि खात्याचा पासवर्ड व्यवस्थापित करा.",
      languageTitle: "भाषा निवडा",
      languageDesc: "संपूर्ण प्लॅटफॉर्मसाठी इंग्रजी, हिंदी किंवा मराठी भाषा निवडा.",
      locationTitle: "डिफॉल्ट शहर",
      clearSavedTitle: "स्थानिक कॅश साफ करा",
      securityTitle: "खाते पासवर्ड",
    },
    common: {
      loading: "लोड होत आहे…",
      retry: "पुन्हा प्रयत्न करा",
      save: "जतन करा",
      cancel: "रद्द करा",
      submit: "सबमिट करा",
      viewProfile: "प्रोफाईल पहा",
      reportIssue: "चुकीच्या माहितीची तक्रार करा",
      sponsored: "प्रायोजित",
      verified: "प्रमाणित",
      submitted: "सबमिट केले",
      pending: "तपासणी प्रलंबित",
      rejected: "नाकारले",
      suspended: "निलंबित",
      priceOnEnquiry: "थेट संपर्क / चौकशी दर",
      addToCart: "कार्टमध्ये जोडा",
      added: "जोडले",
      bookNow: "बुकिंग विनंती पाठवा",
      noResults: "कोणतेही जुळणारे परिणाम सापडले नाहीत.",
    },
  },
};

export type AppTranslations = (typeof DICTIONARY)["en"];

export function getStoredLocale(): SupportedLocale {
  if (typeof window === "undefined") return "en";
  try {
    const val = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (val === "hi" || val === "mr" || val === "en") return val;
  } catch {
    // ignore storage errors
  }
  return "en";
}

export function setStoredLocale(next: SupportedLocale): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
    document.documentElement.lang = next;
    window.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT, { detail: next }));
  } catch {
    // ignore
  }
}

export function getTranslations(locale: SupportedLocale): AppTranslations {
  return DICTIONARY[locale] || DICTIONARY.en;
}

export function getCategoryLocaleMeta(
  slug: string,
  locale: SupportedLocale,
  fallbackTitle: string,
  fallbackDescription: string
): { title: string; description: string } {
  const hit = CATEGORY_TRANSLATIONS[locale]?.[slug] ?? CATEGORY_TRANSLATIONS.en[slug];
  return hit || { title: fallbackTitle, description: fallbackDescription };
}

export function useLocale(): {
  locale: SupportedLocale;
  t: AppTranslations;
  setLocale: (next: SupportedLocale) => void;
} {
  const [locale, setLocaleState] = useState<SupportedLocale>("en");

  useEffect(() => {
    setLocaleState(getStoredLocale());
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<SupportedLocale>).detail;
      setLocaleState(detail || getStoredLocale());
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handler);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handler);
  }, []);

  return {
    locale,
    t: getTranslations(locale),
    setLocale: setStoredLocale,
  };
}
