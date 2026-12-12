import type { Metadata, Viewport } from "next";
import { CartProvider } from "@/components/cart-provider";
import "./globals.css";
import "./catalog.css";
import "./gallery/gallery.css";
import "./product-mobile.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://mightyhomefinds.com"),
  title: { default: "Metallic Beds in Kampala | Mighty’s Home Finds", template: "%s | Mighty’s Home Finds" },
  description: "Shop metallic beds in Kampala. Explore bed designs, compare frame and dressed views, and order with a UGX 100,000 deposit or full Mobile Money payment.",
  applicationName: "Mighty’s Home Finds",
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "en_UG", siteName: "Mighty’s Home Finds", title: "Metallic Beds in Kampala | Mighty’s Home Finds", description: "Explore metallic bed designs, colours and sizes from Mighty’s Home Finds in Kampala.", url: "/", images: [{ url: "/assets/homefinds-bedroom-hero.png", width: 1672, height: 941, alt: "A furnished bedroom with a metallic bed" }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
