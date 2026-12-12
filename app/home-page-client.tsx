"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Heart,
  Headset,
  ShieldCheck,
  Tag,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { MobileNav } from "@/components/mobile-nav";
import { SiteHeader } from "@/components/site-header";
import {
  benefits,
  categories,
  formatUGX,
  products,
  bedMeasurements,
  type BedProduct,
} from "@/lib/sample-data";
import { buildGalleryItems, galleryPreview } from "@/lib/gallery";

type HomeCategory = { slug: string; name: string; chipLabel: string; modelHeading: string; image: string; alternateImage: string; alt: string; concept: boolean; href: string; modelIds: string[]; defaultProductId: string };

const icons = [Truck, ShieldCheck, Tag, Headset];

export default function HomePage({ products: productItems = products, categories: categoryItems = categories, managed = false, sharedSizes = bedMeasurements }: { products?: BedProduct[]; categories?: HomeCategory[]; managed?: boolean; sharedSizes?: readonly { id: string; label: string; price: number }[] }) {
  const [wishlisted, setWishlisted] = useState<string[]>([]);
  const galleryItems = galleryPreview(buildGalleryItems(productItems));
  function toggleWish(id: string) {
    setWishlisted((old) =>
      old.includes(id) ? old.filter((item) => item !== id) : [...old, id],
    );
  }

  return (
    <>
      <SiteHeader categories={categoryItems as typeof categories} />
      <main>
        <section className="home-hero">
          <Image
            src="/assets/homefinds-bedroom-hero.png"
            alt="Warm bedroom with a dark metallic bed"
            fill
            priority
            loading="eager"
            sizes="100vw"
            className="hero-background"
          />
          <div className="hero-shade" />
          <div className="home-hero-copy">
            <span className="hero-eyebrow">
              METALLIC BEDS FOR HOMES &amp; BUSINESSES
            </span>
            <h1>
              Sleep better.
              <br />
              Live beautifully.
            </h1>
            <p>
              Durable, stylish metallic beds for homes, hostels, hotels and
              institutions.
            </p>
            <div className="hero-buttons">
              <Link
                className="button gold-button"
                href={productItems[0] ? `/products/${productItems[0].slug}?category=${productItems[0].categorySlug}` : "#shop"}
              >
                Shop Beds <ArrowRight size={17} />
              </Link>
              <Link className="button ghost-button" href="#shop">
                Explore Collections
              </Link>
            </div>
          </div>
          <div className="hero-dots" aria-hidden="true">
            <i className="active" />
            <i />
            <i />
          </div>
        </section>
        <section className="benefits-strip" aria-label="HomeFinds benefits">
          {benefits.map((item, i) => {
            const Icon = icons[i];
            return (
              <div className="benefit" key={item.title}>
                <Icon size={24} strokeWidth={1.7} />
                <span>
                  <b>{item.title}</b>
                  <small>{item.detail}</small>
                </span>
              </div>
            );
          })}
        </section>
        <section className="content-section category-section" id="shop">
          <div className="section-title">
            <h2>Shop by Category</h2>
            <Link href="#shop">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="category-list">
            {categoryItems.map((category) => (
              <Link
                className="category-tile"
                key={category.name}
                href={category.href}
              >
                <div className="category-photo">
                  <Image
                    src={category.image}
                    alt={category.alt}
                    className="category-main-image"
                    fill
                    sizes="(max-width: 650px) 48vw, 25vw"
                  />
                  <Image
                    src={category.alternateImage}
                    alt=""
                    aria-hidden="true"
                    className="category-alternate-image"
                    fill
                    sizes="(max-width: 650px) 48vw, 25vw"
                  />
                  {category.slug === "triple-beds" && (
                    <span className="category-concept-badge">Concept imagery</span>
                  )}
                </div>
                <span>
                  {category.name}
                  <ArrowRight size={16} />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section className="content-section featured-section" id="products">
          <div className="section-title">
            <h2>Featured Beds</h2>
            <Link href={productItems[0] ? `/products/${productItems[0].slug}?category=${categoryItems.find((category) => category.slug === productItems[0].categorySlug)?.slug ?? ""}` : "#shop"}>
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="featured-row">
            {productItems.length === 0 && <p role="status">The bed catalogue is being updated. Please contact us for current designs and availability.</p>}
            {productItems.map((product) => {
              const category = categoryItems.find(
                (item) => item.name === product.category,
              );
              const href = `/products/${product.slug}?category=${category?.slug ?? "king-beds"}`;
              return (
                <article className="featured-card" key={product.id}>
                  <Link className="featured-photo" href={href}>
                    <Image
                      src={product.image}
                      alt={product.alt}
                      fill
                      sizes="(max-width: 650px) 44vw, 240px"
                    />
                    {!managed && <span className="sample-pill">Sample</span>}
                  </Link>
                  <button
                    className={`wishlist-button ${wishlisted.includes(product.id) ? "liked" : ""}`}
                    onClick={() => toggleWish(product.id)}
                    aria-label={
                      wishlisted.includes(product.id)
                        ? "Remove from wishlist"
                        : "Add to wishlist"
                    }
                  >
                    <Heart
                      size={19}
                      fill={
                        wishlisted.includes(product.id)
                          ? "currentColor"
                          : "none"
                      }
                    />
                  </button>
                  <div className="featured-info">
                    <Link href={href}>
                      <h3>{product.name}</h3>
                    </Link>
                    <strong>{`From ${formatUGX(Math.min(...sharedSizes.map((size) => size.price)))}`}</strong>
                    {!managed && <span className="rating">
                      <b>&#9733;</b> {product.rating}{" "}
                      <small>({product.reviews})</small>
                    </span>}
                    <Link className="add-button" href={href}>
                      Choose options <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        {galleryItems.length > 0 && <section className="home-gallery-gateway" aria-labelledby="home-gallery-title">
          <div className="home-gallery-copy"><span className="gallery-eyebrow">THE BED GALLERY</span><h2 id="home-gallery-title">A closer look at<br/><em>beautiful living.</em></h2><p>See the frames, colours and room styling behind our bed designs.</p><Link href="/gallery">Explore the gallery <ArrowRight size={17}/></Link></div>
          <div className="home-gallery-photos">{galleryItems.map((item) => <Link key={item.id} href="/gallery" aria-label={`See ${item.name} in the gallery`}><Image src={item.dressed} alt={`${item.name} metallic bed in ${item.colour}`} fill sizes="(max-width: 700px) 44vw, 22vw"/><span>{item.name} <small>{item.colour}</small></span></Link>)}</div>
        </section>}
        <section className="business-feature" id="business">
          <Image
            src="/assets/homefinds-bedroom-hero.png"
            alt="Bedroom ready to furnish"
            fill
            sizes="100vw"
          />
          <div className="business-shade" />
          <div className="business-copy">
            <span>FOR BUSINESS BUYERS</span>
            <h2>
              Furnish Hostels,
              <br />
              Hotels &amp; Institutions
            </h2>
            <p>Bulk orders and planning for business buyers.</p>
            <Link
              className="button gold-button"
              href="https://wa.me/256778896804?text=Hello%20Home%20Finds%2C%20I%27d%20like%20to%20ask%20about%20a%20business%20bed%20order."
              target="_blank"
              rel="noreferrer"
            >
              Get a Business Quote <ArrowRight size={15} />
            </Link>
          </div>
        </section>
        {!managed && <div className="prototype-note">
          Visual prototype &middot; Sample prices, ratings and delivery details are
          illustrative.
        </div>}
      </main>
      <footer className="site-footer">
        <Link href="/">Home Finds</Link>
        <span>Metallic beds &middot; Kampala</span>
        <span>Metallic bed designs and sizes</span>
      </footer>
      <MobileNav />
    </>
  );
}


