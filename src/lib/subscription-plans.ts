export type SubscriptionPlanKey = 'starter' | 'professional' | 'premium';

export interface PlanFeatureConfig {
  planKey: SubscriptionPlanKey | 'default';
  whatsappAutoBillEnabled: boolean;
  multiStoreEnabled: boolean;
  hrbookEnabled: boolean;
  hrbookStaffLimit: number | null; // null = unlimited
  kdsEnabled: boolean;
  tableFloorEnabled: boolean;
  qrOrderingEnabled: boolean;
  crmLoyaltyPartiesEnabled: boolean;
  expensesAccountingEnabled: boolean;
  hotelPmsEnabled: boolean;
  getRepeatEnabled: boolean;
  automationsEnabled: boolean;
}

export function isLifetimePlan(planKey?: string | null): boolean {
  if (!planKey) return false;
  const k = planKey.toLowerCase();
  return (
    k === 'starter' ||
    k === 'professional' ||
    k === 'premium' ||
    k === 'year1' ||
    k === 'year2' ||
    k === 'year3'
  );
}

export function getPlanFeatures(planKey?: string | null): PlanFeatureConfig {
  const k = (planKey || '').toLowerCase();

  if (k === 'starter') {
    return {
      planKey: 'starter',
      whatsappAutoBillEnabled: false,
      multiStoreEnabled: false,
      hrbookEnabled: true,
      hrbookStaffLimit: 5,
      kdsEnabled: false,
      tableFloorEnabled: false,
      qrOrderingEnabled: false,
      crmLoyaltyPartiesEnabled: false,
      expensesAccountingEnabled: false,
      hotelPmsEnabled: false,
      getRepeatEnabled: false,
      automationsEnabled: false,
    };
  }

  if (k === 'professional') {
    return {
      planKey: 'professional',
      whatsappAutoBillEnabled: true,
      multiStoreEnabled: false,
      hrbookEnabled: true,
      hrbookStaffLimit: 30,
      kdsEnabled: true,
      tableFloorEnabled: true,
      qrOrderingEnabled: true,
      crmLoyaltyPartiesEnabled: true,
      expensesAccountingEnabled: true,
      hotelPmsEnabled: false,
      getRepeatEnabled: false,
      automationsEnabled: false,
    };
  }

  if (k === 'premium') {
    return {
      planKey: 'premium',
      whatsappAutoBillEnabled: true,
      multiStoreEnabled: true,
      hrbookEnabled: true,
      hrbookStaffLimit: null,
      kdsEnabled: true,
      tableFloorEnabled: true,
      qrOrderingEnabled: true,
      crmLoyaltyPartiesEnabled: true,
      expensesAccountingEnabled: true,
      hotelPmsEnabled: true,
      getRepeatEnabled: true,
      automationsEnabled: true,
    };
  }

  // Default / Trial / Legacy plans keep full access unless explicitly overridden
  return {
    planKey: 'default',
    whatsappAutoBillEnabled: true,
    multiStoreEnabled: true,
    hrbookEnabled: true,
    hrbookStaffLimit: null,
    kdsEnabled: true,
    tableFloorEnabled: true,
    qrOrderingEnabled: true,
    crmLoyaltyPartiesEnabled: true,
    expensesAccountingEnabled: true,
    hotelPmsEnabled: true,
    getRepeatEnabled: true,
    automationsEnabled: true,
  };
}
