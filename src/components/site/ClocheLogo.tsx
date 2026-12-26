import Image from "next/image";

export function ClocheLogo({
  size = 28,
  className = "",
}: {
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <Image
      src="/images/catness-logo.png"
      alt="CATNESS logo"
      width={size}
      height={size}
      className={`object-contain shrink-0 ${className}`.trim()}
    />
  );
}

export function CatnessWordmark({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const iconSize = size === "sm" ? 28 : size === "lg" ? 42 : 34;
  const textSize =
    size === "sm" ? "text-sm" : size === "lg" ? "text-lg" : "text-[15px]";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`.trim()}>
      <ClocheLogo size={iconSize} />
      <span className={`${textSize} font-semibold tracking-[0.06em] text-ink`}>
        CATNESS
      </span>
    </span>
  );
}
