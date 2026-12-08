"use client";
import { useCurrency } from "@/lib/currency-context";
import { performLogout } from "@/lib/logout";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Zap,
    Check,
    Minus,
    ChevronRight,
    Sparkles,
    X,
    Lock,
    Crown,
    CheckCircle2,
    Phone,
    Plus,
    Printer,
    CreditCard,
    ArrowRight,
    Copy,
    LogOut,
    User as UserIcon,
    Mail,
    Building
} from "lucide-react";
import { useAuthContext } from "@/components/AuthContext";

interface PremiumAlertProps {
    profile: any;
}

interface PlanFeature {
    label: string;
    value: string; // "yes", "-", or specific string like "KOT", "KDS + KOT", "5 Staff", etc.
}

interface PlanItem {
    key: string;
    name: string;
    price: string;
    originalPrice: string;
    discountPercent: string;
    durationLabel: string;
    description: string;
    popular?: boolean;
    highlight?: boolean;
    features: PlanFeature[];
}

const plans: PlanItem[] = [
    {
        key: "starter",
        name: "Starter",
        price: "5,999",
        originalPrice: "20,000",
        discountPercent: "70% OFF",
        durationLabel: "Lifetime Free",
        description: "Essential POS setup for new & single counters.",
        features: [
            { label: "Billing & POS Operations", value: "yes" },
            { label: "Table & Floor Management", value: "-" },
            { label: "Kitchen Operations (KOT)", value: "KOT" },
            { label: "Menu & Catalog Management", value: "yes" },
            { label: "Inventory & Stock Control", value: "yes" },
            { label: "QR Digital Ordering & Contactless", value: "-" },
            { label: "Reports & Business Intelligence", value: "yes" },
            { label: "CRM, Loyalty & Customer Parties", value: "-" },
            { label: "Expenses & Financial Accounting", value: "-" },
            { label: "Multi-Store & Enterprise Management", value: "-" },
            { label: "Specialized Verticals: Hotel PMS", value: "-" },
            { label: "HR book - Attendance & Payroll", value: "5 Staff" },
            { label: "Get Repeat - Website Builder", value: "-" },
            { label: "Automations & Communication", value: "-" },
            { label: "Staff & Security Access Control", value: "yes" },
            { label: "Super Admin Operations", value: "yes" },
            { label: "Google Review", value: "AI + manual reply" },
            { label: "Whatsapp Manual", value: "yes" },
        ],
    },
    {
        key: "professional",
        name: "Professional",
        price: "11,999",
        originalPrice: "40,000",
        discountPercent: "70% OFF",
        durationLabel: "Lifetime Free",
        description: "Complete dine-in, QR and multi-station management.",
        popular: true,
        features: [
            { label: "Billing & POS Operations", value: "yes" },
            { label: "Table & Floor Management", value: "yes" },
            { label: "Kitchen Operations (KOT & KDS)", value: "KDS + KOT" },
            { label: "Menu & Catalog Management", value: "yes" },
            { label: "Inventory & Stock Control", value: "yes" },
            { label: "QR Digital Ordering & Contactless", value: "yes" },
            { label: "Reports & Business Intelligence", value: "yes" },
            { label: "CRM, Loyalty & Customer Parties", value: "yes" },
            { label: "Expenses & Financial Accounting", value: "yes" },
            { label: "Multi-Store & Enterprise Management", value: "-" },
            { label: "Specialized Verticals: Hotel PMS", value: "-" },
            { label: "HR book - Attendance & Payroll", value: "30 Staff" },
            { label: "Get Repeat - Website Builder", value: "-" },
            { label: "Automations & Communication", value: "-" },
            { label: "Staff & Security Access Control", value: "yes" },
            { label: "Super Admin Operations", value: "yes" },
            { label: "Google Review", value: "AI + Suggestion" },
            { label: "Whatsapp Automation", value: "yes" },
        ],
    },
    {
        key: "premium",
        name: "Premium",
        price: "23,999",
        originalPrice: "80,000",
        discountPercent: "70% OFF",
        durationLabel: "Lifetime Free",
        description: "Ultimate enterprise suite with website builder & unlimited staff.",
        highlight: true,
        features: [
            { label: "Billing & POS Operations", value: "yes" },
            { label: "Table & Floor Management", value: "yes" },
            { label: "Kitchen Operations (KOT & KDS)", value: "KDS + KOT" },
            { label: "Menu & Catalog Management", value: "yes" },
            { label: "Inventory & Stock Control", value: "yes" },
            { label: "QR Digital Ordering & Contactless", value: "yes" },
            { label: "Reports & Business Intelligence", value: "yes" },
            { label: "CRM, Loyalty & Customer Parties", value: "yes" },
            { label: "Expenses & Financial Accounting", value: "yes" },
            { label: "Multi-Store & Enterprise Management", value: "yes" },
            { label: "Specialized Verticals: Hotel PMS", value: "yes" },
            { label: "HR book - Attendance & Payroll", value: "Unlimited" },
            { label: "Get Repeat - Website Builder", value: "yes" },
            { label: "Automations & Communication", value: "yes" },
            { label: "Staff & Security Access Control", value: "yes" },
            { label: "Super Admin Operations", value: "yes" },
            { label: "Google Review", value: "AI + Diversification" },
            { label: "Whatsapp Automation", value: "yes" },
        ],
    },
];

export default function PremiumAlert({ profile }: PremiumAlertProps) {
    const { currencySymbol: sym } = useCurrency();
    const { user: authUser } = useAuthContext();
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const [isOpen, setIsOpen] = useState(false);

    // Token Discount States (15-min validity)
    const [tokenInput, setTokenInput] = useState("");
    const [tokenLoading, setTokenLoading] = useState(false);
    const [tokenError, setTokenError] = useState<string | null>(null);
    const [appliedToken, setAppliedToken] = useState<{
        code: string;
        originalPrice: number;
        agreedPrice: number;
        discountAmount: number;
        expiresAt: string;
        remainingSeconds: number;
    } | null>(null);

    // Live countdown timer for 15-minute validity
    useEffect(() => {
        if (!appliedToken) return;
        const interval = setInterval(() => {
            const now = new Date().getTime();
            const exp = new Date(appliedToken.expiresAt).getTime();
            const diffSec = Math.max(0, Math.floor((exp - now) / 1000));
            if (diffSec <= 0) {
                setAppliedToken(null);
                setTokenError("Token has expired (15-minute validity ended)");
                clearInterval(interval);
            } else {
                setAppliedToken((prev) => prev ? { ...prev, remainingSeconds: diffSec } : null);
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [appliedToken?.expiresAt]);

    const handleApplyToken = async () => {
        const clean = tokenInput.trim().toUpperCase();
        if (!clean) return;
        setTokenLoading(true);
        setTokenError(null);
        try {
            const res = await fetch(`/api/admin/subscription-token?code=${encodeURIComponent(clean)}`);
            const data = await res.json();
            if (!res.ok || !data.success) {
                setTokenError(data.error || "Invalid or expired token");
                setAppliedToken(null);
            } else {
                setAppliedToken(data.token);
                setTokenError(null);
            }
        } catch (err: any) {
            setTokenError("Error connecting to server to verify token");
        } finally {
            setTokenLoading(false);
        }
    };

    const handleRemoveToken = () => {
        setAppliedToken(null);
        setTokenInput("");
        setTokenError(null);
    };

    const customerId = profile?.userId || profile?.clerkId || authUser?.businessId || authUser?.id || "";
    const customerName = profile?.businessName || profile?.contactPersonName || authUser?.name || "Customer";
    const customerPhone = profile?.contactPersonPhone || "";
    const customerEmail = profile?.contactPersonEmail || profile?.businessEmail || authUser?.email || "";

    const copyToClipboard = (text: string, key: string) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    // Check 3-day trial period: from trialStartedAt or createdAt (for new accounts fallback to now)
    const rawTrialStart = profile?.trialStartedAt || profile?.createdAt || (profile?.id ? null : new Date());
    const trialStart = rawTrialStart ? new Date(rawTrialStart) : new Date();
    const trialEnd = new Date(trialStart.getTime() + 3 * 24 * 60 * 60 * 1000);
    const isTrialActive = Boolean(trialEnd && new Date() < trialEnd);

    // If premiumEndDate is missing/null while isPremium is true, consider active (lifetime/ongoing)
    const isPlanValid = Boolean(
        profile?.isPremium && (!profile?.premiumEndDate || new Date(profile.premiumEndDate) >= new Date())
    );
    const hasNoActivePlan = !isPlanValid;
    // Only strictly lock/freeze after the 3-day trial has passed and there is no active paid plan
    const shouldFreezeAndShowPopup = profile?.isFrozen || (hasNoActivePlan && !isTrialActive);
    const isStrict = shouldFreezeAndShowPopup;

    const visiblePlans = plans;

    // Listen for custom trigger to open modal on demand (e.g., from SubscriptionIndicator "Renew Plan")
    useEffect(() => {
        const handleOpen = () => setIsOpen(true);
        window.addEventListener("kravy_open_premium_modal", handleOpen);
        return () => window.removeEventListener("kravy_open_premium_modal", handleOpen);
    }, []);

    useEffect(() => {
        // If user is within their active 3-day trial, never auto-popup or freeze
        if (isTrialActive && !profile?.isFrozen) {
            setIsOpen(false);
            return;
        }

        if (!profile) return;
        const forceShow = profile.showPremiumPopup === true;

        // Strict popup opens ONLY after 3-day trial ends (or if profile is explicitly frozen / forceShow)
        if (shouldFreezeAndShowPopup || forceShow) {
            setIsOpen(true);
        } else {
            setIsOpen(false);
        }
    }, [profile, shouldFreezeAndShowPopup, isTrialActive]);

    // Check for pending mobile subscription when returning to app
    useEffect(() => {
        const checkPendingSubscription = async () => {
            try {
                const pendingRaw = localStorage.getItem("kravy_pending_sub");
                if (!pendingRaw) return;
                const pending = JSON.parse(pendingRaw);
                // Only check if created within last 2 hours
                if (pending && pending.subscriptionId && Date.now() - (pending.timestamp || 0) < 2 * 60 * 60 * 1000) {
                    const res = await fetch(`/api/razorpay/verify?subscriptionId=${encodeURIComponent(pending.subscriptionId)}&planKey=${encodeURIComponent(pending.planKey || "demo3days")}&customerId=${encodeURIComponent(pending.customerId || "")}&profileId=${encodeURIComponent(pending.profileId || "")}&amount=${encodeURIComponent(pending.amount || "1")}`);
                    const data = await res.json();
                    if (data && (data.success || data.activated)) {
                        localStorage.removeItem("kravy_pending_sub");
                        localStorage.removeItem("kravy_business_profile");
                        sessionStorage.clear();
                        setIsOpen(false);
                        window.location.reload();
                    }
                }
            } catch (err) {
                console.warn("Could not check pending subscription:", err);
            }
        };

        checkPendingSubscription();

        // Also check whenever user switches back to Kravy app (window focus or visibilitychange)
        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                checkPendingSubscription();
            }
        };
        window.addEventListener("focus", checkPendingSubscription);
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            window.removeEventListener("focus", checkPendingSubscription);
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, []);

    const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

    // Dynamic Razorpay SDK loader
    const loadRazorpayScript = () => {
        return new Promise((resolve) => {
            if (typeof window !== "undefined" && (window as any).Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handlePlanSelect = async (planKey: string, price: string) => {
        try {
            setLoadingPlan(planKey);

            // 1. Load Razorpay script
            const res = await loadRazorpayScript();
            if (!res) {
                alert("Failed to load Razorpay SDK. Please check your internet connection.");
                setLoadingPlan(null);
                return;
            }

            const numericOriginalPrice = Number(price.replace(/,/g, ''));
            const isTokenForThisPlan = appliedToken && appliedToken.originalPrice === numericOriginalPrice;
            const effectivePrice = isTokenForThisPlan ? appliedToken.agreedPrice : numericOriginalPrice;

            // 2. Create Order from Backend
            const orderRes = await fetch("/api/razorpay/order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    amount: effectivePrice,
                    planKey,
                    customerId,
                    customerName,
                    customerPhone,
                    customerEmail,
                    tokenCode: isTokenForThisPlan ? appliedToken.code : undefined,
                }),
            });

            const orderData = await orderRes.json();

            if (!orderRes.ok || (!orderData.orderId && !orderData.subscriptionId)) {
                throw new Error(orderData.error || "Failed to initiate payment");
            }

            const isSub = Boolean(orderData.isSubscription && orderData.subscriptionId);

            // 3. Configure Razorpay Options
            const isNativeMobileApp = typeof window !== "undefined" &&
                Boolean((window as any).Capacitor) &&
                typeof (window as any).Capacitor.isNativePlatform === "function" &&
                (window as any).Capacitor.isNativePlatform() === true &&
                (window as any).Capacitor.getPlatform?.() !== "web";

            const options: any = {
                key: orderData.keyId,
                name: "Kravy POS",
                description: `Kravy POS Subscription: ${planKey}`,
                currency: orderData.currency || "INR",
                handler: async function (response: any) {
                    try {
                        setLoadingPlan(planKey);
                        // 4. Verify Payment on Backend
                        const verifyRes = await fetch("/api/razorpay/verify", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                razorpay_order_id: response.razorpay_order_id || null,
                                razorpay_subscription_id: response.razorpay_subscription_id || orderData.subscriptionId || null,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                                profileId: profile?.id || "",
                                customerId,
                                planKey,
                                amount: effectivePrice,
                                customerName,
                                customerPhone,
                                customerEmail,
                                tokenCode: isTokenForThisPlan ? appliedToken.code : undefined,
                            }),
                        });

                        const verifyData = await verifyRes.json();
                        if (verifyRes.ok && verifyData.success) {
                            try {
                                localStorage.removeItem("kravy_business_profile");
                                localStorage.removeItem("kravy_pending_sub");
                                sessionStorage.clear();
                            } catch (e) { }
                            alert("Payment Successful! Your Kravy POS Subscription has been activated.");
                            setIsOpen(false);
                            window.location.reload();
                        } else {
                            alert(verifyData.error || "Payment verification failed. Please contact support.");
                        }
                    } catch (verifyErr: any) {
                        console.error("Verification error:", verifyErr);
                        alert("Error verifying payment: " + verifyErr.message);
                    } finally {
                        setLoadingPlan(null);
                    }
                },
                prefill: {
                    name: customerName || "",
                    email: customerEmail || "",
                    contact: customerPhone || "",
                },
                theme: {
                    color: "#f05638",
                },
                modal: {
                    ondismiss: function () {
                        setLoadingPlan(null);
                    },
                },
            };

            if (isSub) {
                options.subscription_id = orderData.subscriptionId;
                options.recurring = "1";
            } else {
                options.order_id = orderData.orderId;
                options.amount = orderData.amount;
            }

            // On Native Mobile App: Prefer Hosted Payment Link (supports full UPI, GPay, PhonePe, Paytm, BHIM & UPI ID)
            if (isNativeMobileApp) {
                if (orderData.shortUrl) {
                    window.location.href = orderData.shortUrl;
                    return;
                }
                try {
                    // @ts-expect-error capacitor-razorpay is optional on web builds
                    const { Checkout } = await import(/* webpackIgnore: true */ "capacitor-razorpay");
                    const nativeOptions: any = {
                        key: options.key,
                        amount: String(orderData.amount || effectivePrice * 100),
                        currency: options.currency || "INR",
                        name: options.name,
                        description: options.description,
                        prefill: options.prefill,
                        theme: options.theme,
                        config: {
                            display: {
                                blocks: {
                                    upi: {
                                        name: "Pay via UPI",
                                        instruments: [{ method: "upi" }],
                                    },
                                },
                                sequence: ["block.upi"],
                                preferences: {
                                    show_default_blocks: true,
                                },
                            },
                        },
                    };
                    if (isSub) {
                        nativeOptions.subscription_id = orderData.subscriptionId;
                    } else {
                        nativeOptions.order_id = orderData.orderId;
                    }
                    const nativeRes: any = await Checkout.open(nativeOptions);
                    const responsePayload = nativeRes?.response || nativeRes;
                    if (responsePayload?.razorpay_payment_id) {
                        await options.handler(responsePayload);
                        return;
                    }
                } catch (nativeErr: any) {
                    const errMsg = typeof nativeErr === "string" ? nativeErr : nativeErr?.message || "";
                    if (errMsg.toLowerCase().includes("cancel") || errMsg.toLowerCase().includes("dismiss")) {
                        setLoadingPlan(null);
                        return;
                    }
                    console.warn("Native Razorpay checkout fallback:", nativeErr);
                    if (orderData.shortUrl) {
                        window.location.href = orderData.shortUrl;
                        return;
                    }
                }
            }

            // On Desktop & Laptop Browsers: Keep the exact same seamless in-page Razorpay modal!
            const rzp = new (window as any).Razorpay(options);
            rzp.on("payment.failed", function (response: any) {
                console.error("Payment failed:", response.error);
                alert(`Payment Failed: ${response.error.description || response.error.reason}`);
                setLoadingPlan(null);
            });

            rzp.open();
        } catch (err: any) {
            console.error("Razorpay initiation error:", err);
            alert("Error initiating payment: " + err.message);
        } finally {
            setLoadingPlan(null);
        }
    };

    const [hoveredPlan, setHoveredPlan] = useState<string | null>(null);

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-900/60 backdrop-blur-xl overflow-y-auto">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="bg-[#fafbfc] dark:bg-[#0c0d12] rounded-3xl sm:rounded-[2.5rem] w-full max-w-[1360px] max-h-[95vh] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.4)] relative border border-slate-200/80 dark:border-white/10 flex flex-col overflow-hidden my-auto"
                        style={{
                            backgroundImage: `radial-gradient(circle, rgba(0, 0, 0, 0.05) 1px, transparent 1px)`,
                            backgroundSize: '24px 24px'
                        }}
                    >
                        {/* Top Header Section */}
                        <div className="pt-8 sm:pt-10 pb-2 px-6 sm:px-10 text-center relative shrink-0">
                            <button
                                type="button"
                                onClick={() => performLogout()}
                                className="absolute top-5 left-5 sm:top-6 sm:left-6 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-bold flex items-center gap-1.5 transition-all z-20 active:scale-95"
                                title="Logout"
                            >
                                <LogOut size={14} />
                                <span>Logout</span>
                            </button>
                            {!isStrict && (
                                <button
                                    onClick={() => setIsOpen(false)}
                                    className="absolute top-5 right-5 sm:top-6 sm:right-6 p-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-500 dark:text-zinc-400 transition-all z-20 active:scale-95"
                                    title="Close"
                                >
                                    <X size={18} />
                                </button>
                            )}

                            <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center justify-center flex-wrap gap-2">
                                <span>Simple, transparent</span>
                                <span className="bg-[#f05638] text-white px-3 py-0.5 rounded-lg inline-block transform -rotate-1 shadow-sm">pricing</span>
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-2.5 max-w-xl mx-auto font-medium">
                                Choose the perfect plan for your restaurant. No hidden fees, no surprises.
                            </p>

                            {/* Token / Coupon Code Input Banner (15-Minute Expiry) */}
                            <div className="mt-4 max-w-md mx-auto">
                                {!appliedToken ? (
                                    <div className="bg-white dark:bg-zinc-900/80 p-2 sm:p-2.5 rounded-2xl border border-slate-200/90 dark:border-white/10 shadow-sm flex items-center gap-2">
                                        <div className="pl-2 text-slate-400">
                                            <Crown size={16} className="text-[#f05638]" />
                                        </div>
                                        <input
                                            type="text"
                                            placeholder="Enter 15-min Discount Token e.g. KV-DISC..."
                                            value={tokenInput}
                                            onChange={(e) => {
                                                setTokenInput(e.target.value);
                                                setTokenError(null);
                                            }}
                                            className="flex-1 bg-transparent text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:normal-case outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleApplyToken}
                                            disabled={tokenLoading || !tokenInput.trim()}
                                            className="px-3.5 py-1.5 bg-[#f05638] hover:bg-[#de4b2e] disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-sm transition-all shrink-0 flex items-center gap-1"
                                        >
                                            {tokenLoading ? "Checking..." : "Apply"}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="bg-emerald-500/10 border border-emerald-500/30 p-2.5 sm:p-3 rounded-2xl flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                                        <div className="flex items-center gap-2 text-left">
                                            <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
                                            <div>
                                                <div className="font-black flex items-center gap-2">
                                                    <span>{appliedToken.code}</span>
                                                    <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-md font-extrabold">
                                                        ₹{appliedToken.discountAmount.toLocaleString()} OFF
                                                    </span>
                                                </div>
                                                <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5">
                                                    <span>⏱️ Expires in:</span>
                                                    <span className="font-mono font-bold text-rose-500">
                                                        {Math.floor(appliedToken.remainingSeconds / 60)}:
                                                        {String(appliedToken.remainingSeconds % 60).padStart(2, "0")}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleRemoveToken}
                                            className="p-1 rounded-lg hover:bg-emerald-500/20 text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white"
                                            title="Remove Token"
                                        >
                                            <X size={15} />
                                        </button>
                                    </div>
                                )}

                                {tokenError && (
                                    <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-1.5 text-center">
                                        ⚠️ {tokenError}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Middle: Scrollable Plans Grid */}
                        <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 pb-8 pt-2">
                            <div className="grid grid-cols-1 md:grid-cols-3 max-w-[1260px] gap-5 sm:gap-6 mx-auto items-stretch pt-5">
                                {visiblePlans.map((plan) => {
                                    const isCardActive = hoveredPlan === plan.key;
                                    const isPopular = plan.popular;
                                    const isHighlight = plan.highlight;

                                    return (
                                        <div
                                            key={plan.key}
                                            onMouseEnter={() => setHoveredPlan(plan.key)}
                                            onMouseLeave={() => setHoveredPlan(null)}
                                            onTouchStart={() => setHoveredPlan(plan.key)}
                                            onClick={() => setHoveredPlan(plan.key)}
                                            className={`relative flex flex-col rounded-[2rem] bg-white dark:bg-zinc-900/90 transition-all duration-300 text-left cursor-pointer
                                            ${isCardActive
                                                    ? "border-2 border-[#f05638] shadow-[0_20px_50px_-15px_rgba(240,86,56,0.25)] lg:-translate-y-2 ring-1 ring-[#f05638]/30"
                                                    : "border border-slate-200/90 dark:border-white/10 shadow-sm hover:border-slate-300"
                                                }`}
                                        >
                                            {/* Badges */}
                                            {isPopular && (
                                                <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 text-white text-[9px] font-black uppercase tracking-widest px-4 py-1 rounded-full shadow-md transition-colors duration-300
                                                    ${isCardActive ? "bg-[#f05638]" : "bg-slate-700 dark:bg-zinc-700"}`}>
                                                    Most Popular
                                                </div>
                                            )}
                                            {isHighlight && (
                                                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] font-black uppercase tracking-widest px-4 py-1 rounded-full border border-white/10 shadow-md">
                                                    Best Value
                                                </div>
                                            )}

                                            <div className="p-5 sm:p-6 flex flex-col flex-1">
                                                {/* Header */}
                                                <div className="mb-4">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                                                            {plan.name}
                                                        </h3>
                                                        <span className="text-[10px] font-black text-rose-600 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 px-2.5 py-1 rounded-full tracking-wide">
                                                            {plan.discountPercent}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 min-h-[32px] leading-relaxed">
                                                        {plan.description}
                                                    </p>
                                                </div>

                                                {/* Price block */}
                                                <div className="mb-5 pb-4 border-b border-slate-100 dark:border-white/5">
                                                    {(() => {
                                                        const numericPlanPrice = Number(plan.price.replace(/,/g, ''));
                                                        const isPlanDiscounted = appliedToken && appliedToken.originalPrice === numericPlanPrice;
                                                        return (
                                                            <>
                                                                <div className="flex items-baseline gap-2 flex-wrap">
                                                                    {isPlanDiscounted ? (
                                                                        <>
                                                                            <span className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                                                                                {sym}{appliedToken.agreedPrice.toLocaleString()}
                                                                            </span>
                                                                            <span className="text-sm line-through text-slate-400 font-bold">
                                                                                {sym}{plan.price}
                                                                            </span>
                                                                        </>
                                                                    ) : (
                                                                        <span className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                                                                            {sym}{plan.price}
                                                                        </span>
                                                                    )}
                                                                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-md uppercase tracking-wider">
                                                                        {plan.durationLabel}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2 mt-2 flex-wrap">
                                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Before Discount</span>
                                                                    <span className="text-xs text-slate-400 line-through font-semibold">
                                                                        {sym}{plan.originalPrice}
                                                                    </span>
                                                                    {isPlanDiscounted && (
                                                                        <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-500/20 px-2 py-0.5 rounded-md">
                                                                            ₹{appliedToken.discountAmount.toLocaleString()} TOKEN OFF
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </>
                                                        );
                                                    })()}
                                                </div>

                                                {/* Features list */}
                                                <div className="mb-6 flex-1">
                                                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2.5">
                                                        Included Features
                                                    </div>
                                                    <ul className="space-y-2.5 divide-y divide-slate-100 dark:divide-white/5">
                                                        {plan.features.map((item, i) => {
                                                            const isAvailable = item.value !== "-";
                                                            const isYes = item.value.toLowerCase() === "yes";

                                                            return (
                                                                <li key={i} className={`flex items-center justify-between gap-2 text-xs pt-2 ${!isAvailable ? "opacity-40" : ""}`}>
                                                                    <span className="text-slate-700 dark:text-zinc-300 font-medium">
                                                                        {item.label}
                                                                    </span>
                                                                    <div className="shrink-0 text-right">
                                                                        {isYes ? (
                                                                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                                                                                <Check size={13} strokeWidth={3} />
                                                                            </span>
                                                                        ) : isAvailable ? (
                                                                            <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white">
                                                                                {item.value}
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center justify-center w-5 h-5 text-slate-300 dark:text-zinc-600">
                                                                                <Minus size={14} strokeWidth={2.5} />
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                </div>

                                                {/* Action Button */}
                                                {(() => {
                                                    const numericPlanPrice = Number(plan.price.replace(/,/g, ''));
                                                    const isPlanDiscounted = appliedToken && appliedToken.originalPrice === numericPlanPrice;
                                                    const displayPrice = isPlanDiscounted ? appliedToken.agreedPrice.toLocaleString() : plan.price;
                                                    return (
                                                        <button
                                                            disabled={loadingPlan !== null}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handlePlanSelect(plan.key, plan.price);
                                                            }}
                                                            className={`w-full py-3.5 px-4 rounded-xl font-bold text-xs tracking-wider transition-all duration-200 active:scale-95 flex items-center justify-center gap-2 shadow-sm
                                                            ${loadingPlan === plan.key ? "opacity-75 cursor-wait" : ""}
                                                            ${isPlanDiscounted
                                                                    ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-600/30"
                                                                    : isCardActive
                                                                        ? "bg-[#f05638] text-white hover:bg-[#de4b2e] shadow-[#f05638]/20"
                                                                        : "bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-900 dark:text-white"
                                                                }`}
                                                        >
                                                            {loadingPlan === plan.key ? (
                                                                <>
                                                                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                                                    Processing...
                                                                </>
                                                            ) : isPlanDiscounted ? (
                                                                <>Pay Discounted • {sym}{displayPrice}</>
                                                            ) : (
                                                                <>Get Started • {sym}{plan.price}</>
                                                            )}
                                                        </button>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
