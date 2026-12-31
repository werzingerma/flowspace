// Runs only in the isolated test WebView. The Rust fixture alone changes the repos.
if (location.hostname === 'tauri.localhost') {
  const resume = __RESUME__;
  if (!resume) {
    localStorage.setItem(
      'flowspace.v1',
      JSON.stringify({
        runs: [],
        active: '',
        paths: __REPOS__,
        custom: [],
        layout: ['notes', 'repos', 'ticket', 'activity'],
      }),
    );
  }
  window.addEventListener('DOMContentLoaded', async () => {
    const find = (selector) => document.querySelector(selector);
    const button = (label) =>
      [...(find('dialog[open]') ?? document).querySelectorAll('button')].find(
        (el) =>
          (el.textContent.trim() === label ||
            el.querySelector('b')?.textContent === label ||
            el.getAttribute('aria-label') === label ||
            el.querySelector('span')?.firstChild?.textContent === label) &&
          !el.disabled,
      );
    async function waitFor(name, check) {
      const limit = Date.now() + 15000;
      while (!check()) {
        if (Date.now() > limit) throw Error(name + ' | ' + document.body.innerText.slice(-650));
        await new Promise((resolve) => setTimeout(resolve, 80));
      }
    }
    const click = async (label) => {
      await waitFor(label, () => button(label));
      button(label).click();
    };
    const type = (selector, text) => {
      const input = find(selector);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    async function startTemplate(name) {
      await click('Vorlagen');
      await waitFor(name, () => button(name));
      const card = button(name).closest('.item');
      const launch = [...card.querySelectorAll('button')].find(
        (el) => el.textContent.trim() === 'Starten',
      );
      launch.click();
      await click('Workflow starten');
    }
    try {
      if (!resume) {
        await waitFor('neutral start', () => find('.starters'));
        if (/PROJ-142|Ticket|Repositories/.test(document.body.innerText))
          throw Error('Dev content on first launch');
        await click('Apps & Integrationen');
        await click('Textvorlage anwenden');
        await waitFor('action editor', () => find('.action-editor textarea'));
        type('.action-editor input', 'Tagesagenda');
        type('.action-editor textarea', 'Agenda für {{titel}}\n{{notizen}}');
        await click('Aktion speichern');
        await waitFor('saved action', () => button('Tagesagenda bearbeiten'));
        await click('Workspace erstellen');
        await waitFor('name', () => find('dialog input'));
        type('dialog input', 'Studio');
        await click('Workspace erstellen');
        await waitFor('empty workspace', () => find('.empty-space'));
        await click('Widget hinzufügen');
        await click('Notizblock');
        await click('Laufende Workflows');
        await click('Meine Aktionen');
        await click('Fertig');
        await click('Aktionen zuordnen');
        await click('Tagesagenda');
        await click('Fertig');
        await waitFor('workspace action', () => find('.actions .plain'));
        await waitFor('memo', () => find('.memo-field'));
        type('.memo-field', 'Nur für Studio');
        await click('Layout anpassen');
        await click('Notizblock nach hinten');
        await click('Fertig');
        await click('Workflow erstellen');
        await waitFor('blank builder', () => find('.builder'));
        if (find('.node') || find('.builder').innerText.includes('Branch erstellen'))
          throw Error('Builder started with Git actions');
        type('[aria-label="Workflow-Name"]', 'Kundentermin');
        await click('Notizen erfassen');
        await click('Tagesagenda');
        await click('Manueller Schritt');
        await click('Speichern');
        await click('Workflow starten');
        await waitFor('neutral form', () => find('dialog textarea'));
        if (
          find('dialog').innerText.includes('Ticket') ||
          find('dialog select').selectedOptions[0].textContent !== 'Studio'
        )
          throw Error('Unrelated input fields');
        type('dialog textarea', 'https://calendar.example.org/event');
        await click('Workflow starten');
        await waitFor('personal workflow', () => find('.notes textarea'));
        if (
          find('.repos') ||
          find('.ticket') ||
          find('.notes textarea').value !== 'https://calendar.example.org/event'
        )
          throw Error('Dev widgets appeared in a personal run');
        await click('Notizen übernehmen');
        await waitFor(
          'template preview',
          () =>
            find('.execution .action-preview')?.textContent ===
            'Agenda für Kundentermin\nhttps://calendar.example.org/event',
        );
        if (find('.notes textarea').value !== 'https://calendar.example.org/event')
          throw Error('Preview changed notes');
        await click('Apps & Integrationen');
        await click('Tagesagenda bearbeiten');
        await waitFor('edit action', () => find('.action-editor textarea'));
        type('.action-editor textarea', 'Neu für {{titel}}\n{{notizen}}');
        await click('Änderungen speichern');
        await click('Studio');
        await waitFor(
          'pinned & in progress',
          () =>
            find('.flows')?.textContent.includes('Kundentermin') &&
            find('.running')?.textContent.includes('Kundentermin'),
        );
        await click('Workspace erstellen');
        await waitFor('name', () => find('dialog input'));
        type('dialog input', 'Privat');
        await click('Workspace erstellen');
        await waitFor('second workspace', () => find('.empty-space'));
        if (find('.memo-field')) throw Error('Workspace data leaked');
        await click('Workflow erstellen');
        await click('Beispiel einfügen');
        await click('Schritt 2 auswählen');
        await click('Nach oben');
        await waitFor('blocked forward reference', () => find('.problem') && !button('Speichern'));
        await click('Rückgängig');
        await click('Ergebnis von Schritt 1 verbinden');
        await click('Texteingang von Schritt 3');
        await waitFor('rewired input', () => find('.source-select select')?.value === 'collect');
        await click('Ergebnis von Schritt 2 verbinden');
        await click('Texteingang von Schritt 3');
        await waitFor('original input', () => find('.source-select select')?.value === 'draft');
        await click('Schritt 2 auswählen');
        await waitFor('local formatting mode', () => find('.local-mode input'));
        find('.local-mode input').click();
        await click('Speichern');
        await click('Workflow starten');
        await waitFor('new run', () => find('dialog textarea'));
        type('dialog textarea', 'Sehr guter Stand');
        await click('Workflow starten');
        await click('Notizen übernehmen');
        await waitFor(
          'manual decision',
          () =>
            find('.approval pre')?.textContent ===
            '# Mein Wochenupdate\n\n## Ergebnisse\n\nSehr guter Stand',
        );
        if (find('.notes textarea').value !== 'Sehr guter Stand' || button('Als Datei speichern'))
          throw Error('Automatic formatting affected notes or skipped approval');
        await click('Überarbeiten');
        await waitFor('revision input', () => find('.approval textarea'));
        type('.approval textarea', 'Überarbeitet für Freitag');
        await startTemplate('Briefing per E-Mail');
        await waitFor('file picker', () => find('.handoff input[type=file]'));
        const picker = find('.handoff input[type=file]');
        const files = new DataTransfer();
        files.items.add(new File(['Ergebnis für das Team'], 'Briefing.md'));
        picker.files = files.files;
        picker.dispatchEvent(new Event('change', { bubbles: true }));
        await click('Text übernehmen');
        await click('Freigeben');
        await waitFor(
          'draft preview',
          () => find('.handoff pre')?.textContent === 'Ergebnis für das Team',
        );
        type('.handoff input', 'team@example.org');
        await startTemplate('Termin mit Agenda');
        await waitFor('agenda step', () => button('Notizen übernehmen'));
        type('.notes textarea', 'Nächste Schritte');
        await click('Notizen übernehmen');
        await click('Freigeben');
        await waitFor('calendar fields', () => find('.handoff input[type=datetime-local]'));
        if (button('Termin speichern')) throw Error('A date is required');
        type('.handoff input[type=datetime-local]', '2027-05-04T10:00');
        await waitFor('valid appointment', () => button('Termin speichern'));
        await click('Vorlagen');
        await click('Laufende Git-Arbeit übernehmen');
        await waitFor('form', () => find('.modal textarea'));
        type('.modal textarea', 'TEST-17 Rückkehr');
        for (const box of document.querySelectorAll('.modal input[type=checkbox]')) box.click();
        await click('Arbeit übernehmen');
        await waitFor(
          'independent branches',
          () =>
            find('.repos')?.textContent.includes('work/web') &&
            find('.repos').textContent.includes('work/api'),
        );
        type('.notes textarea', 'Testfall ergänzen');
        await click('Weiter im Workflow');
        await click('Diffs prüfen');
        await waitFor('initial check', () => button('Abschließen'));
        document.title = 'smoke:ok';
      } else {
        await waitFor(
          'fresh session',
          () => document.querySelectorAll('.repos .grant').length === 2,
        );
        if (!find('.execution .obsolete') || button('Abschließen'))
          throw Error('Review unlocked without repo access');
        document.title = 'smoke:authorize';
        await waitFor('hotfix warning', () =>
          find('.resume-hint')?.textContent.includes('fix/urgent'),
        );
        if (
          find('.notes textarea').value !== 'Testfall ergänzen' ||
          !find('.grid > section:first-child.notes') ||
          document.querySelectorAll('.repo-alert').length !== 1 ||
          !find('.execution .obsolete') ||
          button('Abschließen')
        )
          throw Error('Wrong restored state');
        document.title = 'smoke:restore';
        await waitFor(
          'same branch, new content',
          () => find('.resume-hint')?.textContent.includes('erneut') && !find('.repo-alert'),
        );
        await click('Diffs erneut prüfen');
        await click('Abschließen');
        await waitFor('completion', () =>
          find('.execution')?.textContent.includes('Workflow abgeschlossen'),
        );
        await click('Studio');
        await waitFor(
          'dashboard restored',
          () =>
            find('.memo-field')?.value === 'Nur für Studio' &&
            find('.grid > section:first-child.running'),
        );
        await click('Tagesagenda');
        await waitFor('single action', () => find('dialog textarea'));
        if (find('dialog select').selectedOptions[0].textContent !== 'Studio')
          throw Error('Action lost workspace');
        type('dialog textarea', 'Test');
        await click('Workflow starten');
        await waitFor(
          'updated action',
          () => find('.execution .action-preview')?.textContent === 'Neu für Tagesagenda\nTest',
        );
        await click('Vorschau übernehmen');
        await waitFor(
          'saved notes',
          () => find('.notes textarea')?.value === 'Neu für Tagesagenda\nTest',
        );
        await click('Studio');
        await click('Kundentermin');
        await waitFor(
          'saved step snapshot',
          () =>
            find('.execution .action-preview')?.textContent ===
            'Agenda für Kundentermin\nhttps://calendar.example.org/event',
        );
        await click('Vorschau übernehmen');
        await waitFor('personal progress restored', () => button('Weiter im Workflow'));
        if (
          find('.notes textarea').value !==
          'Agenda für Kundentermin\nhttps://calendar.example.org/event'
        )
          throw Error('Wrong action revision');
        await click('Weiter im Workflow');
        await waitFor(
          'personal confirmation',
          () =>
            find('.execution .done') &&
            find('.execution').textContent.includes('Manuell bestätigt'),
        );
        if (find('.repos') || find('.ticket')) throw Error('Unexpected development widgets');
        await click('Verlauf');
        await click('Freigaben');
        await click('Mein Wochenupdate');
        await waitFor(
          'pending revision',
          () => find('.approval textarea')?.value === 'Überarbeitet für Freitag',
        );
        if (button('Freigeben') || button('Als Datei speichern')) throw Error('Premature approval');
        await click('Erneut vorlegen');
        await click('Freigeben');
        await waitFor('export available', () => button('Als Datei speichern'));
        type('.notes textarea', 'Nachträgliche Änderung');
        await waitFor(
          'stable output',
          () =>
            find('.notes textarea')?.value === 'Nachträgliche Änderung' &&
            find('.execution pre')?.textContent === 'Überarbeitet für Freitag',
        );
        await click('Verlauf');
        await click('Termin mit Agenda');
        await waitFor(
          'resumed appointment',
          () =>
            button('Termin speichern') &&
            find('.handoff input[type=datetime-local]')?.value === '2027-05-04T10:00' &&
            find('.handoff pre')?.textContent === 'Nächste Schritte',
        );
        await click('Verlauf');
        await click('Briefing per E-Mail');
        await waitFor(
          'resumed mail',
          () =>
            button('Mail-App öffnen') &&
            find('.handoff input')?.value === 'team@example.org' &&
            find('.handoff pre')?.textContent === 'Ergebnis für das Team',
        );
        // Never open an external mail handler or a native save dialog in this test.
        await click('Manuell übernommen');
        await waitFor('confirmed handoff', () =>
          find('.execution')?.textContent.includes('Workflow abgeschlossen'),
        );
        document.title = 'smoke:ok';
      }
    } catch (error) {
      document.title = 'smoke:failed ' + String(error);
    }
  });
}
