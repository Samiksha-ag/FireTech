import { languageName } from '@firetech/shared/constants';

/**
 * A question's code, labelled with its language so a C++ player never has to
 * guess. `numbered` adds line numbers, for questions that ask about a line.
 */
export default function CodeBlock({ code, language, label = null, compact = false, numbered = false, className = '' }) {
  const caption = language ? languageName(language) : label;
  return (
    <figure className={`border border-line bg-ink ${className}`}>
      {caption && (
        <figcaption className="border-b border-line px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-muted">
          {caption}
        </figcaption>
      )}
      <pre className={`overflow-auto font-mono leading-relaxed ${compact ? 'max-h-48 p-2.5 text-[12px]' : 'max-h-[60vh] p-3 text-[13px] short:max-h-[36vh] short:p-2 short:text-[11px] short:leading-snug'}`}>
        {numbered ? (
          <code className="grid grid-cols-[auto_1fr] gap-x-3">
            {code.split('\n').map((line, i) => (
              <span key={i} className="contents">
                <span aria-hidden className="select-none text-right text-muted/70">
                  {i + 1}
                </span>
                <span className="whitespace-pre">{line || ' '}</span>
              </span>
            ))}
          </code>
        ) : (
          <code>{code}</code>
        )}
      </pre>
    </figure>
  );
}
