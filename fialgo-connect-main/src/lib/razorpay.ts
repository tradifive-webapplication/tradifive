import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

export interface RazorpayPrefill {
  name?: string;
  email?: string;
  contact?: string;
}

export interface RazorpayCheckoutOptions {
  /** Authoritative catalog item kind resolved server-side */
  kind?: "subscription" | "credits" | "creator_pro";
  plan?: "pro" | "elite";
  billingInterval?: "monthly" | "annually";
  packId?: "pack_50" | "pack_200" | "pack_500";
  couponCode?: string;
  /** Informational fallback for UI display only; server calculates final amount */
  amount?: number;
  currency?: string;
  name?: string;
  description?: string;
  image?: string;
  receipt?: string;
  notes?: Record<string, string>;
  prefill?: RazorpayPrefill;
  theme?: {
    color?: string;
  };
  onSuccess?: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
    fulfillment?: any;
  }) => void | Promise<void>;
  onError?: (error: any) => void;
  onDismiss?: () => void;
}

export const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.error("Failed to load Razorpay SDK");
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

/**
 * Initiates authenticated Razorpay Standard Web Checkout:
 * 1. Authenticates caller with Supabase JWT
 * 2. Requests server-computed order (/api/create-order) using catalog IDs (never trusting client amounts)
 * 3. Opens Razorpay modal with server order ID
 * 4. Verifies signature & activates entitlement server-side (/api/verify-payment)
 */
export const initiateRazorpayCheckout = async (options: RazorpayCheckoutOptions) => {
  const loadingToast = toast.loading("Initializing secure payment session...");

  try {
    let {
      data: { session },
    } = await supabase.auth.getSession();

    // Refresh automatically if token is missing or within 60s of expiry
    if (
      !session?.access_token ||
      (session.expires_at && session.expires_at * 1000 < Date.now() + 60_000)
    ) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed?.session?.access_token) {
        session = refreshed.session;
      }
    }

    if (!session?.access_token) {
      throw new Error("Please sign in to complete a payment.");
    }

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      throw new Error("Razorpay SDK failed to load. Please check your internet connection.");
    }

    const kind =
      options.kind ||
      (options.packId
        ? "credits"
        : options.notes?.plan === "creator_pro"
        ? "creator_pro"
        : "subscription");

    const requestBody = JSON.stringify({
      kind,
      plan: options.plan || options.notes?.plan,
      billingInterval: options.billingInterval || options.notes?.billingInterval || "monthly",
      packId: options.packId,
      couponCode: options.couponCode || options.notes?.couponCode,
    });

    const sendOrderReq = (token: string) =>
      fetch("/api/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: requestBody,
      });

    let orderRes = await sendOrderReq(session.access_token);
    if (orderRes.status === 401) {
      const { data: retried } = await supabase.auth.refreshSession();
      if (retried?.session?.access_token) {
        session = retried.session;
        orderRes = await sendOrderReq(session.access_token);
      }
    }

    const orderData = await orderRes.json();

    if (!orderRes.ok || !orderData.order_id) {
      throw new Error(orderData.error || "Failed to create payment order");
    }

    const key_id = orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!key_id) {
      throw new Error("Payment gateway is not configured. Missing Razorpay Key ID.");
    }

    toast.dismiss(loadingToast);

    const rzpOptions = {
      key: key_id,
      amount: orderData.amount,
      currency: orderData.currency || "INR",
      name: options.name || "TradiFive",
      description: orderData.description || options.description || "Subscription Upgrade",
      image: options.image || "/favicon-cropped.png",
      order_id: orderData.order_id,
      prefill: options.prefill || {},
      theme: {
        color: options.theme?.color || "#2563EB",
      },
      notes: options.notes || {},
      modal: {
        ondismiss: () => {
          toast.info("Payment session cancelled.");
          options.onDismiss?.();
        },
        escape: true,
        backdropclose: false,
      },
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        const verifyToast = toast.loading("Verifying payment security signature...");
        try {
          let {
            data: { session: latestSession },
          } = await supabase.auth.getSession();
          if (
            !latestSession?.access_token ||
            (latestSession.expires_at && latestSession.expires_at * 1000 < Date.now() + 60_000)
          ) {
            const { data: refreshedVerify } = await supabase.auth.refreshSession();
            if (refreshedVerify?.session?.access_token) {
              latestSession = refreshedVerify.session;
            }
          }
          const authToken = latestSession?.access_token || session.access_token;

          const sendVerifyReq = (token: string) =>
            fetch("/api/verify-payment", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

          let verifyRes = await sendVerifyReq(authToken);
          if (verifyRes.status === 401) {
            const { data: retriedVerify } = await supabase.auth.refreshSession();
            if (retriedVerify?.session?.access_token) {
              verifyRes = await sendVerifyReq(retriedVerify.session.access_token);
            }
          }

          const verifyData = await verifyRes.json();

          if (!verifyRes.ok || !verifyData.success) {
            throw new Error(verifyData.error || "Payment verification failed: Signature mismatch");
          }

          const fulfillment = {
            ...(verifyData.fulfillment || {}),
            paymentId: verifyData.fulfillment?.paymentId || verifyData.payment_id || response.razorpay_payment_id,
            orderId: verifyData.fulfillment?.orderId || verifyData.order_id || response.razorpay_order_id,
          };
          if (fulfillment.plan) {
            try {
              localStorage.setItem("tradifive_selected_plan", fulfillment.plan);
              localStorage.setItem("tradifive_cached_plan", fulfillment.plan);
            } catch {
              // Ignore storage restrictions
            }
          }
          if (typeof fulfillment.creditsRemaining === "number") {
            try {
              localStorage.setItem("tradifive_ai_credits_remaining", String(fulfillment.creditsRemaining));
              localStorage.setItem("tradifive_ai_credits_max", String(fulfillment.creditsMax));
            } catch {
              // Ignore storage restrictions
            }
            window.dispatchEvent(
              new CustomEvent("tradifive_credits_updated", {
                detail: {
                  creditsRemaining: fulfillment.creditsRemaining,
                  creditsMax: fulfillment.creditsMax,
                },
              })
            );
          }
          window.dispatchEvent(new Event("tradifive_profile_update"));

          toast.success("Payment verified and activated!", { id: verifyToast });
          if (options.onSuccess) {
            await options.onSuccess({ ...response, fulfillment });
          }
        } catch (verifyErr: any) {
          console.error("Payment verification failure:", verifyErr);
          toast.error(verifyErr.message || "Payment verification failed", { id: verifyToast });
          options.onError?.(verifyErr);
        }
      },
    };

    const razorpayInstance = new (window as any).Razorpay(rzpOptions);

    razorpayInstance.on("payment.failed", (failRes: any) => {
      console.error("Payment failure response:", failRes.error);
      toast.error(failRes.error?.description || "Payment failed. Please try again.");
      options.onError?.(failRes.error);
    });

    razorpayInstance.open();
  } catch (error: any) {
    console.error("Checkout error:", error);
    toast.error(error.message || "Something went wrong initiating checkout.", { id: loadingToast });
    options.onError?.(error);
  }
};
