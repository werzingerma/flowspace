import { invoke, isTauri } from '@tauri-apps/api/core';

export type WebLink = { name: string; url: string };

export function webUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password)
      return url.href;
  } catch {
    // Invalid while typing.
  }
}

export async function openLink(value: string) {
  const url = webUrl(value);
  if (!url) throw Error('Bitte eine HTTPS-Adresse ohne Zugangsdaten angeben.');
  if (isTauri()) await invoke('open_link', { url });
  else window.open(url, '_blank', 'noopener,noreferrer');
}
