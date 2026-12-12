import { Package, Image as ImageIcon, ClipboardCheck } from "lucide-react";

export default function Loading() {
  return <div className="admin-editor-loading" role="status" aria-live="polite">
    <header className="admin-editor-loading-header"><span className="admin-editor-loading-brand">Mighty’s Home Finds</span><span>Preparing listing…</span></header>
    <div className="admin-editor-loading-body">
      <nav className="admin-editor-loading-steps" aria-label="Listing steps"><span><Package size={17}/> Details</span><span><ImageIcon size={17}/> Images</span><span><ClipboardCheck size={17}/> Review &amp; publish</span></nav>
      <section className="admin-editor-loading-card"><span className="admin-loading-spinner" aria-hidden="true"/><div><h1>Opening your listing</h1><p>Loading product details and image sets…</p></div></section>
      <div className="admin-editor-loading-skeleton" aria-hidden="true"><span/><span/><span/></div>
    </div>
  </div>;
}
