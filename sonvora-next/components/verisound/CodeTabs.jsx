'use client';
import { useState } from 'react';

// One example in several languages. The chosen language is remembered for the rest of the visit.
export default function CodeTabs({ examples, label = 'Example' }) {
  const langs = Object.keys(examples);
  const [lang, setLang] = useState(() => {
    try { const l = sessionStorage.getItem('vs.lang'); if (l && langs.includes(l)) return l; } catch {}
    return langs[0];
  });
  const [copied, setCopied] = useState(false);
  const pick = (l) => { setLang(l); try { sessionStorage.setItem('vs.lang', l); } catch {} };
  const copy = async () => {
    try { await navigator.clipboard.writeText(examples[lang]); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  };
  return (
    <div className="vs-code">
      <div className="vs-code-tabs" role="tablist" aria-label={label}>
        {langs.map((l) => (
          <button key={l} role="tab" type="button" aria-selected={l === lang} onClick={() => pick(l)}>{l}</button>
        ))}
        <button type="button" className="vs-copy" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre tabIndex={0}><code>{examples[lang]}</code></pre>
    </div>
  );
}
