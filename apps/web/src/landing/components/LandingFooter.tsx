export function LandingFooter() {
  return (
    <footer className="ly-footer">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img src="/logo.png" alt="Lyra" width={24} height={24} />
        <span style={{ fontWeight: 600, color: '#1c1410' }}>Lyra</span>
        <span style={{ marginLeft: 8 }}>© {new Date().getFullYear()}</span>
      </div>
      <div className="ly-footer-links">
        <a href="#product">Product</a>
        <a href="#story">How it works</a>
        <a href="#models">Models</a>
        <a href="#docs">Docs</a>
        <a href="https://github.com" target="_blank" rel="noreferrer">GitHub</a>
      </div>
    </footer>
  );
}
