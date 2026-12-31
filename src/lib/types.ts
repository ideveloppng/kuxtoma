import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'vendor' | 'customer' | 'influencer';

export interface Category {
  id: string;
  name: string;
  createdAt: Timestamp;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  storeId?: string;
  phone?: string;
  savedAddress?: string;
  emailVerified?: boolean;
  expoPushTokens?: string[];
  // Vendor-to-vendor referral
  referralCode?: string;
  referralBalance?: number;     // available commission in NGN
  referredById?: string;        // UID of vendor who referred this vendor
  // Influencer programme
  influencerReferredById?: string; // Influencer ID who referred this vendor at signup
  createdAt: Timestamp;
}

export interface Influencer {
  id: string;
  uid?: string;           // Firebase Auth UID — set for self-registered influencers
  name: string;
  email: string;
  referralCode: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  phone?: string;
  status: 'active' | 'inactive';
  emailVerified?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type InfluencerCommissionStatus = 'pending' | 'confirmed' | 'paid' | 'voided';

export interface InfluencerCommission {
  id: string;
  influencerId: string;
  influencerEmail: string;
  vendorId: string;
  vendorEmail: string;
  storeName: string;
  // Payment attribution
  subscriptionRequestId?: string; // bank-transfer approval
  paystackReference?: string;     // online payment
  // Plan & pricing
  planId: string;
  planListPrice: number;   // gross price before any discount
  discountAmount: number;  // promo discount applied (0 if none)
  netAmountPaid: number;   // planListPrice − discountAmount
  // Commission
  commissionRate: number;    // snapshot of rate at time of creation (e.g. 0.30)
  commissionAmount: number;  // netAmountPaid × commissionRate
  // Lifecycle
  status: InfluencerCommissionStatus;
  holdUntil: Timestamp;      // createdAt + holdPeriodDays; pending→confirmed after this
  confirmedAt?: Timestamp;
  paidAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface InfluencerSettings {
  commissionRate: number;  // e.g. 0.30 for 30%
  holdPeriodDays: number;  // e.g. 14
}

export type StoreType = 'storefront' | 'restaurant' | 'fashion' | 'salon';

export type StoreStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export interface StoreSection {
  id: string;
  title: string;
  type: 'new_arrivals' | 'featured' | 'category' | 'on_sale' | 'best_sellers' | 'featured_styles' | 'new_styles' | 'on_sale_styles' | 'category_styles' | 'featured_services' | 'new_services' | 'on_sale_services' | 'category_services';
  category?: string;
  limit: number;
}

export interface PromoBanner {
  id: string;
  url: string;
  shape: 'rectangular' | 'square';
  link?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;       // e.g. "Lagos", "South West", "Rest of Nigeria"
  states: string[];   // Nigerian states covered by this zone
  fee: number;        // delivery fee in Naira
  areas?: string[];   // optional intra-state areas/LGAs (e.g. ["Wuse", "Maitama"])
}

/** Hex colours, such as #1f4d3a. */
export interface StoreBranding {
  primary?: string;
  secondary?: string;
  accent?: string;
}

export interface Store {
  id: string;
  vendorId: string;
  vendorEmail: string;
  storeType?: StoreType;
  name: string;
  slug: string;
  description: string;
  category: string;
  logoUrl?: string;
  bannerUrl?: string;
  contactEmail: string;
  contactPhone?: string;
  whatsappNumber?: string;
  address?: string;
  status: StoreStatus;
  taxId?: string;
  registrationDocUrl?: string;
  // Payment config
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  stripePublicKey?: string;
  paystackPublicKey?: string;
  paystackSubaccountCode?: string;
  enableOnlinePayments: boolean;
  enableBankTransfer: boolean;
  // Delivery
  deliveryZones?: DeliveryZone[];
  defaultDeliveryFee?: number;
  freeDeliveryAbove?: number;
  // Restaurant (storeType === 'restaurant')
  restaurant?: RestaurantSettings;
  // Website design the vendor picked (see lib/storeTemplates.ts). Empty means the first one for the store type.
  template?: string;
  // Website colours. Any that are missing come from the template.
  branding?: StoreBranding;
  // Storefront sections & social
  sections?: StoreSection[];
  socialLinks?: {
    instagram?: string;
    tiktok?: string;
    facebook?: string;
    twitter?: string;
    youtube?: string;
  };
  // Storefront promotions
  announcementText?: string;
  announcementColor?: 'black' | 'red' | 'green' | 'amber' | 'blue';
  promoBanners?: PromoBanner[];
  subdomain?: string;
  customDomain?: string;
  customDomainStatus?: 'pending' | 'configuring' | 'active' | 'failed';
  customDomainRequestType?: 'standard' | 'special';
  // Subscription plan
  plan?: string;
  planStatus?: 'active' | 'overdue' | 'cancelled';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Vendor secret keys, kept at stores/{storeId}/private/payment.
 * Never put these on Store: anyone can read a store record.
 * Browsers and the app can write them but not read them back; only the server can.
 */
export interface StorePaymentSecrets {
  stripeSecretKey?: string;
  paystackSecretKey?: string;
}

export interface PlanDefinition {
  id: string;
  name: string;
  price: string;
  period: string;
  features: string[];
  highlight: boolean;
  isActive: boolean;
}

export interface PlatformPaymentConfig {
  bankTransferEnabled: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  supportWhatsapp?: string;
  paystackEnabled?: boolean;
  // Homepage footer social links (set by admin)
  socialInstagram?: string;
  socialTwitter?: string;
  socialFacebook?: string;
  socialTiktok?: string;
  socialYoutube?: string;
  socialLinkedin?: string;
  // Contact page info (set by admin)
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  segment: string;     // matches SegmentKey
  subject: string;
  body: string;        // plain text with {{merge_tags}}
  sortOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BroadcastLog {
  id: string;
  templateId: string;
  templateName: string;
  subject: string;
  segment: string;
  recipientCount: number;
  adminUid: string;
  adminEmail: string;
  sentAt: Timestamp;
}

export interface PlanPromo {
  id: string;
  code: string;
  description?: string;
  type: 'percentage' | 'fixed';
  value: number;              // percent (0–100) or NGN amount
  applicablePlans: string[];  // empty array = all plans
  maxUses?: number;           // undefined = unlimited
  usedCount: number;
  expiresAt?: Timestamp;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SubscriptionRequest {
  id: string;
  storeId: string;
  storeName: string;
  vendorEmail: string;
  vendorId: string;
  currentPlan: string;
  requestedPlan: string;
  amount: string;
  billingPeriod?: string;
  paymentMethod: 'bank_transfer' | 'paystack';
  proofUrl?: string;
  paymentReference?: string;
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ProductVariantOption {
  name: string;
  values: string[];
}

export interface ProductVariant {
  id: string;
  options: Record<string, string>;
  price?: number;
  stock: number;
  sku?: string;
}

// ─── Restaurant ───────────────────────────────────────────────────────────────

export type DietaryTag = 'vegetarian' | 'vegan' | 'halal' | 'spicy' | 'gluten_free';

export interface ModifierOption {
  id: string;
  name: string;
  price: number;          // extra cost in Naira (0 if included)
  isSoldOut?: boolean;
}

export interface ModifierGroup {
  id: string;
  name: string;           // e.g. "Choose a protein", "Extras"
  required: boolean;
  minSelect: number;      // 0 when optional
  maxSelect: number;      // 1 = single choice (radio), >1 = multi choice
  options: ModifierOption[];
}

export type FulfillmentType = 'delivery' | 'pickup';
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface DayHours {
  isOpen: boolean;
  open: string;           // 'HH:mm' 24h, store-local time
  close: string;          // 'HH:mm'; earlier than `open` means it closes after midnight
}

export interface RestaurantSettings {
  hours: Record<DayKey, DayHours>;
  timezone: string;                       // IANA, default 'Africa/Lagos'
  acceptingOrders: boolean;               // manual kill-switch (false = paused/closed)
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  minOrderAmount?: number;
  prepTimeMins: number;                   // default kitchen time for ASAP orders
  deliveryTimeMins: number;               // added on top of prep time for delivery
  scheduling: {
    enabled: boolean;                     // allow scheduled / pre-orders
    minLeadMins: number;                  // earliest slot from now
    maxDaysAhead: number;
    slotIntervalMins: number;
  };
}

export interface OrderItemModifier {
  groupName: string;
  optionName: string;
  price: number;
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrls: string[];
  category?: string;
  sku?: string;
  videoUrl?: string;
  isActive: boolean;
  avgRating?: number;
  reviewCount?: number;
  salePrice?: number;
  isFeatured?: boolean;
  variantOptions?: ProductVariantOption[];
  variants?: ProductVariant[];
  // Restaurant menu items. trackStock === false skips the stock check/decrement.
  trackStock?: boolean;
  isSoldOut?: boolean;
  prepTimeMins?: number;
  dietaryTags?: DietaryTag[];
  modifierGroups?: ModifierGroup[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DiscountCode {
  id: string;
  storeId: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderAmount?: number;
  maxUses?: number;
  usedCount: number;
  isActive: boolean;
  expiresAt?: Timestamp;
  createdAt: Timestamp;
}

export interface ProductReview {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  customerId: string;
  customerName: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: Timestamp;
}

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'ready'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'online' | 'bank_transfer';

export interface OrderItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  variantId?: string;
  variantLabel?: string;
  // Restaurant: `price` is the unit price INCLUDING modifier extras.
  modifiers?: OrderItemModifier[];
  note?: string;
}

export interface ShippingAddress {
  fullName: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface Order {
  id: string;
  storeId: string;
  customerId: string;
  customerEmail: string;
  customerName: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  shippingAddress: ShippingAddress;
  // Bank transfer specific
  receiptUrl?: string;
  bankVerifiedAt?: Timestamp;
  bankVerifiedBy?: string;
  // Online payment specific
  paymentReference?: string;
  paymentGateway?: string;
  discountCode?: string;
  discountAmount?: number;
  // Restaurant
  fulfillmentType?: FulfillmentType;
  scheduledFor?: Timestamp;   // absent = ASAP
  orderNote?: string;
  // Customer rating (set after delivery)
  customerRating?: {
    score: number;
    comment?: string;
    ratedAt: Timestamp;
  };
  // Return/refund request
  returnRequestedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReturnRequest {
  id: string;
  storeId: string;
  orderId: string;
  storeName: string;
  vendorEmail: string;
  customerName: string;
  customerEmail: string;
  customerWhatsapp?: string;
  reason: string;
  status: 'open' | 'resolved';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Referral {
  id: string;
  referrerId: string;        // UID of the vendor who referred
  referredVendorId: string;
  referredStoreName: string;
  planId: string;
  planAmount: number;        // price paid in NGN
  commission: number;        // 15% of planAmount, rounded
  createdAt: Timestamp;
}

export interface ReferralWithdrawal {
  id: string;
  vendorId: string;
  vendorEmail: string;
  storeName: string;
  amount: number;            // amount requested in NGN
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  status: 'pending' | 'paid' | 'rejected';
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  stock: number;
  variantId?: string;
  variantLabel?: string;
  // Restaurant: `price` already includes modifier extras; lineKey distinguishes same item + different add-ons.
  lineKey?: string;
  modifiers?: OrderItemModifier[];
  note?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  status: 'unread' | 'read';
  createdAt: Timestamp;
}

export interface PushNotificationLog {
  id: string;
  title: string;
  body: string;
  target: 'all' | 'plan' | 'vendor';
  targetPlan?: string;
  targetVendorUid?: string;
  targetVendorName?: string;
  sentCount: number;
  failedCount: number;
  sentAt: Timestamp;
  sentByUid: string;
}

export interface HelpArticle {
  id: string;
  title: string;
  body: string;
  category: string;
  order: number;
  isPublished: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ─── Fashion Designer ─────────────────────────────────────────────────────────

export interface FashionCategory {
  id: string;
  storeId: string;
  name: string;
  createdAt: Timestamp;
}

export interface FashionStyle {
  id: string;
  storeId: string;
  name: string;
  description?: string;
  imageUrls: string[];
  basePrice: number;
  salePrice?: number;
  estimatedDays: number;
  category?: string;
  isFeatured?: boolean;
  measurementTemplateId?: string; // references fashionMeasurementTemplates subcollection
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FabricOption {
  id: string;
  name: string;                 // e.g. "Ankara", "Lace", "Aso-Oke"
  priceExtra: number;           // additional cost on top of style base price (0 if included)
  imageUrl?: string;
}

export interface MeasurementField {
  id: string;
  label: string;                // e.g. "Bust", "Waist", "Hip"
  unit: 'inches' | 'cm';
  hint?: string;                // optional guidance, e.g. "Measure at the fullest part"
  required: boolean;
}

export interface MeasurementTemplate {
  storeId: string;
  fields: MeasurementField[];
  fabrics: FabricOption[];
  depositPercent: number;
  updatedAt: Timestamp;
}

export interface FashionMeasurementTemplate {
  id: string;
  storeId: string;
  name: string;             // e.g. "Pant Trousers", "Gown", "Shirt"
  fields: MeasurementField[];
  fabrics: FabricOption[];
  depositPercent: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type CustomOrderStatus =
  | 'pending'           // placed, waiting for deposit
  | 'deposit_paid'      // deposit received, work not started
  | 'in_progress'       // designer is working on it
  | 'ready_for_fitting' // ready, customer should come in
  | 'alterations'       // back for adjustments after fitting
  | 'completed'         // finished, awaiting balance payment
  | 'balance_paid'      // fully paid
  | 'delivered'         // handed to customer
  | 'cancelled';

export interface CustomOrder {
  id: string;
  storeId: string;
  styleId: string;
  styleName: string;
  styleImageUrl?: string;
  fabricId: string;
  fabricName: string;
  measurements: Record<string, string>;   // { fieldId: value }
  customerNote?: string;
  referenceImageUrl?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  basePrice: number;
  fabricExtra: number;
  totalPrice: number;
  depositAmount: number;
  depositPaid: boolean;
  depositPaidAt?: Timestamp;
  depositReference?: string;
  balancePaid: boolean;
  balancePaidAt?: Timestamp;
  status: CustomOrderStatus;
  designerNote?: string;        // vendor can add internal notes
  estimatedCompletionDate?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ─── Salon ────────────────────────────────────────────────────────────────────

export interface SalonCategory {
  id: string;
  name: string;
  createdAt?: any;
}

export interface SalonService {
  id: string;
  storeId: string;
  name: string;
  description?: string;
  category: string;             // e.g. "Hair", "Nails", "Skin"
  price: number;
  salePrice?: number;
  durationMinutes: number;
  imageUrl?: string;
  imageUrls?: string[];
  isActive: boolean;
  isFeatured?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DayAvailability {
  open: boolean;
  from: string;                 // "09:00"
  to: string;                   // "18:00"
}

export interface SalonAvailability {
  storeId: string;
  monday:    DayAvailability;
  tuesday:   DayAvailability;
  wednesday: DayAvailability;
  thursday:  DayAvailability;
  friday:    DayAvailability;
  saturday:  DayAvailability;
  sunday:    DayAvailability;
  slotIntervalMinutes: number;  // granularity of slots, e.g. 30
  bufferMinutes: number;        // cleanup time between appointments
  depositPercent: number;       // 0 = pay in person
  maxAdvanceBookingDays: number; // how far ahead customers can book
  updatedAt: Timestamp;
}

export interface BlockedSlot {
  id: string;
  storeId: string;
  date: string;                 // "YYYY-MM-DD"
  from?: string;                // "HH:MM" — null means full day blocked
  to?: string;
  reason?: string;              // e.g. "Public holiday"
  createdAt: Timestamp;
}

export type AppointmentStatus =
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Appointment {
  id: string;
  storeId: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  serviceDurationMinutes: number;
  date: string;                 // "YYYY-MM-DD"
  startTime: string;            // "HH:MM"
  endTime: string;              // "HH:MM" — computed: startTime + duration
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerNote?: string;
  status: AppointmentStatus;
  depositPaid: boolean;
  depositAmount: number;
  depositReference?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
