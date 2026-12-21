/** Home-screen settings for Life OS, so "Add to Home Screen" opens /os, not Tare. */
export function GET() {
  return Response.json(
    {
      name: "Life OS",
      short_name: "Life OS",
      start_url: "/os",
      scope: "/os",
      display: "standalone",
      background_color: "#08080a",
      theme_color: "#08080a",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
