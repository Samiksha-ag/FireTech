// Cybersecurity notes, part 2: XSS, CSRF, cryptography, sessions, secrets, headers, threat models, supply chain, response, privacy.
export default {
  xss: {
    icon: '📜',
    title: 'Cross-site scripting (XSS)',
    summary: 'XSS happens when an attacker gets their script to run on your site in other users\' browsers, where it can steal sessions or act as the user.',
    sections: [
      {
        heading: 'How it happens',
        text: 'User content (a comment, a username, a URL parameter) is inserted into the page as HTML without escaping. If it contains `<script>` or an `onerror=` attribute, the browser runs it as if your site wrote it.',
        example: 'A school notice board where anyone can pin notes. Someone pins a note that looks normal but has a hidden instruction everyone reading it follows.',
        code: '// unsafe\ncommentBox.innerHTML = comment.text;\n// safe\ncommentBox.textContent = comment.text;\n// React escapes by default:\n<p>{comment.text}</p>',
      },
      {
        heading: 'Defences',
        text: 'Escape output for the place it goes (HTML, attributes, URLs). Avoid `innerHTML` and `dangerouslySetInnerHTML`; if you must render HTML, sanitise it with a library like DOMPurify. Add a Content-Security-Policy header and keep session cookies `HttpOnly`.',
      },
    ],
    remember: ['Treat every user string as text, not HTML.', 'CSP is a strong second layer.', 'HttpOnly cookies cannot be read by scripts.'],
    mistakes: ['Sanitising input once and then trusting it everywhere.'],
  },

  csrf: {
    icon: '🎭',
    title: 'Cross-site request forgery (CSRF)',
    summary: 'CSRF tricks your browser into sending a request to a site where you are logged in, from a different, malicious site.',
    sections: [
      {
        heading: 'How it works',
        text: 'Browsers attach cookies automatically. If you are logged in to your bank and visit an evil page, a hidden form on that page can submit "transfer money" to the bank, and your cookie goes with it.',
        example: 'Someone slips a pre-signed cheque request into a pile of papers you are signing. You sign without noticing, and it is valid because it has your signature.',
      },
      {
        heading: 'Defences',
        text: '`SameSite=Lax` or `Strict` cookies are not sent on cross-site form posts. CSRF tokens (a secret value in each form that the attacker cannot know) are the classic fix. APIs that use an Authorization header instead of cookies are not affected.',
      },
    ],
    remember: ['SameSite cookies by default.', 'Never change data with GET.', 'Use tokens for cookie-based forms.'],
    mistakes: ['Letting a GET link like `/delete?id=5` delete things.'],
  },

  cryptography: {
    icon: '🔏',
    title: 'Cryptography basics',
    summary: 'Cryptography protects data with maths: encryption hides it, hashing fingerprints it, and signatures prove who sent it.',
    sections: [
      {
        heading: 'Symmetric and asymmetric',
        text: [
          'Symmetric (AES): the same key locks and unlocks. Fast, but both sides need the secret key.',
          'Asymmetric (RSA, elliptic curves): a public key locks, only the matching private key unlocks. Used to exchange keys safely and for signatures. HTTPS uses asymmetric crypto to agree on a symmetric key, then AES for the data.',
        ],
        example: 'A post-box: anyone can drop a letter in through the slot (public key), but only the postman with the key (private key) can open it.',
      },
      {
        heading: 'Hashing',
        text: 'A hash turns any input into a fixed-size fingerprint. You cannot reverse it, and a tiny change gives a totally different hash. Use SHA-256 for checking file integrity; use bcrypt/argon2 (slow on purpose) for passwords.',
        code: 'import hashlib\nhashlib.sha256(b"FireTech").hexdigest()',
      },
      {
        heading: 'Signatures',
        text: 'Signing with a private key lets anyone with the public key check that a message is genuine and unchanged. JWTs, software updates and Git commits can be signed.',
      },
    ],
    remember: ['Encryption is reversible with the key; hashing is not.', 'Never invent your own crypto.', 'Encoding (Base64) is not encryption.'],
    mistakes: ['Thinking Base64 hides data.', 'Hard-coding encryption keys in source code.'],
  },

  sessions: {
    icon: '🎟',
    title: 'Sessions and tokens',
    summary: 'After login, a session ID or token proves who you are on every request. Whoever holds it is treated as you, so it must be protected like a password.',
    sections: [
      {
        heading: 'Server sessions vs JWTs',
        text: 'Server session: a random ID in a cookie; the server looks up the session. Easy to revoke. JWT: a signed token holding the user ID and expiry; the server just checks the signature. Hard to revoke before it expires, so keep it short-lived.',
        example: 'A cinema ticket checked against the booking list at the door (server session) vs a hologram wristband anyone can verify by looking at it (JWT).',
      },
      {
        heading: 'Keeping them safe',
        text: 'Cookies: `HttpOnly` (no JavaScript access), `Secure` (HTTPS only), `SameSite`. Rotate the session ID at login, expire idle sessions, and let users log out of all devices.',
        code: 'Set-Cookie: sid=9f8a...; HttpOnly; Secure; SameSite=Lax; Max-Age=86400',
      },
    ],
    remember: ['A stolen token = a stolen account.', 'Short expiry + refresh tokens.', 'Verify JWT signature and algorithm.'],
    mistakes: ['Putting secrets in a JWT payload (it is only signed, not encrypted).', 'Accepting tokens with `alg: none`.'],
  },

  secrets: {
    icon: '🗝',
    title: 'Secrets and configuration',
    summary: 'API keys, database passwords and signing keys are secrets. They must never be in your code or Git history.',
    sections: [
      {
        heading: 'Where secrets belong',
        text: 'Keep them in environment variables, a `.env` file that is listed in `.gitignore`, or a secrets manager. The code reads them at runtime with `process.env.DB_URL`.',
        example: 'You do not write your ATM PIN on the card. You keep it in your head (or a safe place), separate from the card.',
        code: '# .gitignore\n.env\n\n// code\nconst db = process.env.MONGO_URL;',
      },
      {
        heading: 'If a secret leaks',
        text: 'Bots scan GitHub for keys within minutes. Deleting the file is not enough, because it stays in history. Rotate the secret immediately (make a new one and revoke the old), then clean the history.',
      },
      {
        heading: 'Frontend code is public',
        text: 'Anything in browser JavaScript, including "hidden" keys, can be read by anyone. Only public keys belong there; secret calls go through your server.',
      },
    ],
    remember: ['Never commit `.env`.', 'Leaked? Rotate first.', 'The browser cannot keep secrets.'],
    mistakes: ['Sharing a screenshot of a `.env` file.', 'Putting a payment secret key in React code.'],
  },

  'web-headers': {
    icon: '📋',
    title: 'Security headers and CORS',
    summary: 'HTTP response headers tell the browser to turn on extra protections. A few lines of configuration block whole classes of attacks.',
    sections: [
      {
        heading: 'The important ones',
        text: [
          '`Content-Security-Policy`: which sources scripts, styles and images may load from. Blocks most XSS.',
          '`Strict-Transport-Security`: always use HTTPS for this site.',
          '`X-Content-Type-Options: nosniff`: do not guess file types.',
          '`X-Frame-Options` / CSP `frame-ancestors`: stop your site being put inside another site\'s frame (clickjacking).',
          '`Referrer-Policy`: limit what URL information is sent to other sites.',
        ],
        example: 'Instructions posted for a building guard: "only these vans may deliver", "always use the main gate", "do not let anyone pose as staff".',
      },
      {
        heading: 'CORS is about reading, not blocking',
        text: 'CORS headers decide which other websites may read your API\'s responses in a browser. They are not a firewall: scripts and tools outside the browser ignore them. Allow only your own origins.',
      },
    ],
    remember: ['Libraries like Helmet set good defaults in Express.', 'Start CSP in report-only mode, then enforce.', 'CORS ≠ authentication.'],
    mistakes: ['`Access-Control-Allow-Origin: *` on an API that uses cookies.'],
  },

  'threat-modeling': {
    icon: '🗺',
    title: 'Threat modelling',
    summary: 'Threat modelling means thinking like an attacker before you build: what are we protecting, who might attack, how, and what will we do about it?',
    sections: [
      {
        heading: 'Four questions',
        text: '1) What are we building? (draw the data flow) 2) What can go wrong? 3) What are we going to do about it? 4) Did we do a good job?',
        example: 'Before a school trip, teachers think: where could a child get lost, what if the bus breaks down, who carries the first-aid kit. They plan before the trip, not during it.',
      },
      {
        heading: 'STRIDE',
        text: 'A checklist of threat types: Spoofing (pretending to be someone), Tampering (changing data), Repudiation (denying an action), Information disclosure, Denial of service, Elevation of privilege. Walk through each one for every part of the system.',
      },
      {
        heading: 'Trust boundaries',
        text: 'Mark where data crosses from less trusted to more trusted: browser → server, server → database, your code → a third-party API. Every crossing needs validation and authentication.',
      },
    ],
    remember: ['Do it at design time.', 'Focus on the most valuable assets.', 'Use STRIDE as a checklist.'],
    mistakes: ['Only thinking about outside attackers, not mistakes or insiders.'],
  },

  'supply-chain': {
    icon: '📦',
    title: 'Supply chain security',
    summary: 'Your app includes hundreds of packages written by others. A malicious or vulnerable dependency becomes your problem.',
    sections: [
      {
        heading: 'The risks',
        text: 'Known vulnerabilities in old versions, typosquatting (a fake package named `reacct`), a real maintainer\'s account being hacked to publish malware, and install scripts that run code on your machine.',
        example: 'A restaurant is only as safe as its suppliers. If the milk supplier is contaminated, every dish with milk is unsafe, however clean the kitchen is.',
      },
      {
        heading: 'Defences',
        text: 'Use a lock file and `npm ci`, run `npm audit` or Dependabot, add fewer and well-known dependencies, check package names carefully, and pin GitHub Actions to specific versions.',
        code: 'npm ci          # exact versions from the lock file\nnpm audit       # known vulnerabilities',
      },
    ],
    remember: ['Every dependency is code you trust.', 'Keep them updated.', 'Fewer dependencies, fewer risks.'],
    mistakes: ['Installing a package just because it had the right name in a search.'],
  },

  'cloud-security': {
    icon: '☁',
    title: 'Cloud security',
    summary: 'In the cloud, the provider secures the hardware and the platform; you secure your configuration, data, access and code. That is the shared responsibility model.',
    sections: [
      {
        heading: 'What usually goes wrong',
        text: 'Most cloud breaches come from misconfiguration: storage buckets left public, databases open to the internet, admin keys leaked, and accounts without MFA.',
        example: 'A building management company keeps the building safe, but if you leave your own flat door open, that is on you.',
      },
      {
        heading: 'Good practices',
        text: 'Least-privilege IAM roles, MFA on every account, no long-lived keys in code, private networks for databases, encryption at rest, logging turned on, and budget alerts to spot misuse (like crypto-mining on a stolen account).',
      },
    ],
    remember: ['Shared responsibility.', 'Private by default.', 'MFA on the root/admin account.'],
    mistakes: ['Using the root account for daily work.'],
  },

  'incident-response': {
    icon: '🚒',
    title: 'Detection and incident response',
    summary: 'Incident response is the plan for when something goes wrong: detect it, contain it, remove the cause, recover, and learn.',
    sections: [
      {
        heading: 'The phases',
        text: 'Preparation (backups, contacts, logs ready) → Detection (alerts, unusual logins) → Containment (disable the stolen key, isolate the server) → Eradication (remove the cause) → Recovery (restore and monitor) → Lessons learnt.',
        example: 'A fire drill: everyone knows the exits, who calls the fire brigade and where to gather. When a real fire starts, nobody has to think from scratch.',
      },
      {
        heading: 'Detection',
        text: 'You cannot respond to what you cannot see. Keep logs of logins, admin actions and errors; alert on unusual patterns like many failed logins, new admin users or sudden data exports.',
      },
    ],
    remember: ['Have a plan before you need it.', 'Contain first, investigate after.', 'Preserve logs as evidence.'],
    mistakes: ['Wiping the hacked server immediately and losing all evidence of how it happened.'],
  },

  privacy: {
    icon: '🙈',
    title: 'Privacy and compliance',
    summary: 'Privacy means people control their own personal data. Laws like India\'s DPDP Act 2023 and Europe\'s GDPR make that a legal duty for apps.',
    sections: [
      {
        heading: 'Key principles',
        text: 'Collect only what you need (data minimisation), use it only for the stated purpose, get clear consent, keep it only as long as needed, protect it, and let users see, correct and delete their data.',
        example: 'A gym asks for your name and phone number. If it also asked for your Aadhaar, salary and home photos, that would be far beyond what it needs.',
      },
      {
        heading: 'In practice',
        text: 'A clear privacy policy in simple words, a way to delete the account, no personal data in logs or analytics without need, and extra care for children\'s data.',
      },
    ],
    remember: ['Less data = less risk.', 'Consent must be clear and specific.', 'Users can ask to see and delete their data.'],
    mistakes: ['Collecting everything "in case it is useful later".'],
  },
};
