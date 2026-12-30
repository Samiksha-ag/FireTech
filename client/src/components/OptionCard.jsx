import { motion } from 'framer-motion';

/**
 * States: idle → selected (keyboard) → locked (submitted) → revealed.
 * Correctness is always an icon plus a colour, never colour alone.
 */
export default function OptionCard({ index, option, state, disabled, onPick, code }) {
  const styles = {
    idle: 'border-line bg-panel hover:border-fg/40',
    selected: 'border-accent bg-panel-2',
    locked: 'border-accent bg-accent/10',
    correct: 'border-success bg-success/15',
    wrong: 'border-danger bg-danger/15',
    dim: 'border-line bg-panel opacity-45',
  }[state];
  const icon = { correct: '✓', wrong: '✗', locked: '●' }[state];

  return (
    <motion.button
      type="button"
      layout="position"
      disabled={disabled}
      onClick={() => onPick(option.id)}
      animate={state === 'correct' ? { scale: [1, 1.03, 1] } : { scale: 1 }}
      transition={{ duration: 0.35 }}
      className={`clip-corner-sm flex min-h-12 w-full items-center gap-3 border-2 px-3 py-2.5 text-left lg:min-h-16 lg:px-4 transition-colors ${styles} disabled:cursor-default`}
      aria-label={`Option ${index + 1}: ${option.text}${state === 'correct' ? ' (correct)' : state === 'wrong' ? ' (your answer, wrong)' : ''}`}
    >
      <kbd className="grid size-7 shrink-0 place-items-center border border-line bg-ink font-mono text-xs text-muted">{index + 1}</kbd>
      <span className={`flex-1 text-[15px] leading-snug lg:text-lg ${code ? 'font-mono' : ''}`}>{option.text}</span>
      {icon && (
        <span
          aria-hidden
          className={`text-lg font-bold ${state === 'correct' ? 'text-success' : state === 'wrong' ? 'text-danger' : 'text-accent'}`}
        >
          {icon}
        </span>
      )}
    </motion.button>
  );
}
