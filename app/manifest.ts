import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Putter's Delight",
    short_name: "Putter's Delight",
    description: "Score tracking for disc golf putting league.",
    start_url: "/",
    display: "standalone",
    background_color: "#eaf0f6",
    theme_color: "#ffcb1f",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
