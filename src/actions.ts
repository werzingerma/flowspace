import { webUrl } from './links.ts';

type App = {
  name: string;
  description: string;
  group: 'personal' | 'development';
  preview: 'live' | 'simulated';
};

export const apps = {
  notes: {
    name: 'Notizen',
    description: 'Sammle und bearbeite Text im Durchlauf.',
    group: 'personal',
    preview: 'live',
  },
  browser: {
    name: 'Web-Apps',
    description: 'Öffne Kalender, Intranet oder andere Seiten per Link.',
    group: 'personal',
    preview: 'live',
  },
  clipboard: {
    name: 'Zwischenablage',
    description: 'Übertrage Text in andere Apps.',
    group: 'personal',
    preview: 'live',
  },
  files: {
    name: 'Dateien',
    description: 'Sichere deine Notizen als Markdown oder Textdatei.',
    group: 'personal',
    preview: 'live',
  },
  flowspace: {
    name: 'Flowspace',
    description: 'Plane eine Pause für eine manuelle Aufgabe ein.',
    group: 'personal',
    preview: 'live',
  },
  git: {
    name: 'Git',
    description: 'Bereite Branches, Prüfungen und Commits vor.',
    group: 'development',
    preview: 'simulated',
  },
  editor: {
    name: 'VS Code & IntelliJ IDEA',
    description: 'Öffne Repositories im gewählten Editor.',
    group: 'development',
    preview: 'simulated',
  },
  timebook: {
    name: 'Zeiterfassung',
    description: 'Erstelle Tagesentwürfe aus lokalen Git-Commits.',
    group: 'development',
    preview: 'simulated',
  },
} as const satisfies Record<string, App>;
export type AppId = keyof typeof apps;
export const appIds = Object.keys(apps) as AppId[];

export const fields = {
  pattern: {
    label: 'Textvorlage',
    placeholder: 'Agenda für {{titel}}',
    initial: '# {{titel}}\n\n{{notizen}}',
    error: 'Gib Text ein. Erlaubt sind {{titel}} und einmal {{notizen}}.',
    hint: 'Nutze {{titel}} und {{notizen}}. Ohne {{notizen}} wird der Text angehängt.',
    valid: (text: string) =>
      !!text.trim() &&
      !/\{\{|\}\}/.test(text.replaceAll('{{titel}}', '').replace('{{notizen}}', '')),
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
    hint: 'Öffnet einen HTTPS-Link ohne gespeicherte Anmeldedaten.',
    label: 'Web-Adresse',
    placeholder: 'https://…',
    initial: '',
    error: 'HTTPS-Link ohne Zugangsdaten eingeben.',
    valid: (text: string) => !!webUrl(text),
  },
};
export type Field = keyof typeof fields;

type Action = {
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
  export: {
    app: 'files',
    label: 'Notizen exportieren',
    button: 'Als Datei speichern',
    input: 'Notizen und Dateiname',
    output: 'Text- oder Markdown-Datei',
    description: 'Speichert die aktuellen Notizen als neue Datei. Wähle den Speicherort im Dialog.',
    context: 'personal',
    fields: ['filename'],
  },
  manual: {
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
    app: 'clipboard',
    label: 'Notizen kopieren',
    button: 'In Zwischenablage kopieren',
    input: 'Aktuelle Notizen',
    output: 'Text in der Zwischenablage',
    description:
      'Ersetzt den Inhalt der Zwischenablage durch deine Notizen. Füge sie danach in eine andere App ein.',
    context: 'personal',
    fields: [],
  },
  web: {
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
export type Step = { kind: StepKind; label: string } & Partial<Record<Field, string>>;

export function createStep(kind: StepKind): Step {
  const action = actions[kind];
  const step: Step = { kind, label: action.label };
  for (const key of action.fields) step[key] = fields[key].initial;
  return step;
}

export function validStep(value: unknown): value is Step {
  if (!value || typeof value !== 'object') return false;
  const step = value as Step;
  if (
    typeof step.kind !== 'string' ||
    !Object.hasOwn(actions, step.kind) ||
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
    return 'Fordert einen Download der aktuellen Notizen im Browser an.';
  return actions[kind].description;
}
