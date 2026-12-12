import type { BedProduct } from "@/lib/sample-data";

export type GalleryItem = {
  id: string;
  productId: string;
  name: string;
  category: string;
  categorySlug: string;
  colour: string;
  size: string;
  dressed: string;
  frame: string;
  href: string;
};

export function buildGalleryItems(products: BedProduct[]): GalleryItem[] {
  const seen = new Set<string>();
  return products.flatMap((product) => {
    const variants = product.saleVariants?.length
      ? product.saleVariants.map((variant) => ({
          id: variant.id,
          colour: variant.colour,
          size: variant.size,
          dressed: variant.dressedImage,
          frame: variant.frameImage,
        }))
      : [{ id: product.id, colour: product.colorName, size: "", dressed: product.dressed, frame: product.frame }];

    return variants.flatMap((variant) => {
      if (!variant.dressed || !variant.frame || seen.has(variant.dressed)) return [];
      seen.add(variant.dressed);
      return [{
        id: variant.id,
        productId: product.id,
        name: product.name,
        category: product.category,
        categorySlug: product.categorySlug,
        colour: variant.colour,
        size: variant.size,
        dressed: variant.dressed,
        frame: variant.frame,
        href: `/products/${product.slug}?category=${product.categorySlug}`,
      }];
    });
  });
}

export function galleryPreview(items: GalleryItem[], count = 3): GalleryItem[] {
  const selected: GalleryItem[] = [];
  const reliable = items.filter((item) => item.dressed.startsWith("/assets/"));
  const productIds = [...new Set(reliable.map((item) => item.productId))];
  const preferredColours = ["black", "gold", "ivory"];
  for (const productId of productIds) {
    const choices = reliable.filter((item) => item.productId === productId);
    const preferred = preferredColours[selected.length % preferredColours.length];
    selected.push(choices.find((item) => item.colour.toLowerCase().includes(preferred)) ?? choices[0]);
    if (selected.length === count) return selected;
  }
  for (const item of items) {
    if (selected.some((entry) => entry.id === item.id)) continue;
    selected.push(item);
    if (selected.length === count) break;
  }
  return selected;
}
