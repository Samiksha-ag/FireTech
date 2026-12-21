// One question outside a match (placement test, practice): the prompt, its code
// and the options, then the right answer once the server reveals it.
import CodeBlock from './CodeBlock.jsx';
import OptionCard from './OptionCard.jsx';

export default function QuizQuestion({ question, picked, reveal, onPick }) {
  const locked = Boolean(picked) || Boolean(reveal);
  const isCode = question.format === 'output-prediction' || question.format === 'debugging';
  const optionState = (id) => {
    if (reveal) {
      if (id === reveal.correctOptionId) return 'correct';
      if (id === reveal.picked) return 'wrong';
      return 'dim';
    }
    return id === picked ? 'locked' : 'idle';
  };
  return (
    <>
      <div className="clip-corner mt-3 border border-line bg-panel p-4">
        <p className="text-[15px] font-semibold leading-snug">{question.prompt}</p>
        {question.codeBlock && (
          <CodeBlock code={question.codeBlock} language={question.language} label={question.codeLabel} numbered={question.format === 'debugging'} className="mt-3" />
        )}
      </div>
      <div className="mt-3 space-y-2">
        {question.options.map((o, i) => (
          <OptionCard key={o.id} index={i} option={o} code={isCode} state={optionState(o.id)} disabled={locked} onPick={onPick} />
        ))}
      </div>
    </>
  );
}
