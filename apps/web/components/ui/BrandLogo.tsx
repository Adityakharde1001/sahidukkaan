import Link from "next/link";

export type BrandLogoVariant = "full" | "header" | "symbol" | "responsive";
export type BrandLogoSize = "xs" | "sm" | "md" | "lg" | "xl";

interface BrandLogoProps {
  href?: string;
  onClick?: () => void;
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
  surface?: "light" | "dark";
  priority?: boolean;
}

const ASSET_MAP = {
  full: {
    src: "/brand/sahidukkaan-full.png",
    width: 936,
    height: 237,
    alt: "SahiDukkaan — Your Local Business Network",
  },
  header: {
    src: "/brand/sahidukkaan-header.png",
    width: 932,
    height: 233,
    alt: "SahiDukkaan",
  },
  symbol: {
    src: "/brand/sahidukkaan-symbol.png",
    width: 258,
    height: 258,
    alt: "SahiDukkaan symbol",
  },
} as const;

export default function BrandLogo({
  href = "/",
  onClick,
  variant = "header",
  size = "md",
  surface = "light",
  priority = false,
}: BrandLogoProps) {
  const wrapperClass = `sd-brand-link ${surface === "dark" ? "is-dark-surface" : ""}`;

  const renderGraphic = () => {
    if (variant === "responsive") {
      return (
        <>
          <img
            src={ASSET_MAP.header.src}
            alt={ASSET_MAP.header.alt}
            width={ASSET_MAP.header.width}
            height={ASSET_MAP.header.height}
            className={`sd-brand-img size-${size} sd-logo-desktop`}
            decoding={priority ? "sync" : "async"}
          />
          <img
            src={ASSET_MAP.symbol.src}
            alt={ASSET_MAP.symbol.alt}
            width={ASSET_MAP.symbol.width}
            height={ASSET_MAP.symbol.height}
            className={`sd-brand-img size-${size} sd-logo-mobile`}
            decoding={priority ? "sync" : "async"}
          />
        </>
      );
    }

    const asset = ASSET_MAP[variant];
    return (
      <img
        src={asset.src}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        className={`sd-brand-img size-${size}`}
        decoding={priority ? "sync" : "async"}
      />
    );
  };

  if (!href) {
    return <span className={wrapperClass}>{renderGraphic()}</span>;
  }

  return (
    <Link href={href} onClick={onClick} className={wrapperClass} aria-label="SahiDukkaan Home">
      {renderGraphic()}
    </Link>
  );
}
