import React from "react";

interface TwinkleSpot {
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
}

interface SnowTuftSpot {
  left: string;
  top: string;
  width: number;
}

// Delicate settled snow puffs resting organically on top of selected pine crests
const PINE_SNOW_TUFTS: SnowTuftSpot[] = [
  { left: "9.5%", top: "14%", width: 22 },
  { left: "26.5%", top: "12%", width: 26 },
  { left: "44.5%", top: "14%", width: 24 },
  { left: "63.5%", top: "11%", width: 26 },
  { left: "81.5%", top: "14%", width: 22 },
];

// Staggered warm golden micro-LED fairy light glow points along the slim undulating pine line + both rounded corners
const WAVE_TWINKLE_SPOTS: TwinkleSpot[] = [
  { left: "1.6%", top: "60%", size: 12, duration: "2.6s", delay: "0.2s" }, // Left corner finial light
  { left: "5%", top: "48%", size: 11, duration: "2.8s", delay: "0.1s" },
  { left: "11%", top: "40%", size: 12, duration: "3.3s", delay: "0.8s" },
  { left: "17%", top: "56%", size: 11, duration: "2.7s", delay: "1.4s" },
  { left: "24%", top: "45%", size: 12, duration: "3.6s", delay: "0.4s" },
  { left: "31%", top: "38%", size: 11, duration: "2.5s", delay: "1.7s" },
  { left: "38%", top: "55%", size: 12, duration: "3.2s", delay: "0.6s" },
  { left: "45%", top: "44%", size: 12, duration: "2.9s", delay: "1.1s" },
  { left: "52%", top: "39%", size: 11, duration: "3.5s", delay: "0.3s" },
  { left: "59%", top: "56%", size: 12, duration: "2.6s", delay: "1.6s" },
  { left: "66%", top: "46%", size: 12, duration: "3.4s", delay: "0.9s" },
  { left: "73%", top: "38%", size: 11, duration: "2.9s", delay: "1.9s" },
  { left: "80%", top: "55%", size: 12, duration: "3.7s", delay: "0.5s" },
  { left: "87%", top: "44%", size: 12, duration: "2.7s", delay: "1.2s" },
  { left: "93%", top: "50%", size: 11, duration: "3.1s", delay: "0.2s" },
  { left: "98.4%", top: "60%", size: 12, duration: "2.8s", delay: "0.7s" }, // Right corner finial light
];

const MOBILE_TWINKLE_SPOTS: TwinkleSpot[] = [
  { left: "2.5%", top: "58%", size: 10, duration: "2.7s", delay: "0.3s" },
  { left: "12%", top: "46%", size: 10, duration: "2.9s", delay: "0.1s" },
  { left: "27%", top: "40%", size: 11, duration: "3.3s", delay: "0.9s" },
  { left: "43%", top: "55%", size: 10, duration: "2.6s", delay: "1.4s" },
  { left: "58%", top: "42%", size: 11, duration: "3.5s", delay: "0.5s" },
  { left: "74%", top: "40%", size: 10, duration: "2.9s", delay: "1.7s" },
  { left: "88%", top: "53%", size: 11, duration: "3.2s", delay: "0.4s" },
  { left: "97.5%", top: "58%", size: 10, duration: "2.8s", delay: "1.0s" },
];

/**
 * Slim, long, non-stretched evergreen pine garland with twinkling warm fairy lights,
 * curving gracefully up and down along the top border edge of the main white card,
 * and terminating on both ends with sculpted rounded natural spruce corner finials.
 */
export const FestiveHeaderDecor: React.FC = () => {
  const pineWaveStyle: React.CSSProperties = {
    backgroundImage: "url(/christmas-garland-pine-wave.webp)",
    backgroundRepeat: "repeat-x",
    backgroundSize: "auto 100%",
    backgroundPosition: "left bottom",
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

      {/* Desktop & Tablet: slim wavy garland with natural rounded spruce finials curving around both card corners */}
      <div className="hidden md:block absolute bottom-[-10px] lg:bottom-[-11px] inset-x-3 md:inset-x-5 h-[26px] lg:h-[29px] overflow-visible">
        {/* Continuous center wave inset safely behind left/right finials so zero square cut ends show */}
        <div
          className="h-full mx-[16px] lg:mx-[20px] drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_2px_7px_rgba(0,0,0,0.5)]"
          style={pineWaveStyle}
        />

        {/* Rounded left corner pine finial with warm light & pinecone */}
        <img
          src="/christmas-garland-corner.webp"
          alt=""
          draggable={false}
          className="absolute left-0 -bottom-[4px] lg:-bottom-[5px] h-[30px] lg:h-[34px] w-auto -scale-x-100 object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_2px_7px_rgba(0,0,0,0.5)]"
        />

        {/* Rounded right corner pine finial with warm light & pinecone */}
        <img
          src="/christmas-garland-corner.webp"
          alt=""
          draggable={false}
          className="absolute right-0 -bottom-[4px] lg:-bottom-[5px] h-[30px] lg:h-[34px] w-auto object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_2px_7px_rgba(0,0,0,0.5)]"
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

        {/* Soft fresh snow tufts settled lightly along pine needle crests */}
        {PINE_SNOW_TUFTS.map((tuft, i) => (
          <svg
            key={`snow-tuft-${i}`}
            viewBox="0 0 36 12"
            aria-hidden="true"
            style={{
              left: tuft.left,
              top: tuft.top,
              width: `${tuft.width}px`,
              filter: "drop-shadow(0 1px 1.5px rgba(15, 23, 42, 0.16))",
            }}
            className="absolute -translate-x-1/2 h-[8px] pointer-events-none"
          >
            <path
              d="M2 10 C 6 4, 14 2, 19 4.2 C 24 6, 30 3, 34 10 C 26 11, 10 11, 2 10 Z"
              fill="#FFFFFF"
              fillOpacity="0.92"
            />
            <path
              d="M4 10 C 12 8.2, 24 8.2, 32 10 Z"
              fill="#E0F2FE"
              fillOpacity="0.8"
            />
          </svg>
        ))}
      </div>

      {/* Mobile (< md): petite slim wave with matching rounded left/right corner finials */}
      <div className="block md:hidden absolute bottom-[-7px] inset-x-2 sm:inset-x-3.5 h-[22px] sm:h-[25px] overflow-visible">
        <div
          className="h-full mx-[12px] sm:mx-[15px] drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          style={pineWaveStyle}
        />

        <img
          src="/christmas-garland-corner.webp"
          alt=""
          draggable={false}
          className="absolute left-0 -bottom-[3px] h-[25px] sm:h-[28px] w-auto -scale-x-100 object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)]"
        />
        <img
          src="/christmas-garland-corner.webp"
          alt=""
          draggable={false}
          className="absolute right-0 -bottom-[3px] h-[25px] sm:h-[28px] w-auto object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.14)]"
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
