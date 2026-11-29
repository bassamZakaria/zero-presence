(() => {
  const $ = (id) => document.getElementById(id);
  const { store } = globalThis.Zero;
  const Key = Object.freeze({ EMAILS: 'emails', ACCOUNTS: 'accounts' });

  const SIGNUP_QUERY = 'subject:(welcome OR verify OR confirm OR "reset your password" OR receipt OR "new account" OR "sign in")';
  const NEWSLETTER_QUERY = 'unsubscribe';

  const gmail = (email, query) => `https://mail.google.com/mail/u/${encodeURIComponent(email)}/#search/${encodeURIComponent(query)}`;
  const google = (email, url) => `${url}?authuser=${encodeURIComponent(email)}`;

  const stepsFor = (email) => [
    ['Find accounts: search this inbox for signup emails', gmail(email, SIGNUP_QUERY)],
    ['Check data breaches (paste your email there)', 'https://haveibeenpwned.com/'],
    ['Remove apps that use "Sign in with Google"', google(email, 'https://myaccount.google.com/connections')],
    ['Google security checkup: passwords and two-step login', google(email, 'https://myaccount.google.com/security-checkup')],
    ['Ask Google to hide search results with your contact info', google(email, 'https://myactivity.google.com/results-about-you')],
    ['Find newsletters to unsubscribe from', gmail(email, NEWSLETTER_QUERY)],
  ];

  const GENERAL_STEPS = [
    ['Sites where Chrome saved a password', 'chrome://password-manager/passwords'],
    ['Facebook: apps and websites you logged in to', 'https://www.facebook.com/settings?tab=applications'],
    ['Bing: request removal of a search result', 'https://www.bing.com/webmaster/tools/contentremoval'],
    ['Use a forwarding address for new signups (SimpleLogin)', 'https://simplelogin.io/'],
  ];

  const status = (t) => { $('status').textContent = t; };

  const linkTo = (label, url) => {
    if (url.startsWith('chrome://')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link';
      b.textContent = label;
      b.addEventListener('click', async () => {
        try {
          await chrome.tabs.create({ url });
        } catch {
          status(`Type ${url} in the address bar.`);
        }
      });
      return b;
    }
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = label;
    return a;
  };

  const list = (steps) => {
    const ol = document.createElement('ol');
    ol.append(...steps.map(([label, url]) => {
      const li = document.createElement('li');
      li.append(linkTo(label, url));
      return li;
    }));
    return ol;
  };

  const requestText = (site, email) => `Subject: Request to delete my personal data

Hello ${site || '[site]'},

I ask you to delete my account and all personal data you hold about me, under Article 17 of the GDPR (right to erasure) and, where it applies, the California Consumer Privacy Act.

The account is registered to: ${email || '[your email]'}

Please also tell any third parties you shared my data with to delete it, and confirm in writing once this is done. I expect a reply within one month, as the law requires.

If you need to verify my identity, reply to this email address.

Thank you.`;

  const renderCards = async () => {
    const emails = await store.get(Key.EMAILS, []);
    $('emails').value = emails.join('\n');
    $('cards').replaceChildren(
      ...emails.map((email) => {
        const card = document.createElement('article');
        card.className = 'card';
        const h = document.createElement('h3');
        h.textContent = email;
        card.append(h, list(stepsFor(email)));
        return card;
      }),
      (() => {
        const card = document.createElement('article');
        card.className = 'card';
        const h = document.createElement('h3');
        h.textContent = 'For all emails';
        card.append(h, list(GENERAL_STEPS));
        return card;
      })(),
    );
    $('site-email').replaceChildren(...emails.map((e) => new Option(e, e)));
  };

  const renderAccountsSummary = (accounts) => {
    $('accounts-summary').textContent = accounts.length
      ? `${accounts.filter((a) => a.done).length} of ${accounts.length} done.`
      : 'No accounts added yet.';
  };

  const renderAccounts = async () => {
    const accounts = await store.get(Key.ACCOUNTS, []);
    renderAccountsSummary(accounts);
    $('accounts').replaceChildren(...accounts.map((acc) => {
      const li = document.createElement('li');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = acc.done;
      box.id = `acc-${acc.id}`;
      box.addEventListener('change', () => markDone(acc.id, box.checked));
      const label = document.createElement('label');
      label.htmlFor = box.id;
      label.textContent = `${acc.site} (${acc.email || 'no email'})`;
      li.append(box, label);
      if (acc.url) li.append(linkTo('delete page', acc.url));
      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'secondary';
      use.textContent = 'Use in request';
      use.addEventListener('click', () => { $('request').value = requestText(acc.site, acc.email); });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'secondary';
      del.textContent = 'Remove from list';
      del.addEventListener('click', () => confirm(`Remove ${acc.site} from the list?`) && removeAccount(acc.id));
      li.append(use, del);
      return li;
    }));
  };

  const markDone = async (id, done) => {
    renderAccountsSummary(await store.mutate(Key.ACCOUNTS, [], (list) => list.map((a) => (a.id === id ? { ...a, done } : a))));
  };

  const removeAccount = async (id) => {
    await store.mutate(Key.ACCOUNTS, [], (list) => list.filter((a) => a.id !== id));
    renderAccounts();
  };

  const safeUrl = (value) => {
    try {
      const u = new URL(value);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
    } catch {
      return '';
    }
  };

  $('emails').addEventListener('change', async () => {
    const typed = $('emails').value.split('\n').map((e) => e.trim().toLowerCase()).filter(Boolean);
    const valid = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
    const ignored = typed.filter((e) => !valid(e));
    status(ignored.length ? `Ignored (not an email): ${ignored.join(', ')}` : '');
    const emails = [...new Set(typed.filter(valid))];
    await store.set(Key.EMAILS, emails);
    renderCards();
  });

  $('add-account').addEventListener('submit', async (e) => {
    e.preventDefault();
    const account = { id: crypto.randomUUID(), site: $('site').value.trim(), url: safeUrl($('site-url').value.trim()), email: $('site-email').value, done: false };
    await store.mutate(Key.ACCOUNTS, [], (list) => [...list, account]);
    $('site').value = '';
    $('site-url').value = '';
    renderAccounts();
  });

  $('copy-request').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('request').value);
      status('Copied.');
    } catch {
      status('Select the text and copy it by hand.');
    }
  });

  $('request').value = requestText('', '');
  renderCards();
  renderAccounts();
})();
