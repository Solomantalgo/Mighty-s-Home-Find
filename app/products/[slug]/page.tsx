import { notFound } from "next/navigation";
import { ProductExperience } from "@/components/product-experience";
import { getStorefrontCatalog } from "@/lib/storefront-catalog";
import { getCatalogueOptions } from "@/lib/catalogue-options";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { products } = await getStorefrontCatalog();
  const product = products.find((item) => item.slug === slug);
  if (!product) return { title: "Bed design unavailable", robots: { index: false } };
  const description = `${product.name} metallic bed in ${product.category}. Compare frame and dressed views and choose your size and colour at Mighty’s Home Finds, Kampala.`;
  return { title: product.name, description, alternates: { canonical: `/products/${product.slug}` }, openGraph: { title: product.name, description, url: `/products/${product.slug}`, images: [{ url: product.image, alt: product.alt }] } };
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ category?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [catalog, options] = await Promise.all([getStorefrontCatalog(), getCatalogueOptions()]);
  const productList = catalog.products;
  const categoryList = catalog.categories;
  const product = productList.find((item) => item.slug === slug);
  if (!product) notFound();
  const category = categoryList.find((item) => item.slug === query.category) ?? categoryList.find((item) => item.slug === product.categorySlug) ?? categoryList[0];
  if (!category) notFound();
  const backHref = category.href;
  return <ProductExperience product={product} backHref={backHref} categorySlug={category.slug} catalogProducts={productList} catalogCategories={categoryList} sharedSizes={options.sizes}/>;
}
