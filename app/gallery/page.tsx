import type { Metadata } from "next";
import { GalleryExperience } from "@/components/gallery-experience";
import { buildGalleryItems } from "@/lib/gallery";
import { getStorefrontCatalog } from "@/lib/storefront-catalog";
import { mediaFileExists } from "@/lib/media-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bed Gallery",
  description: "Explore Mighty’s Home Finds metallic bed designs in black, gold and ivory. See each frame styled in a room and view the frame on its own.",
  alternates: { canonical: "/gallery" },
  openGraph: { title: "Bed Gallery | Mighty’s Home Finds", description: "Browse metallic bed designs, colours and matched frame views from Mighty’s Home Finds in Kampala.", url: "/gallery" },
};

export default async function GalleryPage() {
  const catalog = await getStorefrontCatalog();
  const candidates = buildGalleryItems(catalog.products);
  const checks = await Promise.all(candidates.map(async (item) => {
    const urls = [item.dressed, item.frame].filter((url) => url.startsWith("/media/"));
    return (await Promise.all(urls.map(async (url) => {
      try {
        return await mediaFileExists(decodeURIComponent(url.slice("/media/".length)));
      } catch {
        return false;
      }
    }))).every(Boolean);
  }));
  return <GalleryExperience items={candidates.filter((_, index) => checks[index])} categories={catalog.categories} />;
}
