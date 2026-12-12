/**
 * answer:submit { matchId, roundIndex, optionId, clientSentAt? }
 * The answer is acknowledged without a verdict; grading waits for the round to close.
 */
export default function answerSubmit({ uid, data, service }) {
  return service.submitAnswer(uid, data);
}
