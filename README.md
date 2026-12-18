# FireTech

Real-time competitive battles on technical challenges. Design: *FireTech — Feasibility, PRD & System Architecture* (9 Dec 2026).

## Status

Phase 1: the pure core, the realtime layer, the React client, accounts (email + password, permanent 9-digit gaming UID) and MongoDB Atlas storage. A full match is playable in the browser against other tabs, scripted players and labelled bots. Without `MONGODB_URI` everything runs in memory, behind the same interfaces.

```
npm install          # links the workspaces
npm test             # server (unit + integration over real sockets) and client reducer, ~25 s with a JDK installed (Java snippets compile)
npm run test:db --workspace server   # Mongo repositories against a real mongod (first run downloads ~100 MB)
npm run dev          # server on :3000 with dev auth (in-memory)
npm run dev:db       # server on :3000 with accounts + MongoDB from server/.env
npm run client       # React client on http://localhost:5173 (second terminal)
npm run bots -- --count 2    # scripted players to fill a lobby; add --loop for load
npm run questions            # regenerate content/questions/*.generated.json (needs Python 3, g++ and a JDK; ~2 min)
npm run concepts             # compile content/concepts/<arena>/*.txt into content/questions/<arena>.concepts.json
```

**Play in two tabs:** start both, open http://localhost:5173 in two tabs and use "Dev: quick player" in each (a different name per tab), then both click Find match. With two players, bots fill the empty seats after 20 s. Each tab is its own dev player (sessionStorage). Reloading a tab mid-match rejoins it. Accounts work in dev too, but an account is one player in every tab of that browser; use a private window for a second account.

**Accounts and the database.** Copy `server/.env.example` to `server/.env` and set:
- `JWT_SECRET`: 32+ random characters. Without it, a random secret is used and sign-ins end on restart.
- `MONGODB_URI`: the Atlas connection string. Without it, accounts live in memory.

Then start with `npm run dev:db`. `--dev-auth` (what `npm run dev` uses) always runs in memory and ignores `MONGODB_URI`, so a claimed dev identity can never touch a real account. Production (`NODE_ENV=production`) refuses to start without both variables, or with `--dev-auth`.

**Node:** 22.12+ (developed on Node 26 LTS, npm 11). The client uses Vite 8 and `@vitejs/plugin-react` 6, which need Node ≥ 20.19 / 22.12. npm 11 asks before running install scripts: `mongodb-memory-server`'s postinstall (a pre-download of the test mongod) is denied in `allowScripts`, and the binary downloads on the first `npm run test:db` instead.

## Layout

```
shared/                      contracts both sides must agree on
  events.js                  every socket event name and error code
  schemas/                   zod schema for every client payload (strict: unknown keys rejected)
  constants/                 HP curve, scoring, rank tiers, matchmaking, arenas
content/questions/           question bank as JSON: *.sample.json (60 hand-written), *.generated.json (3,334 generated),
                             *.concepts.json (compiled from content/concepts; 1,199 so far: Core CS 344, Development 345, AI 302, DSA 208)
content/concepts/<arena>/    hand-written concept questions in a plain-text format (see build-concepts.js)
server/src/
  index.js  app.js           boot; app.js wires everything without timers so tests drive the clock
  realtime/
    gateway.js               handshake auth, per-socket rate limit, schema validation, handlers
    handlers/                one file per client event; identity comes from the socket, never the payload
    emitters.js              the ONLY place that emits; refuses internal events
  services/
    matchService.js          queues → plan → bots → Match; tick loops; ordered persistence writes
    friendService.js         friend requests, lists and live presence
    partyService.js          parties: invites, leader, queue together
    leaderboardService.js    level/rank boards (cached 30 s) and public profiles
    questionBank.js          validates and serves content/questions
    profileStore.js  persistence.js  devAuth.js    in-memory stand-ins with the real interfaces
  game/                      pure: never touches network, DB or Date.now()
    Match.js                 state machine; commands in, events out
    MatchRegistry.js         holds live matches, drives the 250 ms tick
    RoundPlanner.js          all 12 rounds chosen up front, per-player questions
    scoring.js  rating.js    points, damage, Elo, tiers, XP, levels, coins
    bots/BotDirector.js      replay bots, falling back to question stats
  matchmaking/               widening-window queue, indivisible parties, backfill
  tournaments/               seeding and byes, idempotent runner, dueAt sweeper
  lib/clock.js               the only place real time enters
server/tests/unit/           all eleven PRD test scenarios, plus maths and anti-leak checks
server/tests/integration/    full match, rejections, rate limit, rejoin, multi-tab, over real sockets
server/scripts/
  bot-client.js              scripted players (E2E, load, abuse)
  answerOracle.js            dev-only: finds answers in content files; never imported by src/
  generate-questions/        question generator: templates (DSA in 4 languages, JS Development, Python AI, Core CS),
                             each answer modelled AND executed; any disagreement fails the run
                             (a snippet that times out is retried once, for a busy machine)
  build-concepts.js          compiles concept .txt files, rejects malformed blocks and duplicates
client/src/
  realtime/                  socket.js (one connection), matchReducer.js (pure: server events → UI state),
                             useMatchState.js (wires the two; auto-ready, auto-rejoin)
  features/                  auth (dev sign-in), home (arena, learning path, search), arena (battle HUD), results (+ Battle Notes),
                             friends (right-hand column / phone drawer, UID search, requests), party (bar + invite card),
                             leaderboard (boards + profile modal)
  components/                CharacterAvatar (SVG neon portraits), RankBadge (SVG insignia), CountdownRing,
                             HPBar (with lag bar), OptionCard, PlayerTile
client/tests/                reducer tests: clock offset, lock-in, rejoin rebuild, errors
```

Client rules: the client never enforces a timer or knows an answer before `round:result`. Correctness is always an icon plus a colour. The arena is designed at 360 px first and is keyboard-playable (1–4, Enter). Round results are revealed in stages: correct option, then your outcome, then HP drains, then eliminations.

Engine events have the shape `{ type, to, payload }`. `to` is `{ room: 'match' }`, `{ player: uid }` or `{ system: true }`. System events (snapshots, final summary) are for persistence and must never reach a client.

## Decisions made while building (not settled by the PRD)

- **Your level picks the questions (learning path).** There is no difficulty menu. Everyone starts at level 0, the journey runs to level 100, and the profile level decides two things (`shared/constants/learning.js`):
  - **Tier → difficulty ramp** for rounds 1–3 / 4–7 / 8–12: Starter (LV 0) easy/easy/easy, Beginner (3) easy/easy/medium, Learner (8) easy/medium/medium, Builder (15) easy/medium/hard, Problem Solver (25) medium/medium/hard, Developer (40) medium/hard/hard, Pro (60) hard/hard/hard, Master (80) hard/hard/hard against the strongest players.
  - **Chapters → topics.** Each arena has a `CURRICULUM`: topics unlock by level, the way a developer actually learns (DSA: basics at 0, values and references at 2, linked lists at 4, stacks/queues/hashing at 6, and so on up to range queries at 90; see the DSA curriculum below). The planner avoids topics that aren't open for every human in the match (`PENALTY_LOCKED_TOPIC` = 3). That is weaker than "already used in this match" (4), so a thin pool falls back to a locked topic rather than repeating a question. Topics not listed in a curriculum are open from level 0.
  - **The queue is split by tier**, so a level-0 player never meets a level-40 player's hard ramp. `queue:join` no longer takes `difficulty` (the strict schema rejects it), and `Match.difficulty` / `match:found.difficulty` now hold the tier id.
- **Levelling slows down, up to level 100.** The total XP for level L is `100·L^1.5`: LV 1 = 100, LV 5 = 1,119, LV 10 = 3,163, LV 25 = 12,500, LV 60 ≈ 46,476, LV 100 = 100,000. Each level costs more than the one before (about 150·√L XP). At ~150 XP a match that is ~670 matches to level 100. The first version used `L^1.7`, which would have put level 100 at ~2,500 matches. `MAX_LEVEL` = 100; XP keeps counting beyond it for the level leaderboard. (`levelForXp`, `xpForLevel`, `levelProgress` in `shared/constants/progression.js`)
- **Answer grace of 300 ms** after the displayed deadline. Answers in that window count but earn no speed bonus.
- **Everyone in a match gets the same question each round**, like one shared battle (`RoundPlanner.js`). A question must be open at every human's level, and repeats and recently seen questions are avoided across the whole lobby. Only the option order is shuffled per player, so "it's B" can't be shouted across a room. `round:start` and `round:result` therefore still go to each player separately (the PRD describes them as match-room broadcasts). Question ids are never sent.
- **Extra event `player:answered`** for the "who has answered" presence in the UI section. It never says what they answered.
- **Restart behaviour.** A rehydrated match replays the interrupted round with the same questions after a 10 s resume countdown. Answers given before the crash are discarded.
- **A match ends when no humans are left alive**, rather than bots playing on alone.
- **XP formula as written** (`25·max(0, 9−p)`), decided on 2026-12-18. The PRD's "last place with 2 correct earns 70" example does not match it (the formula gives 95); the formula wins.
- **Team balancing (snake draft) is not built yet.** The PRD's version drafts individuals, which would split parties across teams. It needs a party-aware design in Phase 2.
- **`queue:join` carries `ranked`** (the PRD payload has no way to choose Ranked vs Casual). Ranked and casual players queue separately.
- **An arena opens per tier when the bank can fill that tier's ramp.** There's no phase flag: once content exists for every difficulty a tier needs, that tier can play the arena.
- **Errors for match actions after the match is gone return `MATCH_OVER`**. Acting in someone else's match returns `NOT_A_PARTICIPANT`.
- **Only the last tab closing counts as a disconnect.** Each socket joins `user:{uid}`, so every tab gets the player's events.
- **Characters are cosmetic only.** There are 10 original characters (`CHARACTERS` in `shared/constants/catalogue.js`). Kernel, Cipher, Pixel and Vector are available from the start; Lambda, Glitch, Quanta, Nibble, Overclock and Singularity unlock at levels 5, 20, 40, 60, 80 and 100. No abilities or stats, per the PRD's "coins never buy an edge" rule. The character is chosen with `queue:join { characterId }`; the server checks the unlock level and remembers the choice.
- **Rank badges** are drawn client-side from rating with the same `rankFor` the server uses (moved to `shared/constants/progression.js`). The insignia grows with the tier: shield → winged shield → gem → winged gem → star → crowned star.
- **New event `profile:update`** (your own profile, sent to your user room on connect and after every match). It carries rank and level progress. It stands in for `GET /me` until REST exists.
- **Public player data now includes `rating` and `characterId`**, so everyone's rank badge and character show in the lineup and arena.
- **Development and AI arenas open early** (the PRD puts them in Phases 2–3), because players should learn current skills: Git, HTTP, JavaScript, React, Docker, LLMs, RAG and embeddings. Each has 15 sample questions, and every code answer was checked by running it.
- **New event `arenas:status`** (on connect): `[{ id, tiers, languages }]` from `QuestionBank.openArenas()`. The home screen enables arenas from this instead of a hard-coded phase, and shows the player's learning path (tier, round ramp, open chapters, next chapter) for the chosen arena. The result screen announces a new tier or chapter on level-up.
- **Battle Notes.** `round:result` now also carries `topic` (the question's first non-`sample` tag), sent only after answers lock. The client keeps every answered question (prompt, code, your pick, the answer, why) and shows it on the result screen, with "Revise" and "Strong" topic lists. It is client memory only; saving notes per user needs the database.
- **Battle HUD.** It shows players alive (updated in step with the staged reveal), the zone meter (this round's miss damage against `DAMAGE_CAP`), score and streak. A screen-edge flash marks a hit or a miss, a streak burst appears at ×2 and above, and an "Eliminated" overlay offers Spectate. The lineup stays up through the first countdown, because the lobby itself ends as soon as everyone has loaded.
- **Generated questions (PRD Day 2).** 33 templates produce 120 questions per arena (40 per difficulty) for DSA, Development and AI. Every answer key is checked twice: the template computes the output itself, and the snippet is then run for real (`node`, `python -I`). Any disagreement fails the run and writes nothing. The same seed always gives the same files, so a diff shows exactly what changed. Execution happens only offline, at generation time. Ranked matches still never run code. Core CS was hand-written at first, as the PRD intends; it now also has generated questions (see the content target below).
- **Auth design.** Sign-up is email + password (PRD), with scrypt hashing from Node's crypto (no native add-on to build on the Arm VM). The access token is a 15-minute HS256 JWT, kept only in client memory and sent in the socket handshake. The refresh token is 30 days, an httpOnly cookie scoped to `/api/v1/auth`, stored only as a SHA-256 hash, and rotated on every use. Replaying a used refresh token revokes that whole sign-in, except within 30 s, because two tabs reloading at once legitimately race. Auth routes refuse other origins and are rate-limited per IP (10, then 1 every 6 s). An unknown email and a wrong password take the same time and give the same error.
- **Cookies need one site.** The refresh cookie is `SameSite=Lax`, so the client and API must be same-site in production, for example `play.example.com` and `api.example.com`. A `*.pages.dev` client calling an API on another domain would need `COOKIE_SAMESITE=none` and is blocked by browsers that refuse third-party cookies.
- **Profiles are cached in memory, written through.** The match service reads profiles synchronously, so the socket handshake loads the player's stored profile into the cache first. A character choice is written straight away. Match rewards are written with the match document in one transaction (`matches` insert + `users` `$inc`). The insert is keyed by matchId, so a retried save never pays twice.
- **Mongoose 8, not 9 (for now).** It was picked while the machine ran Node 20.11. Node is now 26, so Mongoose 9 is possible, but it is a major upgrade with its own breaking changes. Do it as its own change, with `npm run test:db`.
- **Content target: 1,000 questions per arena** (500 easy, 300 medium, 200 hard, all unique), delivered in batches. Two sources:
  - **Generated** (`npm run questions`): templates that compute their own answer. Core CS templates have no language: number systems, bitwise logic, truth tables, pseudocode loops, SQL (the table is shown as `--` comments above the query), FCFS/SJF/round-robin, FIFO/LRU/optimal paging, subnetting, AMAT, Amdahl. Their answers are proved separately (`verify`: a Python program, or the query run in `sqlite3`), never written to the bank. Each template has a `max`, so no single skill floods an arena with number-swapped copies, and `QUOTAS` sets per-difficulty counts per group (`core-cs/any`: 330 / 190 / 125). New template sets go at the end of `TEMPLATES`, and a set that adds to an existing arena and language gets its own `set` name (for example `development/javascript#b2` and `#b3`), so it forms a new group at the end and earlier questions stay byte-identical.
  - **Concepts** (`npm run concepts`): hand-written MCQs with an explanation, one block per question (`? prompt`, `= answer`, three `- wrong`, `: why`, optional `| code` with a `~ label`). Ids come from a hash of the text, so reordering a file changes nothing. The build fails on any malformed block, a topic outside the arena's curriculum, or a question that repeats another (ignoring case, spacing and end punctuation).
  - A `content-bank` test checks the shipped bank: valid, unique ids, no repeats per arena, every topic on the curriculum, every chapter has questions, and `*.concepts.json` matches its sources.
  - Later chapters hold mostly medium and hard questions, because players past level 40 get few easy rounds.
  - Non-language code (SQL, pseudocode) carries a `codeLabel`, shown as the code box caption.
- **Core CS curriculum** (complete: 1,004 questions, 500 easy / 304 medium / 200 hard): How computers think (0), Programming basics (2), Objects and classes (5), Networks 101 (8), Databases and SQL (12), Operating systems (16), Language internals and memory (20), Networks in depth (25), Databases in depth (30), Scheduling, paging and deadlocks (35), Computer architecture (40), Security (50), Distributed systems (60), Compilers and runtimes (70), Design principles (80).
- **Development curriculum** (complete: 1,000 questions, 500 easy / 300 medium / 200 hard): JavaScript basics (0), HTML and CSS (1), Tools of the trade: Git, npm, HTTP, REST (2), Objects and coercion (5), Scope, React and Docker (10), Closures and CORS (16), Async and the event loop (22), Node.js and Express (28), Databases in apps (34), TypeScript and testing (40), Auth and web security (50), Performance and caching (60), DevOps and the cloud (70), Architecture for web apps (80), Real-time and scale (90). Set 2 of the JavaScript templates adds string and array methods, Math rounding, loops, objects, destructuring, parsing numbers, JSON, template literals, `||`/`&&`/`??`, Set and Map, optional chaining, mutation vs copies, `+` coercion, classes, Promise combinators, reduce grouping, `flat` and closure factories. Set 3 adds find/filter, split and replace vs replaceAll, if/else chains, while loops, Object.entries, numeric sort, block scope, filter-map-reduce chains, object spread order, default parameters, try/catch/finally, type checks, nested event-loop ordering, `map(parseInt)` and recursion.
- **AI curriculum** (complete: 1,000 questions, 500 easy / 300 medium / 200 hard): What ML is (0), Python for data (1), Neurons and metrics (2), Statistics and probability (4), Embeddings and data prep (8), Classic algorithms: regression, decision trees, kNN, clustering (12), Training and transformers (16), Neural networks (22), Prompting and LLM apps (28), Evaluation (34), Vision and language (40), Agents and vector search (50), ML systems (60), MLOps (70), Responsible AI (80), Frontiers (90). Set 2 of the Python templates covers list comprehensions, label counting, slicing, mean/median/variance, train/test splits, thresholds, error counts, sigmoid, softmax, kNN, precision@k, bigrams, gradient descent, a k-means step, Gini impurity and cosine ranking. Set 3 adds dict argmax, zip, sorting, string methods, percent change, dice probability, one-hot encoding, ReLU gradients, accuracy from counts, moving averages, matrix multiplication, a neuron forward pass, a backprop step, entropy and precision at a threshold. Code-free templates (groups `ai/any` and `ai/any#b3`) cover RAG chunk counts, context-window budgets, training updates, dense-layer parameters, conv output sizes, Transformer sizes and Bayes' rule.
- **DSA curriculum** (shared pool: 340 easy / 192 medium / 125 hard, language-free, so every language path gets all of it): Basics (0), Values and references (2), Linked lists (4), Stacks, queues and hashing (6), Two pointers and windows (9), Sorting and recursion (12), Bits and number theory (15), Searching (18), Complexity and trees (25), Graphs and greedy (35), Heaps and priority queues (40), Backtracking (45), Dynamic programming (50), Shortest paths and ordering (60), Union-find and spanning trees (70), Tries and string algorithms (80), Range queries (90). The code-free templates (group `dsa/any`, quota 220 / 130 / 90) show the data in the prompt or as pseudocode and prove each answer with an independent Python program: array scans, stack and queue traces, bubble and selection passes, insertion-sort shifts, prefix sums, two-pointer pairs, bit tricks, gcd/lcm, linked-list edits, hash chaining and linear probing, Big-O of loops (proved by counting steps at two sizes), recursion traces, binary-search paths, BST traversals and height, BFS/DFS orders, sliding windows, postfix evaluation, heap insert and extract-min, greedy coins, Kadane, Dijkstra, Kahn's topological order, Kruskal, union-find, LCS, coin-change ways, 0/1 knapsack, edit distance, trie size, KMP tables, Fenwick paths, subset sums and the master theorem. Python prints with UTF-8 forced, so answers can use → and ².
- **DSA Python path** (complete: 1,006 questions, 502 easy / 302 medium / 202 hard, counting the shared pool). Set 2 of the Python templates (group `dsa/python#b2`, quota 120 / 68 / 35) adds list, dict and set methods, negative indices, string methods, while loops, true division, divmod and `**`, enumerate, comprehensions, tuple swaps, sort keys, min/max with a key, `Counter`, `heapq`, `bisect`, `deque.rotate`, stable sorting with `reverse=True`, two-pointer code, `lru_cache` call counts, DP tables and BFS distances. It also covers the classic gotchas: mutable default arguments, `[[0] * n] * m`, exhausted generators and iterators, and late-binding lambdas.
- **DSA JavaScript path** (complete: 1,000 questions, 500 easy / 300 medium / 200 hard, counting the shared pool). Set 2 of the JavaScript templates (group `dsa/javascript#b2`, quota 120 / 68 / 35) adds push/pop/shift/unshift/splice, `at()` against `a[-1]`, slice vs substring, `padStart`, Map and Set methods, Collatz and digit loops, `/`, `Math.trunc` vs `Math.floor`, a `%` that keeps the dividend's sign, `parseInt` vs `Number`, `for...in` vs `for...of`, map/filter/find chains, destructuring swaps, the default string sort, `sort` vs `toSorted`, `reduce`, character counts, `Array(n).fill([])` aliasing, shallow copy vs `structuredClone`, lower/upper bound, queue vs stack order, bracket matching, stable sort, sliding-window code, integer-key ordering, memo call counts, coin-change DP, grid BFS, heap push, permutations and the limits of float precision (2 ** 53 + k, 0.1 + 0.2).
- **Choose a language (DSA).** `queue:join` takes an optional `language`. DSA offers Python, JavaScript, C++ and Java: 120 generated questions each, verified by `python`, `node`, `g++` and `java` (JDK 11+ source-file mode). C++ snippets are shown without the `#include` lines and `using namespace std;`, and Java snippets without the `public class Main` wrapper; the runner adds both. Java has its own traps on purpose (== vs equals, the Integer cache, `1 + 2 + "3"`, int overflow, char arithmetic), because they are standard placement-test material. An arena shows the picker only when it has at least 10 questions per difficulty in two or more languages (`QuestionBank.languages`, sent in `arenas:status`). Because a match shares its questions, **language splits the queue** (with tier): a C++ player is matched with C++ players, and gets C++ code plus language-free concept questions. With few players online, bots fill the seats as usual.
- **Exit button (`match:leave` → `match:left`).** Leaving while still alive is a forfeit. You are knocked out at once and placed last among the players still in. You get no XP or coins for the match and lose `LEAVE_XP_PENALTY` (50) XP, never going below 0. In rated matches (ranked, no bots) you also lose `LEAVE_RATING_PENALTY` (20) rating on top of the last-place Elo. Leaving after you were knocked out is free: you only stop spectating. Either way the leaver gets no further events from that match, cannot rejoin it, and can queue again straight away. The penalty is written with the match summary when the match ends. Mongo uses an update pipeline so XP is clamped at 0 in the same atomic write.
- **Fonts.** Inter for text and Rajdhani for headings and buttons, both self-hosted through `@fontsource` (OFL), so there are no third-party font requests. Code keeps the system monospace font with ligatures off, so `<<` never renders as `≪`.
- **Friends.** Add a player by their 9-digit UID (search shows name, level, rank and character, never private fields) or straight from the standings on the result screen. Requests can be accepted, declined or cancelled; asking someone who already asked you accepts theirs. A friend shows as Online, In match or Offline, and changes are pushed live (`friend:presence`). Only the last tab closing counts as offline. Limits: 100 friends and 50 waiting requests each way (`shared/constants/social.js`). UID search is rate-limited (6, then one every 3 s) so UIDs can't be scraped. Storage is one `friendships` document per pair, keyed by both UIDs in sorted order, so a pair can never hold two links and two players asking each other at once end up friends, not duplicated. Events: `friend:search|request|respond|remove` in, `friends:update` (the whole list, small by design), `friend:presence` and `friend:search:result` out. The panel is a right-hand column on wide screens and a Friends button with a drawer on phones; it is hidden during a round.
- **Parties.** Invite online friends (up to 4 players) and land in the same match, still every player for themselves (a battle royale lobby, not a team mode). The inviter leads, and only the leader can start a search (`PARTY_LEADER_ONLY` otherwise). The whole party queues as one indivisible ticket, and the party's newest player sets the learning tier, so nobody meets questions beyond their own path. Any change to a party that is searching (someone joins, leaves or cancels) stops the search for everyone (`queue:cancelled`). Invites lapse after 60 s and carry a duration, not a time, because the client's clock may differ. Parties live in memory only. A player whose last tab closes leaves, and a party of one with nobody invited disbands. The lobby marks party members. Events: `party:invite|respond|leave` in, `party:update`, `party:invited` and `queue:cancelled` out. `queue:join` no longer takes a `partyId`, because the server knows your party.
- **Sounds** are synthesised with Web Audio (`client/src/lib/sound.js`): no audio files to download or license. Round start, the last five seconds while you haven't answered, lock-in, correct, wrong, a knockout, your own elimination, victory, match end, and a ping for friend and party notices. A speaker button on Home and in the match mutes them, remembered in this browser.
- **Leaderboards and profiles.** Two boards (`leaderboard:get`): Level (total XP, everyone) and Rank (rating, players with at least one ranked match). Each shows the top 50 plus your own position when you are lower down. A computed board is reused for 30 s, so a crowd opening the screen costs one Atlas query per board; your position is always fresh (one count query). Ties go to whoever played fewer matches. `profile:get` returns a public profile: name, UID, character, level, rating, matches, wins and XP, never email or block lists. Open it from a leaderboard row or a friend's name. Indexes: `users.xp` and `users.rating`.
- **`ENV_FILE`** picks another env file, and `ENV_FILE=none` reads none. Useful on a server, and for test runs that must not touch a developer's `server/.env`.
- **`clientSentAt` is validated but not stored yet.** It's for the cheat-detection log, which doesn't exist yet.

## Next

1. Client polish: tuning from real play (sound levels, timings).
2. More content toward 1,000 per arena (500 / 300 / 200): Core CS, Development and AI are done. DSA's Python path (1,006: 502 / 302 / 202) and JavaScript path (1,000: 500 / 300 / 200) are done; C++ and Java are at 777 each (380 / 232 / 165). Next: language-specific code questions to bring those two to 1,000.
3. Social next steps: block a player, a recent-players list, and team modes (squads) on top of parties.
4. Accounts follow-ups: password reset (needs an email sender), profile/leaderboard REST endpoints, per-user saved Battle Notes.
5. Not code: Oracle VM + overnight WebSocket check (PRD Day 1).
