/**
 * Centralized Business Category & Module Isolation Configuration
 *
 * Separates:
 * 1. Business Category (jewellery | retail | restaurant) -> determines which modules are relevant
 * 2. Feature Flags (jewelleryManagement, taxEnabled, enableFuelBilling, etc.) -> determines which relevant modules are enabled
 * 3. User Permissions -> determines which enabled modules the current user can access
 */

export type BusinessCategory = "jewellery" | "retail" | "restaurant";

export interface CategoryModuleRules {
  category: BusinessCategory;
  label: string;
  defaultDashboardRoute: string;
  primaryActionRoute: string;
  /** Route prefixes exclusively belonging to this category */
  exclusiveRoutes: string[];
  /** Route prefixes blocked for this category */
  blockedRoutes: string[];
}

/**
 * Resolves the canonical BusinessCategory from BusinessProfile fields.
 * - businessType === "jewellery" -> "jewellery"
 * - businessType === "food" | "restaurant" -> "restaurant"
 * - everything else (retail, fashion, electronics, general, service, fuel, null) -> "retail"
 */
export function resolveBusinessCategory(
  businessType?: string | null,
  jewelleryManagement?: boolean | null
): BusinessCategory {
  const normalized = (businessType || "").toLowerCase().trim();
  if (normalized === "jewellery") return "jewellery";
  if (normalized === "food" || normalized === "restaurant") return "restaurant";
  // Backward compatibility: if businessType is unset/legacy but jewelleryManagement is explicitly enabled
  if (!normalized && jewelleryManagement) return "jewellery";
  return "retail";
}

const JEWELLERY_EXCLUSIVE_ROUTES = [
  "/dashboard/jewellery",
];

const RESTAURANT_EXCLUSIVE_ROUTES = [
  "/dashboard/tables",
  "/dashboard/kitchen",
  "/dashboard/kds",
  "/dashboard/qr-orders",
  "/dashboard/qr-management",
  "/dashboard/combos",
  "/dashboard/menu-editor",
];

const RETAIL_EXCLUSIVE_ROUTES = [
  "/dashboard/billing",
  "/dashboard/store-item-upload",
  "/dashboard/inventory",
  "/dashboard/purchase",
  "/dashboard/suppliers",
  "/dashboard/quotation",
  "/dashboard/fuel",
  "/dashboard/menu",
  "/dashboard/terminal",
  "/dashboard/workflow",
  "/dashboard/discounts",
  "/dashboard/offers",
  "/dashboard/rewards",
  "/dashboard/ai-scraper",
];

export const CATEGORY_MODULE_RULES: Record<BusinessCategory, CategoryModuleRules> = {
  jewellery: {
    category: "jewellery",
    label: "Jewellery",
    defaultDashboardRoute: "/dashboard",
    primaryActionRoute: "/dashboard/jewellery/select",
    exclusiveRoutes: JEWELLERY_EXCLUSIVE_ROUTES,
    blockedRoutes: [
      ...RESTAURANT_EXCLUSIVE_ROUTES,
      ...RETAIL_EXCLUSIVE_ROUTES,
    ],
  },
  retail: {
    category: "retail",
    label: "Retail",
    defaultDashboardRoute: "/dashboard",
    primaryActionRoute: "/dashboard/billing/checkout",
    exclusiveRoutes: RETAIL_EXCLUSIVE_ROUTES,
    blockedRoutes: [
      ...JEWELLERY_EXCLUSIVE_ROUTES,
      ...RESTAURANT_EXCLUSIVE_ROUTES,
    ],
  },
  restaurant: {
    category: "restaurant",
    label: "Restaurant",
    defaultDashboardRoute: "/dashboard",
    primaryActionRoute: "/dashboard/billing/checkout",
    exclusiveRoutes: RESTAURANT_EXCLUSIVE_ROUTES,
    blockedRoutes: [
      ...JEWELLERY_EXCLUSIVE_ROUTES,
      "/dashboard/fuel",
      "/dashboard/store-item-upload",
      "/dashboard/quotation",
    ],
  },
};

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  const cleanPath = pathname.split("?")[0];
  return cleanPath === prefix || cleanPath.startsWith(`${prefix}/`);
}

/**
 * Checks whether a dashboard route is permitted for the given BusinessCategory.
 * Shared routes (/dashboard, /dashboard/parties, /dashboard/settings, /dashboard/profile,
 * /dashboard/staff, /dashboard/reports, /dashboard/help, /dashboard/docs, etc.) are always allowed.
 */
export function isRouteAllowedForCategory(
  pathname: string,
  category: BusinessCategory
): boolean {
  if (!pathname) return true;
  const rules = CATEGORY_MODULE_RULES[category];
  return !rules.blockedRoutes.some((blocked) => matchesRoutePrefix(pathname, blocked));
}

/**
 * Checks whether an API route is permitted for the given BusinessCategory.
 */
export function isApiAllowedForCategory(
  pathname: string,
  category: BusinessCategory
): boolean {
  if (!pathname) return true;
  if (matchesRoutePrefix(pathname, "/api/jewellery")) {
    return category === "jewellery";
  }
  if (
    matchesRoutePrefix(pathname, "/api/tables") ||
    matchesRoutePrefix(pathname, "/api/kitchen") ||
    matchesRoutePrefix(pathname, "/api/kds") ||
    matchesRoutePrefix(pathname, "/api/kot")
  ) {
    return category === "restaurant";
  }
  if (matchesRoutePrefix(pathname, "/api/fuel")) {
    return category === "retail";
  }
  return true;
}
