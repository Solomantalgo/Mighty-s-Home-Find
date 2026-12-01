import "server-only";
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { bedMeasurements } from "@/lib/sample-data";
import datedDesigns from "@/lib/dated-designs.json";

export type SharedSize = { id: string; label: string; price: number };
export type CatalogueOptions = { sizes: SharedSize[]; designs: string[]; colours: string[] };

export const fallbackOptions: CatalogueOptions = {
  sizes: bedMeasurements.map((size) => ({ ...size })),
  designs: [...new Set(datedDesigns.map((design) => design.design))],
  colours: ["Black", "Gold", "Ivory / Cream"],
};

export async function getCatalogueOptions(): Promise<CatalogueOptions> {
  return getCachedCatalogueOptions();
}

const getCachedCatalogueOptions = unstable_cache(async (): Promise<CatalogueOptions> => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  const db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  if (!db) return fallbackOptions;
  const { data, error } = await db.from("catalogue_options").select("sizes").eq("id", 1).maybeSingle();
  if (error || !data) return fallbackOptions;
  const sizes = Array.isArray(data.sizes) ? data.sizes.filter((s: unknown): s is SharedSize =>
    !!s && typeof s === "object" && typeof (s as SharedSize).id === "string" &&
    typeof (s as SharedSize).label === "string" && Number.isSafeInteger((s as SharedSize).price) && (s as SharedSize).price > 0) : [];
  return {
    sizes: sizes.length ? sizes : fallbackOptions.sizes,
    designs: fallbackOptions.designs,
    colours: fallbackOptions.colours,
  };
}, ["shared-catalogue-options-v1"], { tags: ["catalogue-options"], revalidate: 300 });
