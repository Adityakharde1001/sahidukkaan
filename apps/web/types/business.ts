export type BusinessType = "RETAIL" | "FOOD" | "SERVICE" | "WHOLESALER" | "HYBRID";

export type DocumentType =
  | "GST_CERTIFICATE"
  | "FSSAI_LICENSE"
  | "SHOP_ACT_LICENSE"
  | "TRADE_LICENSE"
  | "OWNER_ID_PROOF"
  | "ADDRESS_PROOF"
  | "OTHER";

export type BusinessPhoto = {
  id: string;
  businessId: string;
  url: string;
  caption?: string | null;
  isPrimary?: boolean;
  createdAt?: string;
};

export type OperatingHours = {
  id: string;
  businessId: string;
  dayOfWeek: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
  openTime: string;
  closeTime: string;
  isClosed: boolean;
};

export type BusinessService = {
  id: string;
  businessId: string;
  name: string;
  description?: string | null;
  price?: number | null;
  itemType?: "DISH" | "PRODUCT" | "SERVICE" | string;
  categoryName?: string | null;
  dietaryType?: "VEG" | "NON_VEG" | "EGGETARIAN" | "VEGAN" | string | null;
  imageUrl?: string | null;
  variants?: Array<{ name: string; priceDelta: number }> | null;
  addons?: Array<{ name: string; price: number }> | null;
  stockQty?: number | null;
  isAvailable?: boolean;
  createdAt?: string;
};

export type ConsumerOrder = {
  id: string;
  orderNumber: string;
  customerId: string;
  businessId: string;
  fulfilmentType: "DELIVERY" | "PICKUP" | "DINE_IN";
  status: "PENDING" | "ACCEPTED" | "PROCESSING" | "READY" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
  paymentMethod: string;
  paymentStatus: string;
  deliveryAddress?: string | null;
  customerPhone?: string | null;
  notes?: string | null;
  subtotal: number | string;
  discountAmount: number | string;
  totalAmount: number | string;
  createdAt: string;
  business?: { id: string; name: string; city?: string; area?: string; phone?: string | null };
  customer?: { id: string; fullName: string; email?: string; phone?: string | null };
  items: Array<{
    id: string;
    itemName: string;
    unitPrice: number | string;
    quantity: number;
    variantName?: string | null;
    addonsSummary?: string | null;
    lineTotal: number | string;
  }>;
};

export type BookingRequest = {
  id: string;
  businessId: string;
  userId: string;
  bookingType: "TABLE" | "APPOINTMENT" | string;
  bookingDate: string;
  partySize: number;
  customerPhone: string;
  notes?: string | null;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";
  merchantNote?: string | null;
  createdAt: string;
  business?: { id: string; name: string; city?: string; area?: string; phone?: string | null };
  user?: { id: string; fullName: string; email?: string; phone?: string | null };
};

export type BusinessBranch = {
  id: string;
  businessId: string;
  name: string;
  isPrimary: boolean;
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  isActive: boolean;
  createdAt?: string;
};

export type BusinessMember = {
  id: string;
  businessId: string;
  userId: string;
  memberRole: "OWNER" | "MANAGER" | "STAFF" | "CHEF" | "ACCOUNTANT";
  canManageCatalogue: boolean;
  canManageOrders: boolean;
  canManagePromotions: boolean;
  isActive: boolean;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone?: string | null;
    role?: string;
  };
};

export type VerificationStatus = "SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export type VerificationDocument = {
  id: string;
  businessId: string;
  uploadedById: string;
  documentType: DocumentType;
  title: string;
  documentNumber?: string | null;
  fileUrl: string;
  status: VerificationStatus;
  reviewerNotes?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  business?: {
    id: string;
    name: string;
    city: string;
    verificationStatus: VerificationStatus;
  };
  uploadedBy?: {
    id: string;
    fullName: string;
    email: string;
  };
};

export type AuditLogEntry = {
  id: string;
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  createdAt: string;
  actor?: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  } | null;
};

export type Review = {
  id: string;
  businessId: string;
  userId: string;
  rating: number;
  comment?: string | null;
  merchantReply?: string | null;
  repliedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    fullName: string;
  };
};

export type BusinessEnquiry = {
  id: string;
  businessId: string;
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  message: string;
  merchantReply?: string | null;
  repliedAt?: string | null;
  status: "OPEN" | "IN_PROGRESS" | "RESPONDED" | "CLOSED";
  createdAt: string;
  business?: { id: string; name: string; city: string; area: string };
};

export type SearchSuggestionsResponse = {
  businesses: Array<{
    id: string;
    name: string;
    area: string;
    city: string;
    avgRating: number;
    subcategory?: { name: string; category?: { name: string } | null } | null;
  }>;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    category?: { id: string; name: string; slug: string } | null;
  }>;
  services: Array<{
    id: string;
    name: string;
    businessId: string;
    business?: { name: string; city: string } | null;
  }>;
};

export type Business = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  distanceKm?: number | null;
  businessType?: BusinessType;
  supportsOrdering?: boolean;
  supportsBookings?: boolean;
  supportsWholesale?: boolean;
  supportsDelivery?: boolean;
  gstNumber?: string | null;
  fssaiNumber?: string | null;
  cuisineTypes?: string[];
  priceBand?: number | null;
  rejectionReason?: string | null;
  suspensionReason?: string | null;
  suspendedAt?: string | null;
  isClaimed?: boolean;
  address: string;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
  avgRating: number;
  reviewCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  owner?: {
    id: string;
    fullName: string;
    email?: string | null;
    phone?: string | null;
  } | null;
  subcategory?: {
    id: string;
    name: string;
    category?: { id: string; name: string; slug?: string } | null;
  } | null;
  photos: BusinessPhoto[];
  hours: OperatingHours[];
  services: BusinessService[];
  branches?: BusinessBranch[];
  members?: BusinessMember[];
  documents?: VerificationDocument[];
  reviews: Review[];
};

export type BusinessSearchResponse = {
  items: Business[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type MerchantAnalyticsSummary = {
  windowDays: number;
  engagement: {
    impressions: number;
    profileViews: number;
    uniqueLoggedInVisitors: number;
    searchAppearances: number;
    callClicks: number;
    directionsClicks: number;
    offerClaims: number;
    enquiries: number;
    bookings: number;
  };
  commerce: {
    ordersCount: number;
    completedOrdersCount: number;
    cancelledOrdersCount: number;
    grossOrderValue: number;
    completedRevenue: number;
    topItems: Array<{
      itemName: string;
      quantitySold: number;
      revenue: number;
    }>;
  };
  inventoryAlerts: Array<{
    id: string;
    name: string;
    stockQty: number | null;
    isAvailable: boolean;
    categoryName: string | null;
  }>;
  profileCompleteness: {
    score: number;
    checks: Array<{ key: string; label: string; ok: boolean }>;
  };
};

export type CampaignStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "ACTIVE"
  | "COMPLETED"
  | "REJECTED";

export type PromotionCampaign = {
  id: string;
  businessId: string;
  title: string;
  description: string;
  offerType: "PERCENTAGE" | "FLAT_DISCOUNT" | "COUPON_CODE" | "COMBO_DEAL" | "SPONSORED_PROMO";
  discountPercent?: number | null;
  discountFlat?: number | string | null;
  minOrderAmount?: number | string | null;
  couponCode?: string | null;
  terms?: string | null;
  targetLocality: string;
  audience: string;
  budgetAmount?: number | string | null;
  dailyLimit?: number | null;
  totalRedemptionLimit?: number | null;
  isSponsored: boolean;
  startDate: string;
  endDate: string;
  status: CampaignStatus;
  reviewerNotes?: string | null;
  createdAt: string;
  business?: { id: string; name: string; city: string; area: string; avgRating?: number };
  createdBy?: { id: string; fullName: string; email: string };
  _count?: { claims: number; redemptions: number };
  attributedOrdersCount?: number;
  attributedOrdersRevenue?: number;
};

export type CouponClaim = {
  id: string;
  campaignId: string;
  userId: string;
  claimCode: string;
  claimedAt: string;
  isRedeemed: boolean;
  redeemedAt?: string | null;
  campaign: PromotionCampaign;
};

export type SupplierProfile = {
  id: string;
  businessId: string;
  gstNumber?: string | null;
  deliveryCoverage: string;
  tradeTerms: string;
  minOrderValue?: number | string | null;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
  business: {
    id: string;
    name: string;
    city: string;
    area: string;
    phone?: string | null;
    avgRating?: number;
    reviewCount?: number;
    gstNumber?: string | null;
    verificationStatus?: string;
    owner?: { fullName: string; email: string };
    _count?: { wholesaleProducts: number };
  };
};

export type WholesaleProduct = {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  brand?: string | null;
  categoryName: string;
  unit: string;
  packSize: string;
  wholesalePrice: number | string;
  moq: number;
  bulkTiers?: Array<{ minQty: number; discountPercent: number }> | null;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  gstRatePercent: number;
  isActive: boolean;
  updatedAt: string;
  business?: {
    id: string;
    name: string;
    city: string;
    area: string;
    supplierProfile?: { tradeTerms: string; deliveryCoverage: string; verificationStatus: string } | null;
  };
};

export type QuotationRequest = {
  id: string;
  rfqNumber: string;
  buyerId: string;
  supplierBusinessId: string;
  productId: string;
  requestedQty: number;
  targetUnitPrice?: number | string | null;
  quotedUnitPrice?: number | string | null;
  status: "REQUESTED" | "RESPONDED" | "NEGOTIATING" | "ACCEPTED" | "DECLINED" | "EXPIRED";
  deliveryAddress?: string | null;
  createdAt: string;
  product: WholesaleProduct;
  supplier?: { id: string; name: string; city: string; area: string };
  buyer?: { id: string; fullName: string; email: string; phone?: string | null };
  messages: Array<{
    id: string;
    senderRole: "BUYER" | "SUPPLIER";
    message: string;
    proposedUnitPrice?: number | string | null;
    createdAt: string;
    sender?: { id: string; fullName: string };
  }>;
  order?: WholesaleOrder | null;
};

export type WholesaleOrder = {
  id: string;
  poNumber: string;
  supplierBusinessId: string;
  itemName: string;
  quantity: number;
  agreedUnitPrice: number | string;
  subtotal: number | string;
  gstAmount: number | string;
  totalAmount: number | string;
  tradeTerms: string;
  deliveryAddress?: string | null;
  status: "CONFIRMED" | "PROCESSING" | "DISPATCHED" | "DELIVERED" | "CANCELLED";
  paymentReconciled: boolean;
  createdAt: string;
  supplier?: { id: string; name: string; city: string; area: string; gstNumber?: string | null };
  buyer?: { id: string; fullName: string; email: string; phone?: string | null };
  invoice?: {
    id: string;
    invoiceNumber: string;
    taxableValue: number | string;
    gstAmount: number | string;
    totalAmount: number | string;
    issuedAt: string;
    paidAt?: string | null;
  } | null;
};

export type TradeDispute = {
  id: string;
  targetType: string;
  wholesaleOrderId?: string | null;
  consumerOrderId?: string | null;
  reason: string;
  details: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED";
  resolutionNote?: string | null;
  createdAt: string;
  raisedBy?: { id: string; fullName: string; email: string };
  wholesaleOrder?: { id: string; poNumber: string; totalAmount: number | string } | null;
};

export type DeliveryPartnerProfile = {
  id: string;
  userId: string;
  vehicleType: string;
  vehicleNumber?: string | null;
  licenseNumber?: string | null;
  operatingCity: string;
  verificationStatus: VerificationStatus;
  isAvailable: boolean;
  verifiedAt?: string | null;
  user?: { id: string; fullName: string; email: string; phone?: string | null };
  _count?: { assignments: number; issues: number };
};

export type DeliveryAssignment = {
  id: string;
  orderType: string;
  consumerOrderId?: string | null;
  wholesaleOrderId?: string | null;
  businessId: string;
  partnerId?: string | null;
  pickupAddress: string;
  dropAddress?: string;
  customerPhone?: string | null;
  status: "OFFERED" | "ACCEPTED" | "PICKED_UP" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED" | "ISSUE_REPORTED";
  proofOfDeliveryNote?: string | null;
  acceptedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
  business?: { id: string; name: string; phone?: string | null; area?: string; city?: string };
  consumerOrder?: { id: string; orderNumber: string; totalAmount: number | string; paymentMethod: string; status?: string } | null;
  partner?: { user: { fullName: string } } | null;
};

export type DeliveryIssue = {
  id: string;
  assignmentId?: string | null;
  summary: string;
  status: string;
  adminNote?: string | null;
  createdAt: string;
  partner?: { user: { fullName: string; email: string } };
};

export type AppNotification = {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: string;
  linkHref?: string | null;
  isRead: boolean;
  createdAt: string;
};

export type AdminUserSummary = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: string;
  roles: string[];
  city?: string | null;
  preferredLanguage?: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  _count?: { businesses: number; consumerOrders: number };
};

export type BookingAvailabilitySlot = {
  time: string;
  booked: number;
  available: number;
  capacity: number;
  isOpen: boolean;
};

export type BookingAvailability = {
  date: string;
  dayOfWeek: string;
  isClosed: boolean;
  hoursConfigured: boolean;
  openTime: string;
  closeTime: string;
  slotCapacity: number;
  slots: BookingAvailabilitySlot[];
};

export type SupportTicket = {
  id: string;
  ticketNumber: string;
  userId?: string | null;
  businessId?: string | null;
  category: "GENERAL" | "LISTING_CORRECTION" | "ORDER_ISSUE" | "PARTNER_ONBOARDING" | "GRIEVANCE" | "PRIVACY_LEGAL";
  subject: string;
  message: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string | null;
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
  adminNotes?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  business?: { id: string; name: string; city: string } | null;
  user?: { id: string; fullName: string; email: string } | null;
  resolvedBy?: { id: string; fullName: string } | null;
};

export type MonetizationPlan = {
  planCode: "FREE_PHASE1" | "VERIFIED_GROWTH" | "SPONSORED_SLOT" | "LEAD_PACKAGE";
  planName: string;
  phase: string;
  amountInr: number;
  billingCycle: string;
  summary: string;
  eligibility: string;
  terms: string;
};

export type MerchantSubscription = {
  id: string;
  businessId: string;
  planCode: MonetizationPlan["planCode"];
  planName: string;
  billingCycle: string;
  amountInr: number | string;
  invoiceNumber: string;
  status: "REQUESTED" | "PENDING_PAYMENT" | "ACTIVE" | "CANCELLED" | "EXPIRED";
  paymentMode: string;
  notes?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt: string;
  business?: { id: string; name: string; city: string; verificationStatus?: VerificationStatus } | null;
  requestedBy?: { id: string; fullName: string; email: string } | null;
};

export type AuthCapabilities = {
  emailPassword: boolean;
  passwordResetConfigured: boolean;
  phoneOtpConfigured: boolean;
  smsProvider: string | null;
};
