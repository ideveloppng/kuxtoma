import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'vendor' | 'customer';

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
  // Referral
  referralCode?: string;
  referralBalance?: number;  // available commission in NGN
  referredById?: string;     // UID of vendor who referred this vendor
  createdAt: Timestamp;
}

export type StoreStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export interface StoreSection {
  id: string;
  title: string;
  type: 'new_arrivals' | 'featured' | 'category' | 'on_sale' | 'best_sellers';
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
}

export interface Store {
  id: string;
  vendorId: string;
  vendorEmail: string;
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
  stripeSecretKey?: string;
  paystackPublicKey?: string;
  paystackSecretKey?: string;
  paystackSubaccountCode?: string;
  enableOnlinePayments: boolean;
  enableBankTransfer: boolean;
  // Delivery
  deliveryZones?: DeliveryZone[];
  defaultDeliveryFee?: number;
  freeDeliveryAbove?: number;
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
  // Subscription plan
  plan?: string;
  planStatus?: 'active' | 'overdue' | 'cancelled';
  createdAt: Timestamp;
  updatedAt: Timestamp;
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
}
