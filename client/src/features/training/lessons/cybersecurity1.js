// Cybersecurity notes, part 1: staying safe, passwords, phishing, networks, authentication, access, injection.
export default {
  'security-basics': {
    icon: '🛡',
    title: 'Security basics',
    summary: 'Security is about protecting three things: Confidentiality (only the right people see data), Integrity (data is not tampered with) and Availability (the system works when needed). This is the CIA triad.',
    sections: [
      {
        heading: 'The CIA triad',
        text: 'Every attack hits at least one: stealing data breaks confidentiality, changing marks in a database breaks integrity, and flooding a site until it falls over breaks availability.',
        example: 'A bank locker: only you can open it (confidentiality), nobody can swap your gold for fake gold (integrity), and you can get to it during bank hours (availability).',
      },
      {
        heading: 'Everyday habits',
        text: [
          'Update your OS, browser and apps: updates fix known holes.',
          'Use a password manager and turn on two-factor authentication (2FA).',
          'Do not install apps or extensions from unknown sources.',
          'Back up important files, so ransomware cannot hold them hostage.',
          'Be careful on public Wi-Fi; prefer HTTPS sites and your mobile data for banking.',
        ],
      },
      {
        heading: 'Defence in depth',
        text: 'Never rely on one protection. Layer them: strong passwords plus 2FA plus alerts plus backups. If one layer fails, the next one stops the attacker.',
        example: 'A house with a gate, a door lock, a safe inside and a guard dog: a thief has to beat all four.',
      },
    ],
    remember: ['Confidentiality, Integrity, Availability.', 'Updates and 2FA stop most attacks.', 'Layers, not a single wall.'],
    mistakes: ['Thinking "nobody would target me": most attacks are automated and hit everyone.'],
  },

  passwords: {
    icon: '🔑',
    title: 'Passwords',
    summary: 'A good password is long, unique for each site, and stored in a password manager. Length matters more than strange symbols.',
    sections: [
      {
        heading: 'Why reuse is the real danger',
        text: 'Sites get breached. Attackers take leaked email + password pairs and try them on every other site (credential stuffing). If you reuse a password, one leak opens all your accounts.',
        example: 'Using one key for your house, bike, locker and office: lose it once and everything is open.',
      },
      {
        heading: 'Strong passwords',
        text: 'A passphrase of four or more random words, like "mango-rocket-tiffin-cloud", is long, strong and easy to type. A password manager can generate and remember a unique one for every site.',
      },
      {
        heading: 'For developers',
        text: 'Never store passwords as plain text or with fast hashes like MD5 or SHA-1. Use a slow salted hash (bcrypt, scrypt, argon2), rate-limit login attempts, and check new passwords against known leaked lists.',
      },
    ],
    remember: ['Long and unique beats short and complex.', 'Use a password manager.', 'Turn on 2FA, preferably an authenticator app or passkey.'],
    mistakes: ['Writing passwords in a notes app or sharing them on chat.', 'Storing user passwords in plain text.'],
  },

  phishing: {
    icon: '🎣',
    title: 'Phishing and social engineering',
    summary: 'Phishing tricks people into giving away passwords, OTPs or money by pretending to be someone trusted. It targets the human, not the computer.',
    sections: [
      {
        heading: 'Spotting it',
        text: [
          'Urgency or fear: "Your account will be blocked in 2 hours!"',
          'A sender or link that is almost right: `sbi-secure-login.co` instead of the real site.',
          'Requests for OTPs, PINs or passwords. Real banks never ask for these.',
          'Too good to be true: "You won ₹50,000, pay ₹500 to claim."',
        ],
        example: 'A message from an unknown number: "Hi, I am your cousin, my phone broke, please send ₹5,000 to this UPI ID." Call the person on their known number before doing anything.',
      },
      {
        heading: 'Social engineering',
        text: 'Attackers also call pretending to be support staff, or walk into offices behind someone (tailgating). The defence is a habit: verify through a separate channel you already trust.',
      },
    ],
    remember: ['Never share an OTP with anyone.', 'Check the real domain before entering a password.', 'Verify unusual requests by calling back.'],
    mistakes: ['Approving a UPI "collect" request thinking you will receive money (approving always sends money).'],
  },

  'network-security': {
    icon: '🌐',
    title: 'Networks and HTTPS',
    summary: 'Data travels across many networks you do not control. HTTPS encrypts it so nobody on the way can read or change it.',
    sections: [
      {
        heading: 'What HTTPS gives you',
        text: 'TLS encrypts the traffic (privacy), detects tampering (integrity), and the certificate proves you are talking to the real site (authentication). The padlock does not mean the site is honest, only that the connection is private.',
        example: 'Sending a letter in a locked box that only the receiver can open, compared with a postcard anyone in the post office can read.',
      },
      {
        heading: 'Common network attacks',
        text: [
          'Man-in-the-middle: someone on the same Wi-Fi intercepts unencrypted traffic.',
          'DNS spoofing: you are sent to a fake site for a real name.',
          'DDoS: floods of traffic from many machines to knock a service offline.',
        ],
      },
      {
        heading: 'Firewalls and ports',
        text: 'A firewall allows only the traffic you expect: for a web server, ports 80 and 443 to the world and SSH (22) only from trusted places. Close everything else.',
      },
    ],
    remember: ['HTTPS everywhere.', 'Open only the ports you need.', 'A padlock means encrypted, not trustworthy.'],
    mistakes: ['Ignoring browser certificate warnings.', 'Exposing a database port to the internet.'],
  },

  authentication: {
    icon: '🪪',
    title: 'Authentication',
    summary: 'Authentication proves who someone is. Strong systems combine more than one factor and protect the login against guessing.',
    sections: [
      {
        heading: 'Factors',
        text: 'Something you know (password), something you have (phone, security key), something you are (fingerprint). Multi-factor authentication (MFA) needs two different kinds, so a stolen password alone is not enough.',
        example: 'An ATM needs your card (have) and your PIN (know). A thief with only one of them cannot withdraw money.',
      },
      {
        heading: 'Protecting the login',
        text: 'Rate-limit attempts per account and per IP, give the same message whether the email or the password was wrong (so attackers cannot discover which emails exist), and make OTPs short-lived and single-use.',
      },
      {
        heading: 'Passkeys and SSO',
        text: 'Passkeys use public-key cryptography tied to your device: nothing reusable is sent, so they resist phishing. Single sign-on ("Login with Google") lets a trusted provider handle authentication.',
      },
    ],
    remember: ['MFA blocks most account takeovers.', 'Rate-limit logins and OTP checks.', 'Expire OTPs quickly.'],
    mistakes: ['SMS OTP as the only factor for very sensitive accounts.', 'Error messages that reveal "this email is not registered".'],
  },

  'access-control': {
    icon: '🚪',
    title: 'Authorisation and access control',
    summary: 'Authorisation decides what a logged-in user is allowed to do. Broken access control is the number one web security risk in the OWASP Top 10.',
    sections: [
      {
        heading: 'Check every request',
        text: 'For each action, the server must check that this user can do this to this item. Changing `/orders/1001` to `/orders/1002` in the URL must not show someone else\'s order. This bug is called IDOR (insecure direct object reference).',
        example: 'A hotel key card opens only your room. If changing the number on the card opened room 205 too, the lock would be broken.',
        code: 'app.get("/api/orders/:id", requireLogin, async (req, res) => {\n  const order = await Order.findById(req.params.id);\n  if (!order || order.userId !== req.user.id) return res.sendStatus(404);\n  res.json(order);\n});',
      },
      {
        heading: 'Models',
        text: 'Role-based (RBAC): permissions come from roles like admin, moderator, player. Attribute-based (ABAC): rules on attributes like owner, team or time. Principle of least privilege: give only what is needed.',
      },
    ],
    remember: ['Deny by default.', 'Check ownership on the server.', 'Hiding a button is not access control.'],
    mistakes: ['Trusting a `role` or `userId` field sent by the client.'],
  },

  injection: {
    icon: '💉',
    title: 'Injection',
    summary: 'Injection happens when user input is treated as code: SQL, shell commands or database queries. The attacker\'s text changes what your program does.',
    sections: [
      {
        heading: 'SQL injection',
        text: 'If a query is built by joining strings, input like `\' OR \'1\'=\'1` turns "find this user" into "find every user". Parameterised queries send the data separately from the query, so it can never become code.',
        example: 'A form that says "Pay ₹___ to ___". If someone writes "₹1 to Riya, and also ₹10,000 to me" in the blank, and the clerk reads it as one instruction, that is injection.',
        code: '# vulnerable\ncur.execute(f"SELECT * FROM users WHERE email = \'{email}\'")\n# safe\ncur.execute("SELECT * FROM users WHERE email = %s", (email,))',
      },
      {
        heading: 'Other kinds',
        text: 'Command injection (input passed to a shell), NoSQL injection (objects like `{"$gt": ""}` in a MongoDB filter), and template injection. The rule is the same: never mix untrusted input into code; validate input types strictly.',
      },
    ],
    remember: ['Parameterised queries, always.', 'Validate the type and shape of input (schemas).', 'Avoid running shell commands with user input.'],
    mistakes: ['"Escaping" by hand instead of using parameters.', 'Passing `req.body` straight into a database filter.'],
  },
};
