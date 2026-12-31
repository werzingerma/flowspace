// File and network previews stay in memory until the user accepts them.
export type Preview = { name: string; text: string };
export const maxBytes = 128 * 1024;

function checkedText(text: string) {
  if (!text.trim()) throw Error('Die Quelle enthält keinen Text.');
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text))
    throw Error('Die Quelle enthält binäre Daten.');
  return text;
}

export async function readDocument(file: File): Promise<Preview> {
  if (!/\.(txt|md)$/i.test(file.name)) throw Error('Wähle eine .txt- oder .md-Datei.');
  if (file.size > maxBytes) throw Error('Die Datei ist größer als 128 KiB.');
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw Error('Bitte die Datei als UTF-8 speichern.');
  }
  return { name: file.name, text: checkedText(text) };
}

export function validRepo(repo: string) {
  return (
    /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_.-]{1,100}$/i.test(repo) &&
    !/\/\.{1,2}$|\.git$/i.test(repo)
  );
}

export async function latestRelease(repo: string, request = fetch): Promise<Preview> {
  if (!validRepo(repo)) throw Error('Öffentliches Repository als Name/Projekt eingeben.');
  const response = await request('https://api.github.com/repos/' + repo + '/releases/latest', {
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10000),
  }).catch(() => {
    throw Error('GitHub ist nicht erreichbar. Prüfe deine Verbindung.');
  });
  if (response.status === 404)
    throw Error('Kein öffentliches Release gefunden. Prüfe das Repository.');
  if ([403, 429].includes(response.status))
    throw Error('GitHub hat den Zugriff begrenzt. Versuche es später erneut.');
  if (!response.ok) throw Error('Abruf bei GitHub fehlgeschlagen (' + response.status + ').');
  const data = await response.json().catch(() => null);
  if (
    !data ||
    typeof data.tag_name !== 'string' ||
    !data.tag_name.trim() ||
    data.draft !== false ||
    data.prerelease !== false ||
    (data.name != null && typeof data.name !== 'string') ||
    (data.body != null && typeof data.body !== 'string')
  )
    throw Error('Keine gültigen Release-Daten erhalten.');
  const tag = data.tag_name;
  const name = repo + ' · ' + tag;
  const title = data.name?.trim();
  const url = 'https://github.com/' + repo + '/releases/tag/' + encodeURIComponent(tag);
  const text = [name, title && title !== tag ? title : '', data.body, url]
    .filter(Boolean)
    .join('\n\n');
  if (new TextEncoder().encode(text).length > maxBytes)
    throw Error('Der Release-Text ist größer als 128 KiB.');
  return { name, text: checkedText(text) };
}
