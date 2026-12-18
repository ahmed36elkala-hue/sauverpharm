export interface MedicineBatch {
  id: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD
  receivedAt: string; // ISO string
  supplierName?: string;
  status: 'active' | 'near_expiry' | 'expired' | 'quarantined';
  quarantinedAt?: string;
}

export interface PharmacistApprovedAlternative {
  name: string;
  activeIngredient?: string;
  dosageForm?: string;
  note?: string;
  approvedBy: string;
  approvedAt: string;
}

export interface Medicine {
  id: string;
  name: string;
  activeIngredient?: string;
  dosageForm?: string;
  price: number;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD (nearest active or primary batch expiry)
  batchNumber?: string;
  batches?: MedicineBatch[];
  barcode: string;
  manufacturer: string;
  category: 'chronic' | 'emergency' | 'antibiotic' | 'general' | 'cardiac';
  isEmergency: boolean;
  timesSold: number;
  rackLocation?: string;
  imageUrl?: string;
  pharmacyId?: string;
  pharmacyName?: string;
  lastUpdatedAt?: string;
  pharmacistApprovedAlternatives?: PharmacistApprovedAlternative[];
}

export type StockMovementType =
  | 'in'
  | 'out'
  | 'adjustment'
  | 'expired_quarantine'
  | 'reservation_pickup';

export interface StockMovement {
  id: string;
  medicineId: string;
  medicineName: string;
  type: StockMovementType;
  quantityDelta: number; // positive for 'in', negative for 'out'/'expired_quarantine'/'reservation_pickup'
  previousQuantity: number;
  newQuantity: number;
  batchNumber?: string;
  expiryDate?: string;
  reason?: string;
  actorName: string;
  actorRole: 'pharmacist' | 'admin' | 'system';
  pharmacyId?: string;
  createdAt: string; // ISO string
}

export interface StorageCapabilities {
  backendType: 'json_file_store' | 'postgresql' | 'firestore';
  isProductionDatabase: boolean;
  supportsAcidTransactions: boolean;
  migrationTarget: string;
  notesAr: string;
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
  isOnDuty?: boolean;
  dutySchedule?: string;
  lastStockSyncAt?: string;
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

export interface DemandSignal {
  id: string;
  commune: string;
  medicineId?: string;
  medicineName: string;
  category: string;
  available: boolean;
  timestamp: string;
  isSynthetic?: boolean;
}

export type ForecastModelName =
  | 'naive_baseline'
  | 'moving_average'
  | 'exponential_smoothing'
  | 'ridge_linear_ml';

export interface ModelEvaluationMetric {
  model: ForecastModelName;
  labelAr: string;
  mae: number;
  wape: number; // percentage 0..100+
  isEligible: boolean;
  reasonIfIneligible?: string;
  nextDayForecast: number;
}

export interface StockForecastItem {
  medicineId: string;
  medicineName: string;
  category: Medicine['category'];
  isEmergency: boolean;
  isSynthetic: boolean;
  dataOrigin: 'real_pharmacy' | 'synthetic_simulation';
  currentQuantity: number;
  usableQuantity: number;
  expiredQuantity: number;
  nearExpiryQuantity: number;
  dailyConsumption: number;
  recentVelocity7d: number;
  demandStdDev: number;
  trendRatio: number;
  daysOfCoverage: number;
  estimatedStockoutDate: string | null;
  reorderPoint: number;
  safetyStockUnits: number;
  suggestedRestockQty: number;
  leadTimeDays: number;
  targetCoverageDays: number;
  daysUntilExpiry: number | null;
  expiryConflict: boolean;
  riskLevel: 'critical' | 'warning' | 'optimal' | 'overstock';
  riskTier: 'high' | 'medium' | 'low';
  alertReasons: string[];
  confidence: 'high' | 'medium';
  forecastQuality: 'high' | 'medium' | 'low' | 'insufficient_data';
  confidencePercent: number;
  qualityExplanation: string;
  winningModel: ForecastModelName;
  winningModelLabel: string;
  modelMetrics: {
    mae: number | null;
    wape: number | null;
    baselineMae: number | null;
    baselineWape: number | null;
    improvementVsBaselinePct: number | null;
    trainDays: number;
    testDays: number;
    temporalSplitLabel: string;
    candidates: ModelEvaluationMetric[];
  };
  recommendationText: string;
}

export interface RegionalDemandIndicator {
  commune: string;
  pharmacyCount: number;
  realPharmacyCount: number;
  demandEvents: number;
  searchEventsCount: number;
  unconfirmedSearchCount: number;
  unconfirmedSearchRatio: number;
  confirmedShortageCount: number;
  verifiedAvailableCount: number;
  verifiedStockFreshnessHours: number | null;
  demandSurgePct: number;
  demandIndex: number;
  unavailabilityRate: number;
  avgDaysOfCoverage: number;
  shortageSignalsCount: number;
  repeatedUnavailableItems: Array<{
    name: string;
    repeatCount: number;
    verifiedStatus: 'confirmed_shortage' | 'unverified_search_only' | 'available_elsewhere';
  }>;
  atRiskCategories: string[];
  topDemandedMedicines: Array<{
    name: string;
    requests: number;
    shortageCount: number;
    unconfirmedSearches: number;
    confirmedAvailable: boolean;
  }>;
  pressureLevel: 'high' | 'moderate' | 'stable';
  epistemicStatus: 'confirmed_supply_deficit' | 'unconfirmed_search_pressure' | 'balanced_supply';
  epistemicNote: string;
  sampleSize: number;
  reliabilityLevel: 'high' | 'medium' | 'limited';
  reliabilityReason: string;
  lastUpdatedAt: string;
  isSyntheticDataIncluded: boolean;
  decisionInsight: string;
}

export interface RegionalIntelligenceReport {
  engineName: 'Regional Pharmaceutical Intelligence Engine';
  engineVersion: '2.1';
  generatedAt: string;
  dataMode: 'real_only' | 'sandbox_simulation';
  containsSyntheticData: boolean;
  syntheticWatermark: string | null;
  appliedPeriodDays?: number | null;
  appliedCommune?: string | null;
  realConsentedPharmaciesCount: number;
  totalPharmaciesCount: number;
  networkAvgDaysOfCoverage: number;
  networkUnavailabilityRate: number;
  interCommuneVarianceScore: number;
  demandSurgeCommunes: string[];
  unconfirmedSearchWarningCommunes: string[];
  repeatedShortageItems: Array<{
    medicineName: string;
    communesAffected: number;
    totalRepeats: number;
    confirmedByPharmacyData: boolean;
  }>;
  communeIndicators: RegionalDemandIndicator[];
}

export interface PredictiveAnalyticsSummary {
  engineVersion: '2.1';
  generatedAt: string;
  dataMode: 'real_only' | 'sandbox_simulation';
  containsSyntheticData: boolean;
  syntheticDisclaimer: string | null;
  appliedPeriodDays?: number | null;
  appliedCommune?: string | null;
  storageCapabilities?: StorageCapabilities;
  leadTimeDays: number;
  targetCoverageDays: number;
  criticalCount: number;
  warningCount: number;
  optimalCount: number;
  overstockCount: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalSuggestedRestockUnits: number;
  estimatedRestockBudgetDzd: number;
  avgDaysOfCoverage: number;
  networkUnavailabilityRate: number;
  modelSummary: {
    evaluatedCount: number;
    insufficientDataCount: number;
    avgWape: number | null;
    avgMae: number | null;
    avgBaselineWape: number | null;
  };
  medicineForecasts: StockForecastItem[];
  regionalIndicators: RegionalDemandIndicator[];
  regionalIntelligence: RegionalIntelligenceReport;
}

export interface SyntheticScenarioConfig {
  enabled: boolean;
  scenario: 'balanced' | 'demand_surge' | 'supply_disruption' | 'expiry_stress';
  daysHistory: number;
  seed: number;
  lastGeneratedAt: string;
}
