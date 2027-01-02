import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppLoadingScreen } from "@/components/app-loading-screen";
import { AppTabBar } from "@/components/app-tabbar";
import { PwaRegister } from "@/components/install-app";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_COPY } from "@/lib/site-copy";
import "./globals.css";
import "./editorial.css";
import "./app.css";
import "./genre-shelf.css";

export const metadata: Metadata = {
  title: {
    default: SITE_COPY.title,
    template: "%s",
  },
  description: SITE_COPY.description,
  applicationName: "CineBox",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/icons/favicon-32.png"],
  },
  appleWebApp: {
    capable: true,
    title: "CineBox",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" className="site-main">
          {children}
        </main>
        <SiteFooter />
        <AppTabBar />
        <PwaRegister />
        <AppLoadingScreen />
      </body>
    </html>
  );
}
