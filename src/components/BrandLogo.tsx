type BrandLogoProps = {
  className?: string;
};

/**
 * Vector TJ brand monogram matching the official Trade Journal mark
 * (deep navy #0E162B + institutional cobalt #134785).
 */
export function BrandLogo({ className = "h-8 w-8" }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1018 1018"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M0 19H812L642 222H500V744H268V222H0V19Z" fill="#0E162B" />
      <path
        d="M888 19H1018V694A305 305 0 0 1 713 999H0V796H595A118 118 0 0 0 713 678V222L888 19Z"
        fill="#134785"
      />
    </svg>
  );
}
