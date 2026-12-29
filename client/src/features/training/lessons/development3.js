// Development notes, part 3: TypeScript, testing, auth, security, performance, DevOps, architecture, real-time.
export default {
  typescript: {
    icon: '🔷',
    title: 'TypeScript',
    summary: 'TypeScript is JavaScript with types. It checks your code before it runs and catches mistakes like passing a string where a number was expected.',
    sections: [
      {
        heading: 'Adding types',
        text: 'You describe the shape of data with types and interfaces. The compiler warns you when the code does not match, and your editor can autocomplete fields. The types are removed when it compiles to plain JavaScript.',
        example: 'A form with labelled boxes ("Age: numbers only"). You find out you made a mistake while filling it, not after the form is rejected days later.',
        code: 'interface User {\n  name: string;\n  level: number;\n  email?: string;        // optional\n}\nfunction greet(u: User): string {\n  return `Hi ${u.name}`;\n}\ngreet({ name: "Riya" });  // error: level is missing',
      },
      {
        heading: 'Unions and narrowing',
        text: 'A union type says a value can be one of several types. Checks like `typeof` or `if (x)` narrow it, so TypeScript knows which one you have inside the branch.',
        code: 'function show(id: string | number) {\n  if (typeof id === "number") return id.toFixed(0);\n  return id.toUpperCase();\n}',
      },
    ],
    remember: ['Types are checked at compile time only, so still validate data from outside.', 'Avoid `any`; use `unknown` and narrow it.', 'Generics (`Array<T>`) make reusable typed code.'],
    mistakes: ['Silencing errors with `as any`.', 'Trusting API responses to match your types without checking.'],
  },

  testing: {
    icon: '🧪',
    title: 'Testing',
    summary: 'Tests are small programs that check your code does what it should. They catch bugs early and let you change code without fear.',
    sections: [
      {
        heading: 'Kinds of tests',
        text: 'Unit tests check one small function. Integration tests check pieces working together (an API with its database). End-to-end tests drive the real app like a user would. Have many unit tests, fewer integration tests and a few end-to-end tests.',
        example: 'Building a car: test each part (unit), test the engine with the gearbox (integration), then take the whole car for a test drive (end-to-end).',
      },
      {
        heading: 'Arrange, act, assert',
        text: 'Set up the input, run the code, then check the result. One clear behaviour per test, named so a failure tells you what broke.',
        code: 'import { test } from "node:test";\nimport assert from "node:assert/strict";\n\ntest("GST is added at 18%", () => {\n  const total = withGst(100);   // act\n  assert.equal(total, 118);     // assert\n});',
      },
      {
        heading: 'What to test',
        text: 'The normal case, edge cases (empty, zero, huge, negative), and error cases. When you fix a bug, first write a test that fails because of it.',
      },
    ],
    remember: ['Test behaviour, not internal details.', 'Fast tests get run; slow tests get skipped.', 'A failing test is useful: it found something.'],
    mistakes: ['Tests that depend on each other\'s order.', 'Tests with no assertions.'],
  },

  auth: {
    icon: '🔐',
    title: 'Authentication and authorisation',
    summary: 'Authentication checks who you are (login). Authorisation checks what you are allowed to do (permissions). Every request needs both.',
    sections: [
      {
        heading: 'Storing passwords',
        text: 'Never store passwords as plain text. Store a slow, salted hash (bcrypt, scrypt or argon2). At login, hash what the user typed and compare. Even you cannot see their password.',
        example: 'A fingerprint lock stores a pattern of your finger, not your finger itself. A thief who steals the pattern still does not have your hand.',
        code: 'import bcrypt from "bcrypt";\nconst hash = await bcrypt.hash(password, 12);\nconst ok = await bcrypt.compare(typed, hash);',
      },
      {
        heading: 'Sessions and tokens',
        text: 'After login the server gives proof you logged in: a session ID in a cookie (server keeps the session), or a signed token like a JWT (the token itself carries your ID). Cookies should be `HttpOnly`, `Secure` and `SameSite`.',
        example: 'A wristband at a concert: you show your ticket once at the gate, then the band proves you belong for the rest of the night.',
      },
      {
        heading: 'Check permission on the server',
        text: 'Hiding a button is not security. Every API route must check that this user may do this action on this item, e.g. that you own the order you are cancelling.',
      },
    ],
    remember: ['AuthN = who, AuthZ = what.', 'Hash passwords with bcrypt/argon2.', 'Check permissions on every request, on the server.'],
    mistakes: ['Storing JWTs in localStorage where any injected script can read them.', 'Trusting a `userId` sent by the client.'],
  },

  'web-security': {
    icon: '🛡',
    title: 'Web security basics',
    summary: 'Most web attacks come from trusting input: injected scripts (XSS), injected queries (SQL injection), and forged requests (CSRF).',
    sections: [
      {
        heading: 'XSS',
        text: 'If user text is put into the page as HTML, an attacker can sneak in a `<script>` that runs in other users\' browsers. Always escape output; React escapes `{text}` for you, but `dangerouslySetInnerHTML` does not.',
        example: 'A notice board where anyone can pin a note. If someone pins a "note" that is really a trap, everybody who reads it gets caught.',
      },
      {
        heading: 'Injection',
        text: 'Building a SQL query by joining strings lets input like `\' OR 1=1 --` change the query. Use parameterised queries, always.',
        code: '// unsafe\ndb.query(`SELECT * FROM users WHERE name = \'${name}\'`);\n// safe\ndb.query("SELECT * FROM users WHERE name = $1", [name]);',
      },
      {
        heading: 'CSRF and other defences',
        text: 'CSRF tricks your browser into sending a request to a site you are logged into. `SameSite` cookies and CSRF tokens stop it. Also: HTTPS everywhere, rate limits on logins, and security headers like Content-Security-Policy.',
      },
    ],
    remember: ['Validate input, escape output.', 'Parameterised queries only.', 'Keep dependencies updated.'],
    mistakes: ['Showing detailed stack traces to users.', 'Validating only in the browser.'],
  },

  performance: {
    icon: '⚡',
    title: 'Web performance',
    summary: 'A fast app loads less, does less work on the main thread, and shows something useful as early as possible.',
    sections: [
      {
        heading: 'Load less',
        text: 'Compress and resize images (WebP/AVIF), split JavaScript so each page loads only what it needs (lazy `import()`), and remove unused libraries. Every kilobyte costs more on slow mobile data.',
        example: 'Packing for a trip: carry only what you need today instead of dragging the whole wardrobe to every stop.',
        code: 'const Chart = lazy(() => import("./Chart.jsx"));   // loaded only when shown',
      },
      {
        heading: 'Measure first',
        text: 'Use the browser DevTools Performance tab and Lighthouse. Key numbers: LCP (when main content appears), INP (how fast it reacts to taps) and CLS (how much the layout jumps).',
      },
      {
        heading: 'Do less work',
        text: 'Avoid re-rendering huge lists (virtualise them), debounce search-as-you-type, and memoise expensive calculations. On the server: add indexes and avoid N+1 queries.',
      },
    ],
    remember: ['Measure before optimising.', 'Images are usually the biggest win.', 'Lazy-load what is not on the first screen.'],
    mistakes: ['Shipping a 2 MB JavaScript bundle for a simple page.', 'Optimising code that is not the bottleneck.'],
  },

  caching: {
    icon: '🧊',
    title: 'Caching',
    summary: 'A cache keeps a copy of data close by so the next request is answered faster, without redoing the slow work.',
    sections: [
      {
        heading: 'Where caches live',
        text: 'In the browser (HTTP cache, service worker), on a CDN near the user, in server memory or Redis, and inside the database. Each layer saves a trip to the slower one behind it.',
        example: 'Keeping a water bottle on your desk instead of walking to the kitchen every time you are thirsty.',
      },
      {
        heading: 'HTTP cache headers',
        text: '`Cache-Control: max-age=31536000, immutable` for files whose names contain a hash (they never change). `no-cache` for HTML, so the browser checks for a new version every time.',
        code: 'Cache-Control: public, max-age=31536000, immutable   # /assets/index-3fa9c.js\nCache-Control: no-cache                              # index.html',
      },
      {
        heading: 'The hard part: staleness',
        text: 'A cache can serve old data. Decide how stale is acceptable, set an expiry (TTL), and clear or update the cache when the data changes.',
      },
    ],
    remember: ['Cache what is read often and changes rarely.', 'Always set an expiry.', 'Hashed file names make long caching safe.'],
    mistakes: ['Caching private user data on a shared CDN.', 'Never invalidating, so users see old data for hours.'],
  },

  'ci-cd': {
    icon: '🔁',
    title: 'CI/CD',
    summary: 'Continuous Integration runs your tests automatically on every push. Continuous Delivery/Deployment ships passing code to users automatically.',
    sections: [
      {
        heading: 'Continuous integration',
        text: 'On every push or pull request, a server (GitHub Actions, for example) installs the project, runs linters, tests and the build. A red cross means "do not merge yet".',
        example: 'A quality-check counter in a factory: every item is inspected before it is packed, so a broken one never reaches a shop.',
        code: '# .github/workflows/ci.yml\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci\n      - run: npm test',
      },
      {
        heading: 'Continuous deployment',
        text: 'After CI passes on main, the pipeline builds and deploys automatically. Small, frequent releases are safer than one huge release, because a problem is easy to find and roll back.',
      },
    ],
    remember: ['Every push gets tested.', 'Keep the pipeline fast.', 'Secrets go in the CI secret store, never in the repo.'],
    mistakes: ['Ignoring flaky tests until nobody trusts the pipeline.'],
  },

  cloud: {
    icon: '☁',
    title: 'The cloud',
    summary: 'The cloud means renting computers, storage and services from a provider (AWS, Azure, Google Cloud, Oracle) instead of buying and running your own.',
    sections: [
      {
        heading: 'IaaS, PaaS, SaaS',
        text: 'IaaS: you rent virtual machines and manage the OS yourself. PaaS: you give your code and the platform runs it. SaaS: you just use finished software (Gmail, Notion).',
        example: 'Food: IaaS is renting a kitchen, PaaS is a restaurant that cooks your recipe, SaaS is ordering a ready meal.',
      },
      {
        heading: 'Key ideas',
        text: 'Pay for what you use, scale up or down in minutes, and run in regions close to your users. Managed services (databases, queues, storage) save you from running them yourself.',
      },
      {
        heading: 'Watch the risks',
        text: 'Costs can surprise you, so set budget alerts. Misconfigured storage buckets or open ports are a top cause of leaks: lock things down by default.',
      },
    ],
    remember: ['Set budget alerts on day one.', 'Least privilege for every account and key.', 'Back up data outside the one machine.'],
    mistakes: ['Leaving a database open to the whole internet.', 'Forgetting a big instance running after a demo.'],
  },

  'web-architecture': {
    icon: '🏛',
    title: 'Architecture for web apps',
    summary: 'Architecture is how an app is split into parts and how those parts talk. Good structure keeps an app easy to change as it grows.',
    sections: [
      {
        heading: 'Layers',
        text: 'A common split: routes/controllers (HTTP in and out), services (the business rules), and repositories (database access). Each layer only talks to the one below it.',
        example: 'A restaurant: the waiter takes orders (routes), the chef decides how to cook (services), and the store room keeps ingredients (repository). The waiter never goes into the store room.',
      },
      {
        heading: 'Monolith vs microservices',
        text: 'A monolith is one deployable app: simple to build, test and deploy, and right for most teams. Microservices split it into many small services that deploy separately; they help big teams but add network calls, failures and operations work.',
      },
      {
        heading: 'Rendering choices',
        text: 'SPA (client renders everything), SSR (server sends ready HTML), SSG (pages built ahead of time). Choose by how dynamic the pages are and how much SEO and first-load speed matter.',
      },
    ],
    remember: ['Start with a well-structured monolith.', 'Keep business rules out of route handlers.', 'Design for change, not for imaginary scale.'],
    mistakes: ['Splitting into microservices on day one.', 'Putting database queries straight inside UI code.'],
  },

  realtime: {
    icon: '📡',
    title: 'Real-time apps',
    summary: 'Real-time apps push updates to users instantly: chat, live scores, multiplayer games. They keep a connection open instead of asking again and again.',
    sections: [
      {
        heading: 'Polling vs WebSockets',
        text: 'Polling asks the server "anything new?" every few seconds: simple but wasteful and slow. A WebSocket is one long-lived two-way connection: either side can send at any time with very little delay.',
        example: 'Polling is a child asking "Are we there yet?" every minute. A WebSocket is the driver simply announcing "We have arrived" when it happens.',
        code: 'io.on("connection", (socket) => {\n  socket.on("chat", (msg) => {\n    io.to(socket.data.room).emit("chat", msg);\n  });\n});',
      },
      {
        heading: 'The server is the referee',
        text: 'In games and live apps, the server decides what is true (scores, timers, who answered first). Clients only send intentions. This stops cheating and keeps everyone in sync.',
      },
      {
        heading: 'Reconnects',
        text: 'Mobile connections drop. Clients must reconnect and catch up on what they missed; the server should treat messages as possibly repeated.',
      },
    ],
    remember: ['WebSockets for two-way, low-delay updates.', 'Never trust the client in multiplayer.', 'Plan for disconnects.'],
    mistakes: ['Sending the whole state on every tiny change.', 'Not validating socket messages like you validate HTTP bodies.'],
  },

  scaling: {
    icon: '📶',
    title: 'Scaling web apps',
    summary: 'Scaling means handling more users. You can use a bigger machine (vertical) or more machines (horizontal), and remove bottlenecks along the way.',
    sections: [
      {
        heading: 'Vertical and horizontal',
        text: 'Vertical: more CPU and RAM on one server; easy, but there is a ceiling and one point of failure. Horizontal: many servers behind a load balancer; needs the app to be stateless so any server can handle any request.',
        example: 'A busy chai stall: vertical is a bigger kettle; horizontal is opening three more stalls with a person directing the queue.',
      },
      {
        heading: 'Common steps',
        text: 'Add caching, move slow jobs to a background queue, add database indexes and read replicas, and put static files on a CDN. For WebSockets across many servers, use a shared adapter (like Redis) so messages reach users on other servers.',
      },
    ],
    remember: ['Find the bottleneck first.', 'Keep app servers stateless.', 'The database is usually the hardest part to scale.'],
    mistakes: ['Storing sessions in one server\'s memory, then adding a second server.'],
  },
};
