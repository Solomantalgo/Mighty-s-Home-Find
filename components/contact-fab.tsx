"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, Phone, X } from "lucide-react";
import { checkoutConfig, whatsappLink } from "@/lib/checkout-config";

export function ContactFab() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  if (pathname?.startsWith("/admin") || pathname?.startsWith("/auth")) return null;

  return (
    <div className={`contact-fab${open ? " is-open" : ""}`}>
      <div className="contact-fab-options" id="contact-fab-options" aria-hidden={!open}>
        <a href={whatsappLink("Hello Home Finds, I would like to ask about a bed.")} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
          <MessageCircle size={19} aria-hidden="true"/><span>WhatsApp</span>
        </a>
        <a href={`tel:+${checkoutConfig.whatsappNumber}`} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
          <Phone size={18} aria-hidden="true"/><span>Call us</span>
        </a>
      </div>
      <button type="button" className="contact-fab-toggle" aria-label={open ? "Close contact options" : "Contact Home Finds"} aria-expanded={open} aria-controls="contact-fab-options" onClick={() => setOpen((value) => !value)}>
        {open ? <X size={24} aria-hidden="true"/> : <MessageCircle size={25} aria-hidden="true"/>}
      </button>
    </div>
  );
}
