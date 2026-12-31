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
      [...document.querySelectorAll('button')].find(
        (el) => el.textContent.trim() === label && !el.disabled,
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
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    try {
      if (!resume) {
        await click('Erste Aufgabe anlegen');
        await click('Laufende Arbeit');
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
        document.title = 'smoke:ok';
      }
    } catch (error) {
      document.title = 'smoke:failed ' + String(error);
    }
  });
}
