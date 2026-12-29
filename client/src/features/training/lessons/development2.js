// Development notes, part 2: coercion, scope, React, Docker, closures, CORS, async, Node, databases.
export default {
  coercion: {
    icon: '🔄',
    title: 'Type coercion',
    summary: 'JavaScript quietly converts values from one type to another when you mix them. Knowing the rules explains its strangest results.',
    sections: [
      {
        heading: 'The surprising rules',
        text: '`+` with a string joins text, so numbers become strings. Other maths operators (`-`, `*`, `/`) turn strings into numbers. `==` converts both sides before comparing.',
        example: 'A shopkeeper who hears "2" and "2" and writes "22" on the bill: he treated the numbers as words.',
        code: '"5" + 2      // "52"\n"5" - 2      // 3\n"5" * "2"    // 10\n[] + []      // ""\n0 == ""      // true\n0 === ""     // false',
      },
      {
        heading: 'Truthy and falsy',
        text: 'In an `if`, only these are false: `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`. Everything else is true, even `"0"`, `[]` and `{}`.',
      },
      {
        heading: 'Convert on purpose',
        text: 'Be explicit: `Number(x)`, `String(x)`, `Boolean(x)`. Use `??` to default only on null/undefined, because `||` also replaces 0 and "".',
        code: 'const count = 0;\ncount || 10    // 10  (0 was replaced!)\ncount ?? 10    // 0',
      },
    ],
    remember: ['Always use `===`.', '`NaN` is not equal to anything, even itself; use `Number.isNaN`.', 'Prefer `??` over `||` for defaults.'],
    mistakes: ['Adding form input values without `Number()`, getting "1020" instead of 30.'],
  },

  scope: {
    icon: '📦',
    title: 'Scope and hoisting',
    summary: 'Scope decides where a variable can be seen. `let` and `const` live inside the nearest `{ }` block; `var` lives in the whole function.',
    sections: [
      {
        heading: 'Block and function scope',
        text: 'A variable made with `let`/`const` inside `{ }` disappears outside it. Inner scopes can see outer variables, but not the other way round.',
        example: 'Rooms in a house: you can see the living-room clock from your bedroom door, but people in the living room cannot see inside your cupboard.',
        code: 'if (true) {\n  let secret = 42;\n  var leaky = 1;\n}\nleaky    // 1\nsecret   // ReferenceError',
      },
      {
        heading: 'Hoisting',
        text: 'Declarations are processed before the code runs. A `var` exists early but is `undefined`; `let`/`const` exist but cannot be touched until their line (the "temporal dead zone"). Function declarations are hoisted fully, so you can call them before they appear.',
      },
    ],
    remember: ['Use `let`/`const`, not `var`.', 'Closures capture variables from their scope.', 'Avoid global variables.'],
    mistakes: ['Using `var` in a loop with callbacks: every callback sees the final value.'],
  },

  react: {
    icon: '⚛',
    title: 'React',
    summary: 'React builds user interfaces from components: functions that take data (props) and return what the screen should look like. When data changes, React updates the screen for you.',
    sections: [
      {
        heading: 'Components and props',
        text: 'A component is a function that returns JSX (HTML-like code). Props are its inputs, passed from the parent. Components are reused like LEGO blocks.',
        example: 'A visiting-card template: the same design, filled with a different name and phone number each time.',
        code: 'function Badge({ name, level }) {\n  return <div className="badge">{name} · LV {level}</div>;\n}\n\n<Badge name="Riya" level={17} />',
      },
      {
        heading: 'State and re-rendering',
        text: 'State is data a component remembers between renders (`useState`). Calling the setter tells React to re-render with the new value. Never change state directly; always give a new value.',
        code: 'function Counter() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>Clicked {n}</button>;\n}',
      },
      {
        heading: 'Effects and keys',
        text: '`useEffect` runs side effects after rendering (fetching data, timers, subscriptions) and can return a clean-up function. In lists, give each item a stable `key` so React knows which item is which.',
      },
    ],
    remember: ['UI = function of state.', 'Data flows down via props; events flow up via callbacks.', 'Keys must be stable and unique, not the array index if items move.'],
    mistakes: ['Mutating state (`arr.push`) instead of `setArr([...arr, x])`.', 'Forgetting effect dependencies, causing stale data or infinite loops.'],
  },

  docker: {
    icon: '🐳',
    title: 'Docker',
    summary: 'Docker packages an app together with everything it needs (runtime, libraries, settings) into a container, so it runs the same on any machine.',
    sections: [
      {
        heading: 'Image and container',
        text: 'An image is the packed recipe (read-only). A container is a running copy of an image. You can run many containers from one image.',
        example: 'A tiffin service: the image is the standard menu and recipe; each container is one packed tiffin made from it. Every tiffin tastes the same in any office.',
      },
      {
        heading: 'Dockerfile',
        text: 'A Dockerfile lists the steps to build an image: start from a base, copy files, install dependencies, and say which command starts the app.',
        code: 'FROM node:22-slim\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nCMD ["node", "src/index.js"]',
      },
      {
        heading: 'Why it helps',
        text: 'It ends "it works on my machine" problems, makes deploys repeatable, and keeps apps isolated from each other. Containers are much lighter than full virtual machines because they share the host\'s kernel.',
      },
    ],
    remember: ['Image = template, container = running instance.', 'Containers are temporary: keep data in volumes or a database.', 'Copy package files first so the install step is cached.'],
    mistakes: ['Baking secrets into the image.', 'Running everything as root inside the container.'],
  },

  closures: {
    icon: '🎒',
    title: 'Closures',
    summary: 'A closure is a function that remembers the variables from the place it was created, even after that outer function has finished.',
    sections: [
      {
        heading: 'How it works',
        text: 'When a function is created inside another, it keeps a link to the outer variables. Every call of the outer function creates a fresh set of variables for that closure.',
        example: 'A student leaving school with a backpack: even after leaving the classroom, they still carry the notes they packed there.',
        code: 'function makeCounter() {\n  let count = 0;\n  return () => ++count;\n}\nconst next = makeCounter();\nnext(); next();   // 2\nconst other = makeCounter();\nother();          // 1  (its own count)',
      },
      {
        heading: 'What closures are used for',
        text: 'Private data (nothing outside can touch `count`), event handlers that remember settings, function factories, and React hooks, which rely on closures over each render\'s values.',
      },
    ],
    remember: ['A closure captures variables, not a snapshot of values.', 'Each call of the outer function gives new variables.', 'Stale closures in React come from old render values.'],
    mistakes: ['Expecting a closure to see an updated React state from a later render.', 'Creating closures in a `var` loop and getting the last value everywhere.'],
  },

  cors: {
    icon: '🚧',
    title: 'CORS',
    summary: 'CORS (Cross-Origin Resource Sharing) is how a server tells the browser which other websites are allowed to read its responses.',
    sections: [
      {
        heading: 'Same-origin policy',
        text: 'An origin is scheme + domain + port. By default, JavaScript on one origin cannot read responses from another. This stops a random site from reading your bank data using your logged-in cookies.',
        example: 'A school gatekeeper: a parent can pick up their own child, but a stranger needs a written permission letter from the parents.',
      },
      {
        heading: 'How the server allows it',
        text: 'The server sends headers like `Access-Control-Allow-Origin: https://myapp.com`. For non-simple requests (custom headers, PUT/DELETE, JSON bodies) the browser first sends an OPTIONS "preflight" request to ask permission.',
        code: 'Access-Control-Allow-Origin: https://firetech.example\nAccess-Control-Allow-Methods: GET, POST\nAccess-Control-Allow-Headers: Content-Type, Authorization',
      },
    ],
    remember: ['CORS is enforced by the browser, not the server.', 'It does not protect your API from curl or scripts.', 'Fix CORS on the server, not in the frontend.'],
    mistakes: ['Setting `Access-Control-Allow-Origin: *` together with credentials (not allowed, and unsafe).', 'Thinking CORS is a security layer for the API itself.'],
  },

  async: {
    icon: '⏳',
    title: 'Async: promises and await',
    summary: 'Slow work (network, files, timers) runs in the background. A Promise stands for a result that will arrive later; `await` waits for it without freezing the page.',
    sections: [
      {
        heading: 'Promises',
        text: 'A Promise is pending, then either fulfilled (with a value) or rejected (with an error). `.then` runs on success, `.catch` on failure.',
        example: 'Ordering food online: you get an order ID straight away (the promise). Later the food arrives (fulfilled) or the order is cancelled (rejected). Meanwhile you keep doing other things.',
      },
      {
        heading: 'async / await',
        text: '`await` pauses only this async function until the promise settles, then gives you the value. Wrap it in try/catch to handle errors.',
        code: 'async function loadUser(id) {\n  try {\n    const res = await fetch(`/api/users/${id}`);\n    if (!res.ok) throw new Error(`HTTP ${res.status}`);\n    return await res.json();\n  } catch (err) {\n    console.error("Could not load", err);\n  }\n}',
      },
      {
        heading: 'Running things in parallel',
        text: 'Awaiting one by one is slow when tasks do not depend on each other. Start them together with `Promise.all`, which fails if any one fails, or `Promise.allSettled`, which waits for all.',
        code: 'const [user, stats] = await Promise.all([getUser(), getStats()]);',
      },
    ],
    remember: ['An async function always returns a Promise.', 'Always handle rejections.', 'Use `Promise.all` for independent work.'],
    mistakes: ['Forgetting `await`, getting a Promise instead of the data.', 'Using `await` inside `forEach` (it does not wait); use `for…of` or `Promise.all`.'],
  },

  'event-loop': {
    icon: '🔃',
    title: 'The event loop',
    summary: 'JavaScript runs on one thread. The event loop picks the next job from a queue whenever the current code finishes, which is how one thread handles clicks, timers and network replies.',
    sections: [
      {
        heading: 'Call stack and queues',
        text: 'Your code runs on the call stack. When a timer fires or data arrives, its callback waits in a queue. Only when the stack is empty does the event loop take the next callback.',
        example: 'A single cashier at a shop: she serves one customer completely, then calls "next". Customers who arrive wait in line; nobody is served halfway.',
      },
      {
        heading: 'Microtasks first',
        text: 'Promise callbacks (microtasks) run before timer callbacks (macrotasks), right after the current code ends. That is why this prints 1, 4, 3, 2.',
        code: 'console.log(1);\nsetTimeout(() => console.log(2), 0);\nPromise.resolve().then(() => console.log(3));\nconsole.log(4);\n// 1 4 3 2',
      },
      {
        heading: 'Do not block',
        text: 'A long loop on the main thread freezes everything: no clicks, no rendering. Split heavy work into chunks, or move it to a Web Worker (or a worker thread in Node).',
      },
    ],
    remember: ['One thread, one job at a time.', 'Microtasks (promises) before macrotasks (timers).', '`setTimeout(fn, 0)` means "soon", not "now".'],
    mistakes: ['Expecting `setTimeout(…, 0)` to run before promise callbacks.', 'Doing heavy maths on the UI thread.'],
  },

  node: {
    icon: '🟩',
    title: 'Node.js',
    summary: 'Node.js runs JavaScript outside the browser, on servers and your computer. It is built for handling many connections at once without waiting on slow I/O.',
    sections: [
      {
        heading: 'Non-blocking I/O',
        text: 'While a file is read or a database replies, Node does not sit idle; it serves other requests and comes back when the data is ready. That makes it great for APIs, chat and real-time games.',
        example: 'A waiter who takes order after order and brings each dish when the kitchen is ready, instead of standing at one table until its food is cooked.',
      },
      {
        heading: 'Modules',
        text: 'Code is split into modules. Modern Node uses ES modules (`import` / `export`). Built-ins like `node:fs`, `node:http` and `node:path` cover files, servers and paths.',
        code: 'import { readFile } from "node:fs/promises";\nconst text = await readFile("notes.txt", "utf8");\nconsole.log(text.length);',
      },
      {
        heading: 'Environment',
        text: '`process.env` holds settings like ports and secrets, kept outside the code. Never hard-code passwords in source files.',
      },
    ],
    remember: ['Same language on client and server.', 'Great for I/O-heavy work, weak for long CPU-heavy work on the main thread.', 'Keep secrets in environment variables.'],
    mistakes: ['Using sync functions like `readFileSync` inside request handlers.', 'Unhandled promise rejections crashing the server.'],
  },

  express: {
    icon: '🚂',
    title: 'Express',
    summary: 'Express is a small Node.js framework for building web servers and APIs with routes and middleware.',
    sections: [
      {
        heading: 'Routes',
        text: 'A route matches a method and a path and sends a response. Path parameters like `:id` arrive in `req.params`; query strings in `req.query`; JSON bodies in `req.body`.',
        code: 'import express from "express";\nconst app = express();\napp.use(express.json());\n\napp.get("/api/users/:id", (req, res) => {\n  res.json({ id: req.params.id });\n});\napp.listen(3000);',
      },
      {
        heading: 'Middleware',
        text: 'Middleware are functions that run in order for each request. Each can read or change the request, end it with a response, or call `next()` to pass it on. Logging, auth checks, JSON parsing and rate limits are all middleware.',
        example: 'Airport security: check-in, then baggage scan, then passport control, then boarding. Any step can stop you; otherwise you move to the next.',
        code: 'function requireLogin(req, res, next) {\n  if (!req.user) return res.status(401).json({ error: "Login first" });\n  next();\n}\napp.get("/api/me", requireLogin, (req, res) => res.json(req.user));',
      },
    ],
    remember: ['Order of `app.use` matters.', 'Always validate `req.body`.', 'Add an error-handling middleware `(err, req, res, next)` at the end.'],
    mistakes: ['Forgetting to call `next()` or send a response, so the request hangs.', 'Sending two responses for one request.'],
  },

  databases: {
    icon: '🗃',
    title: 'Databases in apps',
    summary: 'Apps keep their data in a database. SQL databases store tables with fixed columns; NoSQL databases like MongoDB store flexible documents.',
    sections: [
      {
        heading: 'SQL vs NoSQL',
        text: 'SQL (PostgreSQL, MySQL): tables, strict schema, joins, strong transactions; great for related data like orders and payments. NoSQL (MongoDB): JSON-like documents, flexible shape; great when data is read as one whole object.',
        example: 'SQL is a spreadsheet with fixed columns for every row. MongoDB is a folder of forms where each form can have a few extra fields.',
      },
      {
        heading: 'Indexes',
        text: 'An index is a sorted lookup structure on a column, so the database finds rows without scanning the whole table. Index the fields you search and sort by; too many indexes slow down writes.',
        example: 'The index at the back of a textbook: you jump to page 214 instead of reading the whole book to find "recursion".',
      },
      {
        heading: 'Talking to it safely',
        text: 'Use parameterised queries or an ORM/ODM (Prisma, Mongoose) so user input is never pasted into a query. Use a connection pool instead of opening a new connection per request.',
        code: '// safe: the value is passed separately\nawait db.query("SELECT * FROM users WHERE email = $1", [email]);\n\n// Mongoose\nawait User.findOne({ email });',
      },
    ],
    remember: ['Choose SQL for relations and transactions, documents for flexible whole objects.', 'Index what you query.', 'Never build queries by joining strings.'],
    mistakes: ['N+1 queries: one query per item in a loop instead of one query for all.', 'No backups.'],
  },
};
