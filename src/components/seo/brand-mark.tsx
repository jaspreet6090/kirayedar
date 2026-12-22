// The house-and-heart mark drawn as SVG, for generated images (share card, app icon).
export function BrandMark({ size, color = "#1e4fa0" }: { size: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 6 4 30h8v26h40V30h8L32 6Z" fill={color} />
      <path
        d="M32 48s-12-7.4-12-15.2c0-3.8 3-6.8 6.6-6.8 2.3 0 4.3 1.2 5.4 3 1.1-1.8 3.1-3 5.4-3 3.6 0 6.6 3 6.6 6.8C44 40.6 32 48 32 48Z"
        fill="#ffffff"
      />
    </svg>
  );
}
