import React from "react";

interface TwinkleSpot {
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
}

// Staggered warm golden micro-LED fairy light glow points along the slim undulating pine line
const WAVE_TWINKLE_SPOTS: TwinkleSpot[] = [
  { left: "4%", top: "52%", size: 11, duration: "2.8s", delay: "0.1s" },
  { left: "10%", top: "40%", size: 12, duration: "3.3s", delay: "0.8s" },
  { left: "16%", top: "56%", size: 11, duration: "2.7s", delay: "1.4s" },
  { left: "23%", top: "45%", size: 12, duration: "3.6s", delay: "0.4s" },
  { left: "30%", top: "38%", size: 11, duration: "2.5s", delay: "1.7s" },
  { left: "37%", top: "55%", size: 12, duration: "3.2s", delay: "0.6s" },
  { left: "44%", top: "44%", size: 12, duration: "2.9s", delay: "1.1s" },
  { left: "51%", top: "39%", size: 11, duration: "3.5s", delay: "0.3s" },
  { left: "58%", top: "56%", size: 12, duration: "2.6s", delay: "1.6s" },
  { left: "65%", top: "46%", size: 12, duration: "3.4s", delay: "0.9s" },
  { left: "72%", top: "38%", size: 11, duration: "2.9s", delay: "1.9s" },
  { left: "79%", top: "55%", size: 12, duration: "3.7s", delay: "0.5s" },
  { left: "86%", top: "44%", size: 12, duration: "2.7s", delay: "1.2s" },
  { left: "93%", top: "50%", size: 11, duration: "3.1s", delay: "0.2s" },
];

const MOBILE_TWINKLE_SPOTS: TwinkleSpot[] = [
  { left: "9%", top: "50%", size: 10, duration: "2.8s", delay: "0.2s" },
  { left: "24%", top: "40%", size: 11, duration: "3.3s", delay: "0.9s" },
  { left: "40%", top: "55%", size: 10, duration: "2.6s", delay: "1.4s" },
  { left: "55%", top: "42%", size: 11, duration: "3.5s", delay: "0.5s" },
  { left: "71%", top: "40%", size: 10, duration: "2.9s", delay: "1.7s" },
  { left: "87%", top: "53%", size: 11, duration: "3.2s", delay: "0.4s" },
];

/**
 * Slim, long, non-stretched evergreen pine garland with twinkling warm fairy lights,
 * curving gracefully up and down along the top border edge of the main white card.
 * Completely stationary on pointer hover ("if mouse then dont move") while keeping
 * soft twinkling holiday lighting alive.
 */
export const FestiveHeaderDecor: React.FC = () => {
  const pineWaveStyle: React.CSSProperties = {
    backgroundImage: "url(/christmas-garland-pine-wave.webp)",
    backgroundRepeat: "repeat-x",
    backgroundSize: "auto 100%",
    backgroundPosition: "center bottom",
    maskImage:
      "linear-gradient(to right, transparent 0%, black 18px, black calc(100% - 18px), transparent 100%)",
    WebkitMaskImage:
      "linear-gradient(to right, transparent 0%, black 18px, black calc(100% - 18px), transparent 100%)",
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-visible z-[5]"
    >
      <style>{`
        @keyframes tf-twinkle-warm {
          0%, 100% {
            opacity: 0.28;
            transform: translate(-50%, -50%) scale(0.75);
          }
          45% {
            opacity: 0.98;
            transform: translate(-50%, -50%) scale(1.25);
          }
          75% {
            opacity: 0.52;
            transform: translate(-50%, -50%) scale(0.92);
          }
        }
        .tf-twinkle-warm {
          animation: tf-twinkle-warm var(--tw-dur, 3s) ease-in-out var(--tw-delay, 0s) infinite;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .tf-twinkle-warm {
            animation: none !important;
          }
        }
      `}</style>

      {/* Desktop & Tablet: slim, delicate wave resting along the white card seam below breadcrumbs */}
      <div className="hidden md:block absolute bottom-[-7px] lg:bottom-[-8px] inset-x-3 md:inset-x-5 h-[26px] lg:h-[30px] overflow-visible">
        <div
          className="w-full h-full drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_2px_7px_rgba(0,0,0,0.5)]"
          style={pineWaveStyle}
        />
        {WAVE_TWINKLE_SPOTS.map((spot, i) => (
          <span
            key={`tw-${i}`}
            className="tf-twinkle-warm absolute rounded-full mix-blend-screen"
            style={
              {
                left: spot.left,
                top: spot.top,
                width: `${spot.size}px`,
                height: `${spot.size}px`,
                background:
                  "radial-gradient(circle, rgba(255,248,200,0.98) 0%, rgba(252,211,77,0.7) 42%, rgba(245,158,11,0) 74%)",
                "--tw-dur": spot.duration,
                "--tw-delay": spot.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Mobile (< md): petite slim wave along top border of the main white card */}
      <div className="block md:hidden absolute bottom-[-5px] inset-x-2 sm:inset-x-3.5 h-[22px] sm:h-[25px] overflow-visible">
        <div
          className="w-full h-full drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          style={pineWaveStyle}
        />
        {MOBILE_TWINKLE_SPOTS.map((spot, i) => (
          <span
            key={`mtw-${i}`}
            className="tf-twinkle-warm absolute rounded-full mix-blend-screen"
            style={
              {
                left: spot.left,
                top: spot.top,
                width: `${spot.size}px`,
                height: `${spot.size}px`,
                background:
                  "radial-gradient(circle, rgba(255,248,200,0.95) 0%, rgba(252,211,77,0.65) 45%, rgba(245,158,11,0) 74%)",
                "--tw-dur": spot.duration,
                "--tw-delay": spot.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
};

export default FestiveHeaderDecor;
