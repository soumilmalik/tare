/** Home-screen settings for Life OS, so "Add to Home Screen" opens /os, not Tare. */
export function GET() {
  return Response.json(
    {
      name: "Life OS",
      short_name: "Life OS",
      // Its own id so iOS treats it as a separate app from Tare. Scope is the whole
      // site so a trip through /login (the home-screen app signs in on its own)
      // stays inside the app and comes back to /os.
      id: "/os",
      start_url: "/os",
      scope: "/",
      display: "standalone",
      background_color: "#08080a",
      theme_color: "#08080a",
      icons: [
        { src: "/os/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/os/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
