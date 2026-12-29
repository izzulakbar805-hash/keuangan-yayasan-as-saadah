interface LogoProps {
  className?: string;
  size?: number;
}

export function Logo({ className = '', size = 40 }: LogoProps) {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-sm ring-1 ring-emerald-400/30 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Bintang delapan sudut islami halus */}
        <path
          d="M16 2L19.6 7.4L26 6L24.6 12.4L30 16L24.6 19.6L26 26L19.6 24.6L16 30L12.4 24.6L6 26L7.4 19.6L2 16L7.4 12.4L6 6L12.4 7.4L16 2Z"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Kubah / simbol lembaga pendidikan Islam */}
        <path
          d="M10 21V15.5C10 12.2 12.6 9.8 16 8.5C19.4 9.8 22 12.2 22 15.5V21"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 21H23.5"
          stroke="#fde047"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="16" cy="15.5" r="2" fill="#fde047" />
      </svg>
    </div>
  );
}
