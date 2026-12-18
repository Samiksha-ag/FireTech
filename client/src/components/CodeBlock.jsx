import { languageName } from '@firetech/shared/constants';

/** A question's code, labelled with its language so a C++ player never has to guess. */
export default function CodeBlock({ code, language, compact = false, className = '' }) {
  return (
    <figure className={`border border-line bg-ink ${className}`}>
      {language && (
        <figcaption className="border-b border-line px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-muted">
          {languageName(language)}
        </figcaption>
      )}
      <pre className={`overflow-auto font-mono leading-relaxed ${compact ? 'max-h-48 p-2.5 text-[12px]' : 'max-h-64 p-3 text-[13px]'}`}>
        <code>{code}</code>
      </pre>
    </figure>
  );
}
