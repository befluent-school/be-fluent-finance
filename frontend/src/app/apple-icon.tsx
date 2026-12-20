import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 180,
          height: 180,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f0e0d",
          borderRadius: 36,
        }}
      >
        <svg
          width="130"
          height="130"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              id="bf"
              x1="6"
              y1="4"
              x2="58"
              y2="60"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#f9cd74" />
              <stop offset="35%" stopColor="#f0a520" />
              <stop offset="100%" stopColor="#d68a12" />
            </linearGradient>
          </defs>
          <path
            d="M 12 10 L 12 54 L 18 54 L 18 34 L 28 34 C 34 34 38 39 38 44 C 38 49 34 53 28 53 L 18 53 L 18 54 L 29 54 C 36 54 42 49 42 44 C 42 39 39 36 34 34 C 38 33 41 29 41 24 C 41 18 36 13 28 13 L 18 13 L 18 10 Z M 18 13 L 28 13 C 33 13 36 16 36 22 C 36 28 33 30 28 30 L 18 30 Z"
            fill="url(#bf)"
            fillRule="evenodd"
          />
          <path
            d="M 20 15 L 26 15 C 30 15 33 18 33 21 C 33 24 30 27 26 27 L 20 27 Z M 20 37 L 27 37 C 31 37 34 40 34 43 C 34 46 31 50 27 50 L 20 50 Z"
            fill="#0f0e0d"
          />
          <path d="M 38 10 L 44 10 L 44 54 L 38 54 Z" fill="url(#bf)" />
          <path
            d="M 38 10 L 54 10 L 54 16 L 44 16 L 44 10 Z"
            fill="url(#bf)"
          />
          <path
            d="M 38 30 L 50 30 L 50 36 L 44 36 L 44 30 Z"
            fill="url(#bf)"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
