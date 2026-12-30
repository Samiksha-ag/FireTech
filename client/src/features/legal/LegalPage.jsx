// /privacy and /terms: plain pages outside the game, readable before signing up.
// They describe what the code actually does; update them with any change to
// what is stored. The contact address comes from VITE_CONTACT_EMAIL at build
// time, so no personal address lives in the repo.

const CONTACT = import.meta.env.VITE_CONTACT_EMAIL || null;
const UPDATED = '22 December 2026';

function Contact() {
  return CONTACT ? (
    <a className="text-accent underline" href={`mailto:${CONTACT}`}>
      {CONTACT}
    </a>
  ) : (
    <span>the FireTech team (a contact address will be listed here before public launch)</span>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-6">
      <h2 className="font-display text-xl font-bold uppercase tracking-wide">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-fg/90">{children}</div>
    </section>
  );
}

function Privacy() {
  return (
    <>
      <p className="text-sm text-muted">
        FireTech is a free quiz battle game for learning tech skills. This page says what it stores about you, why, and what you can do about it.
      </p>
      <Section title="What we store">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Your account:</b> your email, your username, a 9-digit gaming UID, and your password as a scrypt hash. The password itself is never
            stored or logged.
          </li>
          <li>
            <b>Your progress:</b> XP, level, coins, rating, matches played, wins, your chosen character, your placement test results (the level reached in each arena, and when), which missed questions you have since got right in practice, the chapters you passed in practice, the learning track you follow, the abilities you chose to bring to casual matches, and your Daily Showdown streak (the last day you played, your current and best streak), the number of matches you played this season and your rating when it began, and when you last played a ranked match.
          </li>
          <li>
            <b>Your college (only if you verified one while Campus Wars was open; new verifications are closed):</b> your college's email domain (for example iitb.ac.in), your graduation year, when you verified, and a
            one-way fingerprint (a hash) of your college email, so the same email can't verify a second account. The email itself is used once, to send you the code, and is
            not stored. Your college is shown on your public profile and counts toward your college's place on the campus boards. If you join a College War, the result is kept with the match, and the war standings show only colleges, never players.
          </li>
          <li>
            <b>Community questions (only if you write or review one):</b> the questions you send, with when you sent them, and your reviews of others' questions (approve or
            reject, and why). Reviewers never see who wrote a question. An accepted question is played by everyone and shows your username in Battle Notes. If you delete your
            account, questions still in review are deleted and your reviews are taken back; accepted questions stay in the game without your name.
          </li>
          <li>
            <b>Your skill card (only if you make it public):</b> a random link id and when you made it public. Anyone with the link sees your username, character, level, college,
            rank and your ranked-match numbers per arena (matches, wins, accuracy). Never your email. Making it private again stops the link at once, and the card is deleted
            with your account.
          </li>
          <li>
            <b>Matches:</b> who played, placements, scores, which option each player chose each round and how long each answer took, so results and
            rewards can be checked. Answer timings are checked automatically for patterns no person can produce (kept 180 days); a match that
            looks wrong is shown to a moderator, and nothing happens to your account without one.
          </li>
          <li>
            <b>Friends, blocks and reports:</b> your friends list and requests, the players you blocked, reports you file about other players (who,
            why and when), and any action a moderator takes on your account (a rename or a suspension) with its reason.
          </li>
          <li>
            <b>Likes:</b> the likes you give players of your matches (one per player per match: who, whom, which match and when). A profile
            shows only the total, never who liked.
          </li>
          <li>
            <b>Chat and voice:</b> team and party chat messages are passed to your teammates and not saved. The server keeps your last few typed
            lines in memory for 30 minutes, so that if someone reports you for chat, the report includes what you actually wrote; that report is
            then kept like any other. Links, emails, phone numbers and social handles are hidden from messages, and abuse is masked. Voice goes
            directly between players&apos; browsers (or through an encrypted relay when a network needs one). It never reaches our server and is
            never recorded.
          </li>
          <li>
            <b>Sign-in sessions:</b> a sign-in token kept in a secure, httpOnly cookie for 30 days. The server stores only a hash of it.
          </li>
        </ul>
      </Section>
      <Section title="What we don't do">
        <ul className="list-disc space-y-1 pl-5">
          <li>No ads, no third-party analytics or tracking scripts, no selling or sharing of your data.</li>
          <li>
            We count visits only as daily totals: page views, unique visitors, players online, sign-ups and matches played. A visitor is
            told apart for one day by a hash of their IP address and browser with a random key that is never saved and changes every day,
            so it can&apos;t be traced back to you or linked across days. Only the totals are stored. Browsers set to &quot;Do Not
            Track&quot; or Global Privacy Control are not counted at all.
          </li>
          <li>Fonts and sounds are part of the app, so no third-party service sees your visit.</li>
          <li>
            Your IP address is used only in memory, to slow down abuse (too many sign-ups or wrong passwords) and for the daily visitor count
            above. It is not saved to the database.
          </li>
        </ul>
      </Section>
      <Section title="What other players see">
        Your username, UID, character, level, rank, match stats and whether you are online. Never your email.
      </Section>
      <Section title="Your browser">
        Besides the sign-in cookie, the app keeps a few things in your browser: sound on or off and your language choice per arena (local storage),
        and the match you are in, so a reload can rejoin it (this tab only). Clearing site data removes them.
      </Section>
      <Section title="Where it lives">
        The game server runs on Oracle Cloud and the database on MongoDB Atlas. Data may be stored outside your country.
      </Section>
      <Section title="Your choices">
        You can change your password or delete your account yourself under Account on the home screen. For a copy of your data, or if you can&apos;t
        sign in, write to <Contact />; we answer within 30 days. Deleting an account removes your email, password hash, profile, friends, blocks,
        reports, likes (given and received) and sessions. Results of matches other players took part in are kept, so their
        history stays correct.
      </Section>
      <Section title="Age">
        FireTech is meant for people aged 13 and over. If you are under 18 and live where the law requires it (India included), use FireTech only with
        a parent&apos;s or guardian&apos;s permission.
      </Section>
      <Section title="Changes">If this policy changes, the date below changes too, and big changes are announced in the game.</Section>
    </>
  );
}

function Terms() {
  return (
    <>
      <p className="text-sm text-muted">By creating an account or playing FireTech, you agree to these terms.</p>
      <Section title="Play fair">
        <ul className="list-disc space-y-1 pl-5">
          <li>No scripts, bots, answer-lookup tools or automation of any kind.</li>
          <li>No second accounts to boost a rank, and no deliberately losing to help someone else.</li>
          <li>Don&apos;t attack, overload or probe the service, and don&apos;t try to read other players&apos; data.</li>
        </ul>
      </Section>
      <Section title="Names and behaviour">
        Choose a username that isn&apos;t offensive and doesn&apos;t pretend to be staff or another player. In chat and voice, no abuse,
        harassment, hate, sexual talk, or asking anyone for their number, socials or address. Use reports honestly. We may rename an
        account, reset its rank or suspend it for breaking these terms.
      </Section>
      <Section title="Your account">
        Keep your password to yourself; you are responsible for what happens on your account. Your account is personal and can&apos;t be sold or
        transferred.
      </Section>
      <Section title="The game">
        FireTech is free. Coins and XP have no money value and can&apos;t be exchanged. Questions are checked carefully (generated ones by running
        their code), but mistakes can happen: report them and we will fix them. Features may change, and the service may be paused or ended.
      </Section>
      <Section title="No warranty">
        FireTech is provided as it is, without guarantees of being available or error-free. As far as the law allows, we are not liable for any loss
        from using it.
      </Section>
      <Section title="Contact">
        Questions about these terms: <Contact />.
      </Section>
    </>
  );
}

export default function LegalPage({ kind }) {
  const privacy = kind === 'privacy';
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <a href="/" className="text-sm text-muted hover:text-fg">
        ← Back to FireTech
      </a>
      <h1 className="mt-4 font-display text-4xl font-bold uppercase tracking-wider">{privacy ? 'Privacy policy' : 'Terms of use'}</h1>
      <div className="mt-4">{privacy ? <Privacy /> : <Terms />}</div>
      <p className="mt-8 text-xs text-muted">Last updated {UPDATED}.</p>
      <p className="mt-2 text-xs text-muted">
        {privacy ? (
          <a href="/terms" className="underline">
            Terms of use
          </a>
        ) : (
          <a href="/privacy" className="underline">
            Privacy policy
          </a>
        )}
      </p>
    </main>
  );
}
