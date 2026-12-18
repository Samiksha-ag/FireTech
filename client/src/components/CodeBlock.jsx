import { languageName } from '@firetech/shared/constants';

/** A question's code, labelled with its language so a C++ player never has to guess. */
export default function CodeBlock({ code, language, label = null, compact = false, className = '' }) {
  const caption = language ? languageName(language) : label;
  return (
    <figure className={`border border-line bg-ink ${className}`}>
      {caption && (
        <figcaption className="border-b border-line px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-muted">
          {caption}
        </figcaption>
      )}
      <pre className={`overflow-auto font-mono leading-relaxed ${compact ? 'max-h-48 p-2.5 text-[12px]' : 'max-h-[60vh] p-3 text-[13px]'}`}>
        <code>{code}</code>
      </pre>
    </figure>
  );
}
