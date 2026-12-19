/** A labelled input with a hint or an error under it. */
export default function Field({ id, label, hint, error, ...input }) {
  const describedBy = error?.trim() ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wider text-muted">
        {label}
      </label>
      <input
        id={id}
        name={id}
        {...input}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`mt-1.5 w-full border bg-ink px-3 py-2.5 text-[15px] outline-none placeholder:text-muted/60 focus:border-accent ${error ? 'border-danger' : 'border-line'}`}
      />
      {error?.trim() ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
