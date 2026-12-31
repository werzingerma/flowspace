import { validDuration, validPlace } from './calendar.ts';
import { validRecipient } from './mail.ts';
import { validRepo } from './sources.ts';
import { webUrl } from './links.ts';

type App = {
  name: string;
  description: string;
  group: 'personal' | 'development';
};

export const apps = {
  notes: {
    name: 'Notizen',
    description: 'Sammle und bearbeite Text im Durchlauf.',
    group: 'personal',
  },
  browser: {
    name: 'Web-Apps',
    description: 'Öffne Kalender, Intranet oder andere Seiten per Link.',
    group: 'personal',
  },
  clipboard: {
    name: 'Zwischenablage',
    description: 'Übertrage Text in andere Apps.',
    group: 'personal',
  },
  files: {
    name: 'Dateien',
    description: 'Lies lokale Textdateien ein oder sichere Ergebnisse als Markdown und Text.',
    group: 'personal',
  },
  calendar: {
    name: 'Kalender',
    description: 'Bereite Termine für deine Kalender-App vor.',
    group: 'personal',
  },
  mail: {
    name: 'E-Mail',
    description: 'Öffne einen Entwurf mit deinem Text in der Mail-App.',
    group: 'personal',
  },
  flowspace: {
    name: 'Flowspace',
    description: 'Plane manuelle Aufgaben und prüfe Texte vor der Weitergabe.',
    group: 'personal',
  },
  github: {
    name: 'GitHub',
    description: 'Hole die neuesten Release-Notizen eines öffentlichen Projekts.',
    group: 'development',
  },
  git: {
    name: 'Git',
    description: 'Bereite Branches, Prüfungen und Commits vor.',
    group: 'development',
  },
  editor: {
    name: 'VS Code & IntelliJ IDEA',
    description: 'Öffne Repositories im gewählten Editor.',
    group: 'development',
  },
  timebook: {
    name: 'Zeiterfassung',
    description: 'Erstelle Tagesentwürfe aus lokalen Git-Commits.',
    group: 'development',
  },
} as const satisfies Record<string, App>;
export type AppId = keyof typeof apps;
export const appIds = Object.keys(apps) as AppId[];

export const fields = {
  minutes: {
    label: 'Dauer in Minuten',
    placeholder: '30',
    initial: '30',
    error: 'Ganze Minuten von 1 bis 1440 angeben.',
    hint: 'Beginn und Dauer kannst du im Durchlauf anpassen.',
    valid: validDuration,
  },
  place: {
    label: 'Ort (optional)',
    placeholder: 'Raum oder Videolink',
    initial: '',
    error: 'Bitte einen einzeiligen Ort eingeben.',
    hint: 'Wird in der Kalenderdatei gespeichert.',
    valid: validPlace,
  },
  recipient: {
    label: 'Empfänger (optional)',
    placeholder: 'team@example.org',
    initial: '',
    error: 'Eine einzelne E-Mail-Adresse eingeben oder das Feld leer lassen.',
    hint: 'Du kannst den Empfänger auch erst im Durchlauf wählen.',
    valid: validRecipient,
  },
  subject: {
    label: 'Betreff (optional)',
    placeholder: 'Titel des Durchlaufs',
    initial: '',
    error: 'Bitte einen einzeiligen Betreff eingeben.',
    hint: 'Leer lassen, um den Titel des Durchlaufs zu verwenden.',
    valid: (text: string) => !text || (!!text.trim() && !/\p{Cc}/u.test(text)),
  },
  repository: {
    label: 'GitHub-Repository (optional)',
    placeholder: 'cli/cli',
    initial: '',
    error: 'Verwende Name/Projekt ohne Link oder Zugangsdaten.',
    hint: 'Leer lassen, um das Projekt erst beim Abruf zu wählen.',
    valid: (text: string) => !text || validRepo(text),
  },
  pattern: {
    label: 'Textvorlage',
    placeholder: 'Agenda für {{titel}}',
    initial: '# {{titel}}\n\n{{notizen}}',
    error: 'Gib Text ein. Nutze {{titel}} und höchstens einmal {{text}} oder {{notizen}}.',
    hint: '{{titel}} steht für den Titel, {{text}} oder {{notizen}} für die Textquelle. Ohne Platzhalter für die Quelle wird die Vorlage angehängt.',
    valid: (text: string) =>
      !!text.trim() &&
      !/\{\{|\}\}/.test(text.replaceAll('{{titel}}', '').replace(/{{(notizen|text)}}/, '')),
  },
  filename: {
    label: 'Dateiname',
    placeholder: 'Notizen.md',
    initial: 'Notizen.md',
    hint: 'Dateiname mit .md oder .txt, ohne Ordner.',
    error: 'Einfachen Dateinamen mit .md oder .txt eingeben.',
    valid: (text: string) =>
      text.trim() === text &&
      !!text.split('.')[0].trim() &&
      /\.(md|txt)$/i.test(text) &&
      !/[\p{Cc}\/\\:*?"<>|]/u.test(text) &&
      !/^(con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³])\s*\./i.test(text),
  },
  url: {
    hint: 'Verwende einen HTTPS-Link ohne geheime Schlüssel.',
    label: 'Web-Adresse',
    placeholder: 'https://…',
    initial: '',
    error: 'HTTPS-Link ohne Zugangsdaten eingeben.',
    valid: (text: string) => !!webUrl(text),
  },
};
export type Field = keyof typeof fields;

// Describes the actual target of a confirmed action, including browser fallbacks.
// Native permissions are independently enforced by the desktop commands.
export const access = {
  session: { label: 'Nur dieser Durchlauf', simulated: false },
  link: { label: 'Link im Browser öffnen', simulated: false },
  clipboard: { label: 'Zwischenablage ersetzen', simulated: false },
  readFile: { label: 'Ausgewählte Datei lokal lesen', simulated: false },
  github: { label: 'Projektname an api.github.com senden', simulated: false },
  mail: { label: 'Entwurf an Mail-App übergeben', simulated: false },
  file: { label: 'Neue Datei im Speicherdialog', simulated: false },
  readGit: { label: 'Freigegebene Repositories lesen', simulated: true },
  writeGit: { label: 'Lokalen Branch anlegen und aktivieren', simulated: true },
  launchEditor: { label: 'Editor mit freigegebenen Ordnern starten', simulated: true },
  review: { label: 'Vorhandene Git-Prüfung abgleichen', simulated: false },
};

export function simulatedInBrowser(kind: StepKind) {
  return access[actions[kind].access].simulated;
}

export function accessLabel(kind: StepKind, desktop: boolean) {
  if (!desktop && simulatedInBrowser(kind)) return 'Simulation im Browser';
  if (!desktop && (kind === 'export' || kind === 'calendar')) return 'Browser-Download';
  if (!desktop && kind === 'review') return access.session.label;
  return access[actions[kind].access].label;
}

type Action = {
  panel?: 'calendar' | 'mail' | 'source' | 'approval' | 'report';
  textInput?: boolean;
  textOutput?: string;
  access: keyof typeof access;
  app: AppId;
  label: string;
  button: string;
  input: string;
  output: string;
  description: string;
  context: 'personal' | 'task' | 'repository';
  fields: Field[];
};

// Persist only the stable action key and its configuration. UI and execution
// resolve the contract from this registry, including for older snapshots.
const definitions = {
  write: {
    textOutput: 'Notizen',
    access: 'session',
    app: 'notes',
    label: 'Notizen erfassen',
    button: 'Notizen übernehmen',
    input: 'Dein Text',
    output: 'Notizen im Durchlauf',
    description:
      'Ergänze deine Notizen im Workspace. Sie bleiben für die nächsten Schritte erhalten.',
    context: 'personal',
    fields: [],
  },
  format: {
    textInput: true,
    textOutput: 'Formatierter Text',
    access: 'session',
    app: 'notes',
    label: 'Textvorlage anwenden',
    button: 'Vorschau übernehmen',
    input: 'Vorlage, Titel und Notizen',
    output: 'Formatierte Notizen',
    description:
      'Prüfe den neuen Text. Erst mit deiner Bestätigung wird er in die Notizen übernommen.',
    context: 'personal',
    fields: ['pattern'],
  },
  calendar: {
    panel: 'calendar',
    textInput: true,
    access: 'file',
    app: 'calendar',
    label: 'Termin erstellen',
    button: 'Termin speichern',
    input: 'Titel, Beginn, Dauer und Beschreibung',
    output: 'Kalenderdatei (.ics)',
    description:
      'Plane einen Termin in deiner Zeitzone. Öffne die gespeicherte Datei in deiner Kalender-App. Es werden keine Einladungen verschickt.',
    context: 'personal',
    fields: ['minutes', 'place'],
  },
  mail: {
    panel: 'mail',
    textInput: true,
    access: 'mail',
    app: 'mail',
    label: 'E-Mail vorbereiten',
    button: 'Mail-App öffnen',
    input: 'Text, Betreff und optionaler Empfänger',
    output: 'Entwurf in deiner Mail-App',
    description:
      'Prüfe die Nachricht vor der Übergabe. Für lange Texte kannst du die Kopierfunktion verwenden. Flowspace versendet keine E-Mails.',
    context: 'personal',
    fields: ['recipient', 'subject'],
  },
  import: {
    panel: 'source',
    textOutput: 'Dateiinhalt',
    access: 'readFile',
    app: 'files',
    label: 'Textdatei einlesen',
    button: 'Datei auswählen',
    input: 'Eine .txt- oder .md-Datei',
    output: 'Text als Schrittergebnis',
    description:
      'Prüfe den Inhalt einer lokalen Datei. Erst nach deiner Bestätigung wird der Text im Durchlauf gespeichert.',
    context: 'personal',
    fields: [],
  },
  release: {
    panel: 'source',
    textOutput: 'Release-Notizen',
    access: 'github',
    app: 'github',
    label: 'GitHub-Release abrufen',
    button: 'Release abrufen',
    input: 'Öffentliches GitHub-Repository',
    output: 'Version, Release-Notizen und Link',
    description:
      'Ruft das letzte stabile Release direkt von GitHub ab. Übernimm den Text nach deiner Prüfung.',
    context: 'personal',
    fields: ['repository'],
  },
  export: {
    textInput: true,
    access: 'file',
    app: 'files',
    label: 'Notizen exportieren',
    button: 'Als Datei speichern',
    input: 'Notizen und Dateiname',
    output: 'Text- oder Markdown-Datei',
    description: 'Speichert den ausgewählten Text als neue Datei. Wähle den Speicherort im Dialog.',
    context: 'personal',
    fields: ['filename'],
  },
  approve: {
    panel: 'approval',
    textInput: true,
    textOutput: 'Freigegebener Text',
    access: 'session',
    app: 'flowspace',
    label: 'Text freigeben',
    button: 'Freigeben',
    input: 'Text zur Prüfung',
    output: 'Freigegebene Fassung',
    description:
      'Prüfe den Text oder überarbeite ihn. Erst deine Freigabe schaltet den nächsten Schritt frei.',
    context: 'personal',
    fields: [],
  },
  manual: {
    access: 'session',
    app: 'flowspace',
    label: 'Manueller Schritt',
    button: 'Weiter im Workflow',
    input: 'Deine Bestätigung',
    output: 'Eintrag im Verlauf',
    description: 'Bestätige diesen Schritt, wenn du fertig bist.',
    context: 'personal',
    fields: [],
  },
  copy: {
    textInput: true,
    access: 'clipboard',
    app: 'clipboard',
    label: 'Notizen kopieren',
    button: 'In Zwischenablage kopieren',
    input: 'Ausgewählter Text',
    output: 'Text in der Zwischenablage',
    description:
      'Ersetzt den Inhalt der Zwischenablage durch den ausgewählten Text. Füge sie danach in eine andere App ein.',
    context: 'personal',
    fields: [],
  },
  web: {
    access: 'link',
    app: 'browser',
    label: 'Web-App öffnen',
    button: 'Im Browser öffnen',
    input: 'HTTPS-Link',
    output: 'Aufruf im Standardbrowser',
    description: 'Öffnet nur den Link. In der Web-App arbeitest du selbst weiter.',
    context: 'personal',
    fields: ['url'],
  },
  report: {
    panel: 'report',
    textOutput: 'Tagesentwürfe',
    access: 'readGit',
    app: 'timebook',
    label: 'Tagesbericht aus Git',
    button: 'In Notizen übernehmen',
    input: 'Repos und Zeitraum',
    output: 'Ergänzte Notizen',
    description:
      'Wähle Zeitraum und Repositories aus. Übernimm die bearbeiteten Tagesentwürfe in deine Notizen.',
    context: 'personal',
    fields: [],
  },
  prepare: {
    access: 'writeGit',
    app: 'git',
    label: 'Branch erstellen',
    button: 'Branch erstellen',
    input: 'Repos und Zielbranch',
    output: 'Aktiver lokaler Branch',
    description:
      'Prüfe die Basis pro Repo. Erst nach deiner Bestätigung wird der Branch erstellt oder der aktive Zielbranch weiterverwendet.',
    context: 'repository',
    fields: [],
  },
  editor: {
    access: 'launchEditor',
    app: 'editor',
    label: 'IDE öffnen',
    button: 'IDE öffnen',
    input: 'Repos, Branch und Editor',
    output: 'Editorstart',
    description: 'Startet den gewählten Editor für die ausgewählten Ordner.',
    context: 'repository',
    fields: [],
  },
  check: {
    access: 'readGit',
    app: 'git',
    label: 'Git-Diffs prüfen',
    button: 'Diffs prüfen',
    input: 'Lokale Änderungen',
    output: 'Prüfstatus pro Repo',
    description:
      'git diff --check für Index und Arbeitsverzeichnis. Unversionierte Dateien und CI-Prüfungen sind ausgenommen.',
    context: 'repository',
    fields: [],
  },
  review: {
    textOutput: 'Commit-Vorschlag',
    access: 'review',
    app: 'git',
    label: 'Commit vorbereiten',
    button: 'Abschließen',
    input: 'Aufgabentitel',
    output: 'Editierbarer Commit-Vorschlag',
    description: 'Text anpassen und in Git übernehmen. Commit und Push erfolgen manuell.',
    context: 'task',
    fields: [],
  },
} satisfies Record<string, Action>;

export type StepKind = keyof typeof definitions;
export const actions: Record<StepKind, Action> = definitions;
export const kinds = Object.keys(actions) as StepKind[];

// Search the same way in the catalog, builder and template gallery.
export function matchesSearch(query: string, ...values: string[]) {
  const normalize = (text: string) => text.toLocaleLowerCase('de').replace(/[-\s]/g, '');
  return normalize(values.join(' ')).includes(normalize(query));
}
export type Step = {
  id?: string;
  source?: string;
  automatic?: true;
  kind: StepKind;
  label: string;
} & Partial<Record<Field, string>>;

export function createStep(kind: StepKind): Step {
  const action = actions[kind];
  const step: Step = { kind, label: action.label };
  for (const key of action.fields) step[key] = fields[key].initial;
  return step;
}

// Drafts may be incomplete while the user is typing. Validation narrows each
// action to a step with all the configuration fields its handler needs.
type ConfiguredStep = {
  [K in StepKind]: Step & { kind: K } & Record<(typeof definitions)[K]['fields'][number], string>;
}[StepKind];

export function validStep(value: unknown): value is ConfiguredStep {
  if (!value || typeof value !== 'object') return false;
  const step = value as Step;
  if (
    typeof step.kind !== 'string' ||
    !Object.hasOwn(actions, step.kind) ||
    (step.automatic !== undefined && (step.automatic !== true || step.kind !== 'format')) ||
    typeof step.label !== 'string' ||
    !step.label.trim()
  )
    return false;
  return actions[step.kind].fields.every((key) => {
    const text = step[key];
    return typeof text === 'string' && fields[key].valid(text);
  });
}

export function actionDescription(kind: StepKind, desktop: boolean) {
  if (kind === 'export' && !desktop)
    return 'Fordert einen Download des ausgewählten Textes im Browser an.';
  return actions[kind].description;
}
