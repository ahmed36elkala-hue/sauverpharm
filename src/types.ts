export interface Medicine {
  id: string;
  name: string;
  price: number;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD
  barcode: string;
  manufacturer: string;
  category: 'chronic' | 'emergency' | 'antibiotic' | 'general' | 'cardiac';
  isEmergency: boolean;
  timesSold: number;
  rackLocation?: string;
  imageUrl?: string;
}

export interface Sale {
  id: string;
  medicineId: string;
  medicineName: string;
  quantity: number;
  price: number;
  totalPrice: number;
  date: string; // ISO String or YYYY-MM-DD
  invoiceNo: string;
  discountAmount?: number;
  couponApplied?: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  email: string;
  productsCount: number;
}

export interface Alert {
  id: string;
  type: 'expiry' | 'stock' | 'stagnant' | 'loss';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  date: string;
  medicineId?: string;
  solved: boolean;
}

export interface Reservation {
  id: string;
  medicineId: string;
  medicineName: string;
  pharmacyName: string;
  consumerName: string;
  consumerPhone: string;
  consumerEmail?: string;
  quantity: number;
  pickupTime: string;
  status: 'pending' | 'approved' | 'ready' | 'collected' | 'cancelled';
  code: string;
  reservationDate: string;
  paymentMethod?: 'cash' | 'baridimob' | 'card';
  paymentStatus?: 'unpaid' | 'paid' | 'processing';
  paymentTransactionId?: string;
}

export interface Pharmacy {
  id: string;
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  distance?: number;
  district?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'admin' | 'pharmacist' | 'consumer';
  pharmacyId?: string;
  pharmacyName?: string;
}

export interface ReservationNotification {
  smsSent: boolean;
  smsSimulated: boolean;
  smsSid?: string | null;
  smsError?: string | null;
  whatsappSent: boolean;
  whatsappSimulated: boolean;
  whatsappSid?: string | null;
  whatsappError?: string | null;
  emailSent: boolean;
  emailSimulated: boolean;
  emailError?: string | null;
  phoneTarget: string;
  emailTarget?: string | null;
  timestamp: string;
}

export interface ReservationCreateResponse {
  reservation: Reservation;
  notification?: ReservationNotification;
}

export interface EvaluationEmailDelivery {
  status: 'pending' | 'sent' | 'failed';
  recipient: string;
  messageId?: string | null;
  attempts: number;
  sentAt?: string | null;
  lastAttemptAt?: string | null;
  error?: string | null;
}

export interface AppEvaluation {
  id: string;
  clientSubmissionId?: string;
  name: string;
  email?: string;
  role: 'pharmacist' | 'consumer' | 'admin' | string;
  score: number;
  comment: string;
  date: string;
  createdAt?: string;
  isVerified: boolean;
  emailDelivery?: EvaluationEmailDelivery;
}

export interface ContactSubmission {
  id: string;
  clientSubmissionId?: string;
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
  emailDelivery?: EvaluationEmailDelivery;
}

export interface CentralEmailNotification {
  id: string;
  sourceType: 'evaluation' | 'contact' | 'reservation';
  sourceId: string;
  recipient: string;
  sender: string;
  subject: string;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  messageId?: string | null;
  sentAt?: string | null;
  lastAttemptAt: string;
  error?: string | null;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  description: string;
  status: 'active' | 'disabled';
  usageCount: number;
  createdAt: string;
}


