import '@fontsource/dm-serif-display/400.css';
import { QRCodeCanvas } from 'qrcode.react';

export const playUrl = () => `${window.location.origin}/play`;

// QR that guests scan with their phone camera to enter the games (/play).
export function ScanToPlayQr({ size = 180, className = '' }) {
  return <div className={`scan-to-play-qr ${className}`}>
    <QRCodeCanvas value={playUrl()} size={size} level="H" includeMargin imageSettings={{ src: '/invitation/logo-25th.webp', height: Math.round(size * 0.16), width: Math.round(size * 0.28), excavate: true }} />
  </div>;
}

// Printable poster for the venue (standing banner / table card).
export function ScanToPlayPoster() {
  return <main className="scan-poster">
    <img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="scan-poster-logo" />
    <p className="scan-poster-eyebrow">Anniversary Experience</p>
    <h1 className="scan-poster-title">Scan to play</h1>
    <p className="scan-poster-games">❓ Quiz Battle · 🦀 Seafood Hunter</p>
    <ScanToPlayQr size={360} className="is-poster" />
    <ol className="scan-poster-steps">
      <li>Open your invitation link on your phone</li>
      <li>Check in at the registration desk</li>
      <li>Scan this code with your phone camera</li>
    </ol>
    <button type="button" className="scan-poster-print" onClick={() => window.print()}>Print this poster</button>
  </main>;
}
