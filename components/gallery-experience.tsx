"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { MobileNav } from "@/components/mobile-nav";
import { SiteHeader } from "@/components/site-header";
import { categories as sampleCategories } from "@/lib/sample-data";
import { galleryPreview, type GalleryItem } from "@/lib/gallery";

type GalleryCategory = { slug: string; name: string; chipLabel: string; modelHeading: string; image: string; alternateImage: string; alt: string; concept: boolean; href: string; modelIds: string[]; defaultProductId: string };

function GalleryPhoto({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <div className="gallery-image-unavailable"><Images size={28} aria-hidden="true"/><span>Image being updated</span></div>
    : <Image src={src} alt={alt} fill priority={priority} sizes="(max-width: 640px) 92vw, (max-width: 1000px) 48vw, 40vw" onError={() => setFailed(true)}/>;
}

export function GalleryExperience({ items, categories }: { items: GalleryItem[]; categories: GalleryCategory[] }) {
  const [category, setCategory] = useState("all");
  const [colour, setColour] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<"dressed" | "frame">("dressed");
  const preview = galleryPreview(items, 1)[0] ?? items[0];
  const categoryNames = [...new Map(items.map((item) => [item.categorySlug, item.category] as const)).entries()];
  const colours = [...new Set(items.map((item) => item.colour))];
  const filtered = useMemo(() => items.filter((item) => (category === "all" || item.categorySlug === category) && (colour === "all" || item.colour === colour)), [items, category, colour]);
  const selectedIndex = filtered.findIndex((item) => item.id === selectedId);
  const selected = selectedIndex >= 0 ? filtered[selectedIndex] : null;

  useEffect(() => {
    if (!selected) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
      if (event.key === "ArrowLeft") { setSelectedId(filtered[(selectedIndex - 1 + filtered.length) % filtered.length].id); setView("dressed"); }
      if (event.key === "ArrowRight") { setSelectedId(filtered[(selectedIndex + 1) % filtered.length].id); setView("dressed"); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", onKeyDown); };
  }, [selected, selectedIndex, filtered]);

  function openItem(item: GalleryItem) { setView("dressed"); setSelectedId(item.id); }
  function move(direction: -1 | 1) { setSelectedId(filtered[(selectedIndex + direction + filtered.length) % filtered.length].id); setView("dressed"); }

  return <>
    <SiteHeader categories={categories as typeof sampleCategories}/>
    <main className="gallery-page">
      <section className="gallery-hero">
        <div className="gallery-hero-copy"><Link href="/" className="gallery-back"><ArrowLeft size={15}/> Home</Link><span className="gallery-eyebrow">THE HOME FINDS EDIT</span><h1>Beautiful beds,<br/><em>every angle.</em></h1><p>Explore the details that make a room feel like yours. See our metallic bed designs dressed for the bedroom, then take a closer look at the frame.</p><a href="#gallery-collection" className="gallery-hero-link">Explore the gallery <ArrowRight size={17}/></a></div>
        <div className="gallery-hero-art"><GalleryPhoto src={preview?.dressed ?? "/assets/homefinds-bedroom-hero.png"} alt={preview ? `${preview.name} metallic bed in ${preview.colour}` : "A metallic bed in a furnished bedroom"} priority/><span>{preview ? `${preview.name} / ${preview.colour}` : "Mighty’s Home Finds"}</span></div>
      </section>
      <section className="gallery-intro" id="gallery-collection"><div><span className="gallery-eyebrow">A CLOSER LOOK</span><h2>Find a frame you love.</h2><p>Choose a colour, open a photograph, and switch between the styled bed and its frame. Every image is linked to a bed you can explore.</p></div><span className="gallery-count">{filtered.length} {filtered.length === 1 ? "view" : "views"}</span></section>
      <section className="gallery-controls" aria-label="Filter gallery"><div className="gallery-filter-row"><span>Collection</span><div><button type="button" className={category === "all" ? "active" : ""} onClick={() => { setCategory("all"); setSelectedId(null); }}>All beds</button>{categoryNames.map(([slug, name]) => <button type="button" className={category === slug ? "active" : ""} key={slug} onClick={() => { setCategory(slug); setSelectedId(null); }}>{name}</button>)}</div></div><div className="gallery-filter-row"><span>Finish</span><div><button type="button" className={colour === "all" ? "active" : ""} onClick={() => { setColour("all"); setSelectedId(null); }}>All finishes</button>{colours.map((value) => <button type="button" className={colour === value ? "active" : ""} key={value} onClick={() => { setColour(value); setSelectedId(null); }}>{value}</button>)}</div></div></section>
      {filtered.length ? <section className="gallery-grid" aria-label="Bed photographs">{filtered.map((item, index) => <article className="gallery-card" key={item.id}><button type="button" className="gallery-card-image" onClick={() => openItem(item)} aria-label={`View ${item.name} in ${item.colour}`}><GalleryPhoto src={item.dressed} alt={`${item.name} metallic bed in ${item.colour}, dressed in a bedroom`} priority={index < 2}/><span className="gallery-card-view">View photos <ArrowRight size={15}/></span></button><div className="gallery-card-caption"><div><span>{item.category} · {item.colour}</span><h3>{item.name}</h3></div><Link href={item.href} aria-label={`Explore ${item.name}`}>Explore bed <ArrowRight size={15}/></Link></div></article>)}</section> : <div className="gallery-empty">No beds match these filters. <button type="button" onClick={() => { setCategory("all"); setColour("all"); }}>Show all beds</button></div>}
      <section className="gallery-end"><span className="gallery-eyebrow">MAKE IT YOURS</span><h2>Ready to find your bed?</h2><p>Explore colours, choose your size and see the details of each design.</p><Link href={items[0]?.href ?? "/#shop"}>Shop beds <ArrowRight size={17}/></Link></section>
    </main>
    <footer className="site-footer"><Link href="/">Home Finds</Link><span>Metallic beds · Kampala</span><Link href="/#shop">Explore beds</Link></footer>
    <MobileNav/>
    {selected && <div className="gallery-lightbox" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }}><div className="gallery-lightbox-panel" role="dialog" aria-modal="true" aria-label={`${selected.name} photos`}><div className="gallery-lightbox-bar"><span>{selected.name} <small>{selected.colour}</small></span><button type="button" onClick={() => setSelectedId(null)} aria-label="Close gallery"><X size={22}/></button></div><div className="gallery-lightbox-media"><GalleryPhoto key={`${selected.id}-${view}`} src={view === "dressed" ? selected.dressed : selected.frame} alt={`${selected.name} in ${selected.colour}, ${view === "dressed" ? "dressed bed" : "frame only"}`}/><button type="button" className="gallery-lightbox-previous" onClick={() => move(-1)} aria-label="Previous photo"><ChevronLeft size={22}/></button><button type="button" className="gallery-lightbox-next" onClick={() => move(1)} aria-label="Next photo"><ChevronRight size={22}/></button></div><div className="gallery-lightbox-foot"><div className="gallery-view-switch"><button type="button" className={view === "dressed" ? "active" : ""} onClick={() => setView("dressed")}>Dressed bed</button><button type="button" className={view === "frame" ? "active" : ""} onClick={() => setView("frame")}>Frame only</button></div><Link href={selected.href}>Explore this bed <ArrowRight size={16}/></Link></div></div></div>}
  </>;
}
