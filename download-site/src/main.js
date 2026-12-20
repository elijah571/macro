import QRCode from 'qrcode';
import './style.css';

const $ = (selector) => document.querySelector(selector);
const downloadBaseUrl = import.meta.env.VITE_DOWNLOAD_BASE_URL?.replace(/\/+$/, '');
const releaseManifestUrl = downloadBaseUrl
  ? `${downloadBaseUrl}/release.json`
  : new URL('./release.json', window.location.href).toString();

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
};

async function drawQr(url) {
  const canvas = $('#download-qr');
  try {
    await QRCode.toCanvas(canvas, url, {
      width: 288,
      margin: 1,
      errorCorrectionLevel: 'Q',
      color: { dark: '#326B4B', light: '#FFFFFF' },
    });
    $('#qr-url').textContent = new URL(url).host;
  } catch {
    $('#qr-url').textContent = 'QR code unavailable';
  }
}

async function loadRelease() {
  const state = $('#release-state');
  const button = $('#download-button');
  try {
    const response = await fetch(releaseManifestUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error('Release metadata is unavailable.');
    const release = await response.json();
    const validUrl = typeof release.downloadUrl === 'string' && /^https:\/\//i.test(release.downloadUrl);
    if (release.available !== true || !validUrl) {
      state.classList.add('is-unavailable');
      state.textContent = typeof release.message === 'string' ? release.message : 'The Android download is not available right now.';
      button.setAttribute('aria-disabled', 'true');
      $('#download-meta').textContent = 'Please check back soon for the first public release.';
      await drawQr(window.location.href);
      return;
    }

    button.href = release.downloadUrl;
    button.removeAttribute('aria-disabled');
    state.classList.add('is-ready');
    state.textContent = 'Latest Android version is ready';
    const metadata = [
      release.version ? `Version ${release.version}` : '',
      Number.isInteger(release.versionCode) ? `build ${release.versionCode}` : '',
      formatBytes(release.fileSizeBytes),
    ].filter(Boolean);
    $('#download-meta').textContent = metadata.length ? metadata.join(' · ') : 'Latest Macro Android APK';

    if (typeof release.sha256 === 'string' && /^[a-f\d]{64}$/i.test(release.sha256)) {
      $('#download-checksum').textContent = `SHA-256: ${release.sha256}`;
      $('#download-checksum').hidden = false;
    }
    await drawQr(release.downloadUrl);
  } catch {
    state.classList.add('is-unavailable');
    state.textContent = 'Downloads are temporarily unavailable.';
    button.setAttribute('aria-disabled', 'true');
    $('#download-meta').textContent = 'Please try again later.';
    await drawQr(window.location.href);
  }
}

$('#year').textContent = new Date().getFullYear();
void loadRelease();

fetch(new URL('./site-config.json', window.location.href), { cache: 'no-store' })
  .then((response) => response.ok ? response.json() : {})
  .then((config) => {
    if (typeof config.supportEmail === 'string' && config.supportEmail.includes('@')) {
      const link = $('#contact-link');
      link.href = `mailto:${config.supportEmail}`;
      link.textContent = 'Contact';
    }
  })
  .catch(() => {});
