import { invoke } from '@tauri-apps/api/core';
import { desktop } from './adapters.ts';

export type Mail = { recipient: string; subject: string; body: string };

// A single optional address. Leave it empty to choose recipients in the client.
export function validRecipient(value: string) {
  if (!value) return true;
  const [local, domain, ...rest] = value.split('@');
  return (
    value.length <= 254 &&
    !rest.length &&
    /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*$/i.test(local) &&
    !!domain &&
    domain.includes('.') &&
    domain.split('.').every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))
  );
}

export function mailLink({ recipient, subject, body }: Mail) {
  if (!validRecipient(recipient))
    throw Error('Eine einzelne E-Mail-Adresse eingeben oder das Feld leer lassen.');
  if (!subject.trim() || /\p{Cc}/u.test(subject))
    throw Error('Bitte einen einzeiligen Betreff eingeben.');
  if (!body.trim() || body.includes('\0')) throw Error('Bitte einen Nachrichtentext angeben.');
  const params = new URLSearchParams({ subject, body: body.replace(/\r\n?|\n/g, '\r\n') });
  const link =
    'mailto:' + recipient.replaceAll('+', '%2B') + '?' + params.toString().replaceAll('+', '%20');
  if (link.length > 2000)
    throw Error('Der Text ist zu lang für einen E-Mail-Link. Kopiere ihn in deine Mail-App.');
  return link;
}

export async function composeMail(draft: Mail) {
  const link = mailLink(draft);
  if (desktop) await invoke('compose_mail', draft);
  else window.location.href = link;
}
