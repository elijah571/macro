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

function setIosMessage() {
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('#ios-note').hidden = !isAppleMobile;
}

function safeDate(value) {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed);
}

async function loadRelease() {
  const state = $('#release-state');
  const button = $('#download-button');
  try {
    const response = await fetch(releaseManifestUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Release metadata request failed (${response.status}).`);
    const release = await response.json();
    const validUrl = typeof release.downloadUrl === 'string' && /^https:\/\//i.test(release.downloadUrl);
    const available = release.available === true && validUrl;
    if (!available) {
      state.classList.add('is-unavailable');
      state.innerHTML = `<span class="status-dot"></span><span>${release.message || 'The Android download is not available right now.'}</span>`;
      button.setAttribute('aria-disabled', 'true');
      button.href = '#download';
      $('#download-meta').textContent = 'Please check back soon for the first public release.';
      return;
    }

    button.href = release.downloadUrl;
    button.removeAttribute('aria-disabled');
    button.setAttribute('download', 'macro-latest.apk');
    state.classList.add('is-ready');
    state.innerHTML = '<span class="status-dot"></span><span>Latest Android version is ready</span>';
    const parts = [release.version ? `Version ${release.version}` : '', Number.isInteger(release.versionCode) ? `build ${release.versionCode}` : '', formatBytes(release.fileSizeBytes), safeDate(release.releaseDate), release.minimumAndroid].filter(Boolean);
    $('#download-meta').textContent = parts.length ? parts.join(' · ') : 'Latest Macro Android APK';
    if (typeof release.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(release.sha256)) {
      const checksum = $('#download-checksum');
      checksum.hidden = false;
      checksum.textContent = `SHA-256: ${release.sha256}`;
    }
    if (Array.isArray(release.releaseNotes) && release.releaseNotes.length) {
      const notes = document.createElement('details');
      notes.className = 'release-notes';
      const summary = document.createElement('summary');
      summary.textContent = 'What’s new';
      const list = document.createElement('ul');
      release.releaseNotes.forEach((note) => { const item = document.createElement('li'); item.textContent = String(note); list.append(item); });
      notes.append(summary, list); $('#download-meta').after(notes);
    }
  } catch {
    state.classList.add('is-unavailable');
    state.innerHTML = '<span class="status-dot"></span><span>Downloads are temporarily unavailable.</span>';
    button.setAttribute('aria-disabled', 'true');
    $('#download-meta').textContent = 'Please try again later.';
  }
}

async function drawQr() {
  const canvas = $('#download-qr');
  const url = window.location.origin + window.location.pathname;
  $('#qr-url').textContent = new URL(url).host;
  try {
    await QRCode.toCanvas(canvas, url, { width: 188, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#06452b', light: '#ffffff' } });
    $('#qr-loading').hidden = true;
  } catch {
    $('#qr-loading').textContent = 'QR code is unavailable.';
  }
}

$('#year').textContent = new Date().getFullYear();
setIosMessage();
void loadRelease();
void drawQr();
fetch(new URL('./site-config.json', window.location.href), { cache: 'no-store' }).then((response) => response.ok ? response.json() : {}).then((config) => {
  if (typeof config.supportEmail === 'string' && config.supportEmail.includes('@')) {
    const link = $('#contact-link');
    link.href = `mailto:${config.supportEmail}`;
    link.textContent = 'Contact';
  }
}).catch(() => {});

const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
  if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target); }
}), { threshold: 0.12 });
document.querySelectorAll('.section-heading, .feature-card, .steps article, .qr-card').forEach((element) => observer.observe(element));
