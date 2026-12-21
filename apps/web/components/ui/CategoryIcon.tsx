import type { SVGProps } from "react";
import type { MarketplaceCategoryDef } from "@/lib/categories-catalog";

export type CategoryIconKey =
  | MarketplaceCategoryDef["iconKey"]
  | "verified"
  | "offers"
  | "nearby"
  | "reviews"
  | "delivery"
  | "shield"
  | "bell"
  | "pin";

type CategoryIconProps = {
  name: CategoryIconKey;
  size?: number;
  className?: string;
};

/**
 * Clean monochrome vector icon set tailored to SahiDukkaan categories, shortcuts,
 * and trust markers. Renders pure SVG paths with crisp stroke weights and zero emoji.
 */
export default function CategoryIcon({ name, size = 24, className }: CategoryIconProps) {
  const baseProps: SVGProps<SVGSVGElement> = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };

  switch (name) {
    case "hanger":
      return (
        <svg {...baseProps}>
          <path d="M12 6a2 2 0 1 0-2-2c0 .9.6 1.6 1.5 1.9L12 7.5" />
          <path d="M12 7.5 3.5 14a1.4 1.4 0 0 0 .9 2.5h15.2a1.4 1.4 0 0 0 .9-2.5L12 7.5Z" />
          <path d="M7 19.5h10" />
        </svg>
      );
    case "shoe":
      return (
        <svg {...baseProps}>
          <path d="M3 16.5V14c0-.8.5-1.4 1.2-1.7l2.8-1 1.6-3.3a1 1 0 0 1 1.4-.4c1.3.8 2.8 1.2 4.3 1l2.2 4.2c1.2.4 3.5 1 4.1 2.2.4.8.2 1.8-.6 2.2-.8.4-1.9.3-3 .3H5a2 2 0 0 1-2-1.5Z" />
          <path d="M3 18h18" />
        </svg>
      );
    case "scissors":
      return (
        <svg {...baseProps}>
          <circle cx="6.5" cy="7.5" r="2.5" />
          <circle cx="6.5" cy="16.5" r="2.5" />
          <path d="M8.5 9.2 19 18" />
          <path d="M8.5 14.8 19 6" />
        </svg>
      );
    case "food":
      return (
        <svg {...baseProps}>
          <path d="M4 17h16" />
          <path d="M5 17a7 7 0 0 1 14 0" />
          <path d="M12 7V5" />
          <path d="M10 5h4" />
          <path d="M2 20h20" />
        </svg>
      );
    case "cart":
      return (
        <svg {...baseProps}>
          <circle cx="9" cy="19.5" r="1.5" />
          <circle cx="17.5" cy="19.5" r="1.5" />
          <path d="M3 4h2.5l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L21 7.5H6.3" />
        </svg>
      );
    case "devices":
      return (
        <svg {...baseProps}>
          <rect x="3" y="5" width="12" height="10" rx="1.6" />
          <path d="M2 18h13" />
          <rect x="15.5" y="9" width="5.5" height="10.5" rx="1.2" />
          <path d="M18.2 17h.1" />
        </svg>
      );
    case "medical":
      return (
        <svg {...baseProps}>
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </svg>
      );
    case "fuel":
      return (
        <svg {...baseProps}>
          <path d="M4 20V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v15" />
          <path d="M3 20h13" />
          <rect x="6.5" y="6" width="6" height="4.5" rx="0.8" />
          <path d="M15 9h1.5a1.5 1.5 0 0 1 1.5 1.5v5.8a1.7 1.7 0 1 0 3.4 0V9.5L19 7" />
        </svg>
      );
    case "wrench":
      return (
        <svg {...baseProps}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.72 0-1.25.4-1.51 1Z" />
        </svg>
      );
    case "sofa":
      return (
        <svg {...baseProps}>
          <path d="M5 10V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
          <path d="M3 12a2 2 0 0 1 2-2h1a1 1 0 0 1 1 1v3h10v-3a1 1 0 0 1 1-1h1a2 2 0 0 1 2 2v5H3v-5Z" />
          <path d="M5 17v2" />
          <path d="M19 17v2" />
        </svg>
      );
    case "grid":
      return (
        <svg {...baseProps}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
        </svg>
      );
    case "gem":
      return (
        <svg {...baseProps}>
          <path d="M6 4h12l3 5-9 11L3 9l3-5Z" />
          <path d="M3 9h18" />
          <path d="m8 4 4 16 4-16" />
        </svg>
      );
    case "plus":
      return (
        <svg {...baseProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </svg>
      );
    case "glasses":
      return (
        <svg {...baseProps}>
          <circle cx="7" cy="14" r="3.5" />
          <circle cx="17" cy="14" r="3.5" />
          <path d="M10.5 14h3" />
          <path d="M3.5 14 5 7.5a1.5 1.5 0 0 1 1.5-1.1H7" />
          <path d="M20.5 14 19 7.5a1.5 1.5 0 0 0-1.5-1.1H17" />
        </svg>
      );
    case "appliance":
      return (
        <svg {...baseProps}>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M5 10h14" />
          <path d="M9 6.5h1" />
          <path d="M9 13.5v3" />
        </svg>
      );
    case "cake":
      return (
        <svg {...baseProps}>
          <path d="M12 4c1 1.2 1 2.2 0 3-1-.8-1-1.8 0-3Z" />
          <path d="M12 7v3" />
          <rect x="4" y="10" width="16" height="9" rx="2" />
          <path d="M4 14c2 0 2 1.5 4 1.5S10 14 12 14s2 1.5 4 1.5 2-1.5 4-1.5" />
        </svg>
      );
    case "tools":
      return (
        <svg {...baseProps}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z" />
        </svg>
      );
    case "dumbbell":
      return (
        <svg {...baseProps}>
          <path d="M6.5 7v10" />
          <path d="M17.5 7v10" />
          <path d="M4 9v6" />
          <path d="M20 9v6" />
          <path d="M6.5 12h11" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...baseProps}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
          <path d="M8 3v4" />
          <path d="M16 3v4" />
        </svg>
      );
    case "verified":
    case "shield":
      return (
        <svg {...baseProps}>
          <path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z" />
          <path d="m9.2 12.2 2 2 3.8-4" />
        </svg>
      );
    case "offers":
      return (
        <svg {...baseProps}>
          <path d="M13 3 4 14h7l-1 7 9-11h-7l1-7Z" />
        </svg>
      );
    case "nearby":
    case "pin":
      return (
        <svg {...baseProps}>
          <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
          <circle cx="12" cy="11" r="2.2" />
        </svg>
      );
    case "reviews":
      return (
        <svg {...baseProps}>
          <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" />
          <circle cx="10" cy="8.5" r="3" />
          <path d="m17 11 1.1 2.2 2.4.3-1.7 1.7.4 2.4-2.2-1.2-2.2 1.2.4-2.4-1.7-1.7 2.4-.3L17 11Z" />
        </svg>
      );
    case "delivery":
      return (
        <svg {...baseProps}>
          <path d="M3 6h11v9H3z" />
          <path d="M14 9h4.2l2.8 3.2V15h-7" />
          <circle cx="7.5" cy="17.5" r="2" />
          <circle cx="17.5" cy="17.5" r="2" />
        </svg>
      );
    case "bell":
      return (
        <svg {...baseProps}>
          <path d="M6.5 9a5.5 5.5 0 0 1 11 0c0 4.5 2 6 2 6H4.5s2-1.5 2-6Z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      );
    default:
      return (
        <svg {...baseProps}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}
