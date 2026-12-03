import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import designs from "@/lib/dated-designs.json";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const colours: Record<string, string> = { black: "Black", gold: "Gold", ivory: "Ivory / Cream" };
const legacySlugs = [
  "bunk-beds-design-01", "bunk-beds-design-02", "double-beds-design-01", "double-beds-design-02",
  "kids-beds-design-01", "king-beds-design-01", "king-beds-design-02", "queen-beds-design-01",
  "queen-beds-design-02", "triple-beds-design-01", "triple-beds-design-02",
  "king-beds-test-product",
  "test-product",
];

let syncPromise: Promise<void> | undefined;

async function performSync(db: SupabaseClient) {
  // Only the cPanel runtime may publish records that point at deployed assets.
  // A local production build can share the same Supabase credentials but its
  // files are not yet available on the public site.
  if (process.env.NODE_ENV !== "production" || process.env.HOMEFINDS_RUNTIME !== "cpanel" || !designs.length) return;

  // The normal path uses the server-only key. An authenticated staff session
  // can also complete the import when that key has not been configured yet.
  const latest = designs[designs.length - 1];
  const { data: latestProduct, error: latestError } = await db.from("products").select("id,status").eq("slug", latest.slug).maybeSingle();
  if (latestError) throw latestError;
  const { data: currentOptions, error: currentOptionsError } = await db.from("catalogue_options").select("colours,designs").eq("id", 1).maybeSingle();
  if (currentOptionsError) throw currentOptionsError;
  const expectedDesigns = [...new Set(designs.map((design) => design.design))];
  if (latestProduct && currentOptions &&
      JSON.stringify(currentOptions.colours) === JSON.stringify(Object.values(colours)) &&
      JSON.stringify(currentOptions.designs) === JSON.stringify(expectedDesigns)) return;

  const categorySlugs = [...new Set(designs.map((design) => design.category))];
  const { data: categories, error: categoryError } = await db.from("categories").select("id,slug").in("slug", categorySlugs);
  if (categoryError || !categories || categories.length !== categorySlugs.length) throw new Error("A dated design category is missing from the catalogue.");
  const categoryIds = new Map(categories.map((category) => [category.slug, category.id]));

  for (const design of designs) {
    const categoryId = categoryIds.get(design.category);
    if (!categoryId) throw new Error(`Missing category: ${design.category}`);
    const { data: existing, error: lookupError } = await db.from("products").select("id,status,short_description").eq("slug", design.slug).maybeSingle();
    if (lookupError) throw lookupError;
    let productId = existing?.id;
    if (!productId) {
      const { data: created, error } = await db.from("products").insert({
        category_id: categoryId, name: design.design, slug: design.slug, model_name: design.design,
        description: `${design.design} metallic bed, available in black, gold, and ivory / cream.`,
        short_description: "AUTO_IMPORT_PENDING", status: "draft",
      }).select("id").single();
      if (error || !created) throw error ?? new Error(`Could not add ${design.slug}`);
      productId = created.id;
    }

    const { data: primary, error: photoLookupError } = await db.from("product_images").select("id").eq("product_id", productId).eq("is_primary", true).maybeSingle();
    if (photoLookupError) throw photoLookupError;
    if (!primary) {
      const dressed = design.pairs.find((pair) => pair.colour === "black")?.dressed ?? design.pairs[0]?.dressed;
      if (!dressed) throw new Error(`No primary photo for ${design.slug}`);
      const { error } = await db.from("product_images").insert({ product_id: productId, storage_path: dressed.slice(1), image_url: dressed, alt_text: `${design.design} bed, dressed`, is_primary: true });
      if (error) throw error;
    }

    for (const pair of design.pairs) {
      const colour = colours[pair.colour];
      if (!colour) throw new Error(`Unsupported finish: ${pair.colour}`);
      const { data: existingVariant, error: variantLookupError } = await db.from("variants").select("id").eq("product_id", productId).eq("design", design.design).eq("size", "standard").eq("colour", colour).maybeSingle();
      if (variantLookupError) throw variantLookupError;
      let variantId = existingVariant?.id;
      if (!variantId) {
        const { data: created, error } = await db.from("variants").insert({
          product_id: productId, design: design.design, size: "standard", colour,
          sku: `HF-${design.slug}-${pair.colour}`.toUpperCase(), price_ugx: 600000, is_active: true,
        }).select("id").single();
        if (error || !created) throw error ?? new Error(`Could not add ${design.slug} ${colour}`);
        variantId = created.id;
      }
      for (const view of ["frame", "dressed"] as const) {
        const url = pair[view];
        const { data: existingAsset, error: assetLookupError } = await db.from("configurator_assets").select("id").eq("variant_id", variantId).eq("view", view).maybeSingle();
        if (assetLookupError) throw assetLookupError;
        if (!existingAsset) {
          const { error } = await db.from("configurator_assets").insert({
            variant_id: variantId, view, storage_path: url.slice(1), image_url: url,
            alt_text: `${design.design} bed in ${colour}, ${view === "frame" ? "frame only" : "fully dressed"}`,
            match_confirmed: true, is_active: true,
          });
          if (error) throw error;
        }
      }
    }
    if (!existing || (existing.status === "draft" && existing.short_description === "AUTO_IMPORT_PENDING")) {
      const { error } = await db.from("products").update({ status: "published", short_description: null }).eq("id", productId);
      if (error) throw error;
    }
  }

  const { error: optionsError } = await db.from("catalogue_options").update({
    designs: expectedDesigns, colours: Object.values(colours),
  }).eq("id", 1);
  if (optionsError) throw optionsError;
  const { error: archiveError } = await db.from("products").update({ status: "archived" }).in("slug", legacySlugs).eq("status", "published");
  if (archiveError) throw archiveError;
}

export async function syncDatedDesigns(authenticatedClient?: SupabaseClient) {
  if (process.env.NODE_ENV !== "production" || process.env.HOMEFINDS_RUNTIME !== "cpanel" || !designs.length) return;
  const db = createSupabaseAdminClient() ?? authenticatedClient;
  if (!db) return;
  if (!syncPromise) syncPromise = performSync(db).catch((error) => { syncPromise = undefined; throw error; });
  await syncPromise;
}
