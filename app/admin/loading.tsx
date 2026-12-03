export default function AdminLoading() {
  return <div className="admin-editor-loading" role="status" aria-live="polite">
    <header className="admin-editor-loading-header"><span className="admin-editor-loading-brand">Mighty’s Home Finds</span><span>Opening dashboard…</span></header>
    <div className="admin-editor-loading-body"><section className="admin-editor-loading-card"><span className="admin-loading-spinner" aria-hidden="true"/><div><h1>Loading dashboard</h1><p>Getting the latest catalogue and staff information…</p></div></section><div className="admin-editor-loading-skeleton" aria-hidden="true"><span/><span/><span/></div></div>
  </div>;
}
