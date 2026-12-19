// player:report. The reporter is the socket's uid; the payload names who and why.
export const playerReport = ({ uid, data, reports }) => reports.report(uid, data.uid, data.reason, data.matchId ?? null);
