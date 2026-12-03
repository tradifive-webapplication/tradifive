import React from "react";

interface VerifiedBadgeProps {
  size?: number;
  className?: string;
  title?: string;
}

/**
 * 12-point scalloped green verified badge with crisp white checkmark.
 */
export function VerifiedBadge({
  size = 16,
  className = "",
  title = "Verified TradiFive Account",
}: VerifiedBadgeProps) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      title={title}
      aria-label={title}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 1.25L14.42 3.12L17.44 2.71L18.61 5.53L21.43 6.7L21.02 9.72L22.89 12.14L21.02 14.56L21.43 17.58L18.61 18.75L17.44 21.57L14.42 21.16L12 23.03L9.58 21.16L6.56 21.57L5.39 18.75L2.57 17.58L2.98 14.56L1.11 12.14L2.98 9.72L2.57 6.7L5.39 5.53L6.56 2.71L9.58 3.12L12 1.25Z"
          fill="#22C55E"
        />
        <path
          d="M8.6 12.35L10.85 14.6L15.6 9.85"
          stroke="#FFFFFF"
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function isEliteOrVerified(profile?: {
  is_verified?: boolean | null;
  subscription_status?: string | null;
  plan_type?: string | null;
} | null): boolean {
  if (!profile) return false;
  if (profile.is_verified === true) return true;
  const tier = String(profile.subscription_status || profile.plan_type || "").toLowerCase();
  return tier === "elite" || tier === "advanced" || tier === "institutional";
}

export default VerifiedBadge;
