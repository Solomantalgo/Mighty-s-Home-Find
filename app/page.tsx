import HomePageClient from "./home-page-client";
import { getStorefrontCatalog } from "@/lib/storefront-catalog";
import { getCatalogueOptions } from "@/lib/catalogue-options";
import { InviteSessionHandoff } from "@/app/auth/invite/session-handoff";

// Keep the root HTML fresh across Passenger deployments. Static route output on
// cPanel was being served with an outdated CSS chunk reference after releases.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [catalog, options] = await Promise.all([getStorefrontCatalog(), getCatalogueOptions()]);
  const structuredData = { "@context": "https://schema.org", "@type": "Store", name: "Mighty’s Home Finds", url: "https://mightyhomefinds.com", image: "https://mightyhomefinds.com/assets/homefinds-bedroom-hero.png", telephone: "+256778896804", address: { "@type": "PostalAddress", addressLocality: "Kampala", addressCountry: "UG" }, currenciesAccepted: "UGX" };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}/><InviteSessionHandoff quiet/><HomePageClient products={catalog.products} categories={catalog.categories} managed={catalog.managed} sharedSizes={options.sizes} /></>;
}
