import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function ConnectorsPage() {
  const { user, logout } = useAuth();
  const bookmarkletLink = useRef(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const bookmarklet = useMemo(() => {
    const appUrl = new URL('/', window.location.origin).toString();
    return `javascript:(()=>{const u=new URL(${JSON.stringify(appUrl)});const e=btoa(location.href).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');u.searchParams.set('add','1');u.searchParams.set('url64',e);u.searchParams.set('title',document.title);window.open(u.href,'_blank','noopener')})()`;
  }, []);

  useEffect(() => {
    if (bookmarkletLink.current) bookmarkletLink.current.href = bookmarklet;
  }, [bookmarklet]);

  async function copyBookmarklet() {
    try {
      await navigator.clipboard.writeText(bookmarklet);
      setCopied(true);
      setCopyError('');
    } catch {
      setCopied(false);
      setCopyError('Clipboard access is unavailable. Select and copy the bookmarklet text below.');
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Link className="wordmark" to="/">InternTrack</Link>
        <div className="who">
          <span>{user.name}</span>
          <button className="btn small ghost" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main>
        <section className="intro">
          <div>
            <h1>Connectors</h1>
            <p className="summary">Save a job page without sharing platform passwords or scraping private pages.</p>
          </div>
          <Link className="btn small" to="/">Back to applications</Link>
        </section>

        <section className="connector-card">
          <h2>Save to InternTrack</h2>
          <p>Drag this link to your bookmarks bar. On a public job page, select it to open InternTrack with the page title and URL ready to review.</p>
          <p className="connector-link-wrap">
            <a ref={bookmarkletLink} href="#bookmarklet" className="btn primary">Save to InternTrack</a>
          </p>
          <ol className="connector-steps">
            <li>Show your browser bookmarks bar if it is hidden.</li>
            <li>Drag the “Save to InternTrack” button above onto the bookmarks bar.</li>
            <li>On a job page, click the bookmark. InternTrack opens the Add dialog with its title and URL prefilled.</li>
            <li>Review the details and save them yourself. The bookmarklet only reads the current page title and URL.</li>
          </ol>
          <label htmlFor="bookmarklet-code">Bookmarklet code (copy this if dragging is unavailable)</label>
          <textarea id="bookmarklet-code" className="bookmarklet-code" rows="3" readOnly value={bookmarklet} onFocus={(e) => e.target.select()} />
          <button type="button" className="btn small" onClick={copyBookmarklet}>Copy bookmarklet</button>
          {copied && <p className="import-success" role="status">Bookmarklet copied.</p>}
          {copyError && <p className="field-error" role="alert">{copyError}</p>}
        </section>

        <p className="connector-note">Platform account connections are not enabled. InternTrack does not ask for third-party passwords or read logged-in pages.</p>
      </main>
    </div>
  );
}
