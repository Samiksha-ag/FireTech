// leaderboard:get and profile:get: read-only views of public profile data.
export const leaderboardGet = ({ uid, data, boards }) => boards.send(uid, data.board);
export const profileGet = ({ uid, data, boards }) => boards.profile(uid, data.uid);
export const profileLike = ({ uid, data, boards }) => boards.like(uid, data.uid, data.value);
