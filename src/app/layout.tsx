import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#115e59",
};

export const metadata: Metadata = {
  title: {
    default: "MediAI Care — Clinic Appointments & Decision Support",
    template: "%s | MediAI Care",
  },
  description:
    "Multi-clinic appointment booking, walk-in queues and clinician-reviewed AI decision support for local medical centers.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} bg-slate-50 font-sans text-slate-800 antialiased`}
        style={
          {
            "--font-serif":
              '"Source Serif 4", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
          } as React.CSSProperties
        }
      >
        <NextTopLoader
          color="#0f766e"
          initialPosition={0.15}
          crawlSpeed={150}
          height={3}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={150}
          shadow="0 0 10px #0f766e,0 0 5px #0f766e"
        />
        {children}
      </body>
    </html>
  );
}