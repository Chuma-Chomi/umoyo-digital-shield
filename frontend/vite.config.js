import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
        runtimeCaching: [
          {
            urlPattern: /^https?.*\/api\/locations/,
            handler: "CacheFirst",
            options: {
              cacheName: "locations-cache",
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
          {
            urlPattern: /^https?.*\/api\/community\/foods/,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "foods-cache" },
          },
          {
            urlPattern: /^https?.*\/api\/emergency/,
            handler: "CacheFirst",
            options: {
              cacheName: "emergency-cache",
              expiration: { maxAgeSeconds: 60 * 10 },
            },
          },
        ],
      },
      manifest: {
        name: "Umoyo Digital Shield",
        short_name: "Umoyo",
        description: "Community Health Protection Platform",
        theme_color: "#1a6b3c",
        background_color: "#1a6b3c",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
});
