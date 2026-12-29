// leaderboard:get and profile:get: read-only views of public profile data.
export const leaderboardGet = ({ uid, data, boards }) => boards.send(uid, data.board, data.scope);
export const profileGet = ({ uid, data, boards }) => boards.profile(uid, data.uid);
export const matchLike = ({ uid, data, likes }) => likes.like(uid, data.matchId, data.uid);
