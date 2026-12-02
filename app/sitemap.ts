import type { MetadataRoute } from "next";
import { getStorefrontCatalog } from "@/lib/storefront-catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products } = await getStorefrontCatalog();
  return [{ url: "https://mightyhomefinds.com", changeFrequency: "weekly", priority: 1 }, ...products.map((product) => ({ url: `https://mightyhomefinds.com/products/${product.slug}`, changeFrequency: "weekly" as const, priority: 0.8 }))];
}
