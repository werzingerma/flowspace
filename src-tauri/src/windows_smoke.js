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
    try {
      if (!resume) {
        await waitFor('neutral start', () => find('.starters'));
        if (/PROJ-142|Ticket|Repositories/.test(document.body.innerText))
          throw Error('Dev content on first launch');
        await click('Workspace erstellen');
        await waitFor('name', () => find('dialog input'));
        type('dialog input', 'Studio');
        await click('Workspace erstellen');
        await waitFor('empty workspace', () => find('.empty-space'));
        await click('Widget hinzufügen');
        await click('Notizblock');
        await click('Laufende Workflows');
        await click('Fertig');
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
        await click('Kundentermin');
        await waitFor('personal progress restored', () => button('Weiter im Workflow'));
        await click('Weiter im Workflow');
        await waitFor(
          'personal confirmation',
          () =>
            find('.execution .done') &&
            find('.execution').textContent.includes('Manuell bestätigt'),
        );
        if (find('.repos') || find('.ticket')) throw Error('Unexpected development widgets');
        document.title = 'smoke:ok';
      }
    } catch (error) {
      document.title = 'smoke:failed ' + String(error);
    }
  });
}
