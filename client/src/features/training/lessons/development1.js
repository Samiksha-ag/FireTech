// Development notes, part 1: JavaScript basics, HTML/CSS, tools, objects.
export default {
  types: {
    icon: '🏷',
    title: 'JavaScript types',
    summary: 'JavaScript has a handful of basic types: number, string, boolean, null, undefined, bigint, symbol, plus objects (which include arrays and functions).',
    sections: [
      {
        heading: 'Primitives and objects',
        text: 'Primitives (number, string, boolean, null, undefined, bigint, symbol) are simple values, copied when assigned. Objects, arrays and functions are shared by reference.',
        example: 'A primitive is like writing your marks on a slip and giving a photocopy. An object is like sharing the link to one Google Sheet: everyone edits the same one.',
        code: 'typeof 42          // "number"\ntypeof "hi"        // "string"\ntypeof undefined   // "undefined"\ntypeof null        // "object"  (a famous old bug)\ntypeof []          // "object"\nArray.isArray([])  // true',
      },
      {
        heading: 'null vs undefined',
        text: '`undefined` means "nothing was ever set here" (a missing property, a variable with no value). `null` means "empty on purpose": someone set it to nothing.',
        example: 'An empty chair nobody planned for is undefined. A chair with a "Reserved: empty" card on it is null.',
      },
      {
        heading: 'let, const and var',
        text: 'Use `const` by default, `let` when the value must change, and avoid `var` (it ignores block scope). `const` stops re-assignment, not changes inside: a const array can still be pushed to.',
        code: 'const list = [1];\nlist.push(2);      // fine\nlist = [];         // TypeError: assignment to constant',
      },
    ],
    remember: ['There is only one number type: 64-bit floats (plus BigInt).', '`typeof null` is "object".', 'Prefer `const`, then `let`.'],
    mistakes: ['Checking arrays with `typeof` (use `Array.isArray`).', 'Thinking `const` makes an object frozen.'],
  },

  strings: {
    icon: '🔤',
    title: 'Strings in JavaScript',
    summary: 'Strings hold text. In JavaScript they are immutable, and template literals make building text easy.',
    sections: [
      {
        heading: 'Template literals',
        text: 'Backtick strings can span lines and insert values with `${…}`. They are easier to read than joining with `+`.',
        example: 'A WhatsApp message template: "Hi ___, your order ___ is on the way". The blanks get filled in for each customer.',
        code: 'const name = "Riya", n = 3;\n`Hi ${name}, you have ${n} new messages`',
      },
      {
        heading: 'Useful methods',
        text: 'Methods return new strings and never change the original: `slice`, `toUpperCase`, `trim`, `split`, `includes`, `replaceAll`, `padStart`.',
        code: '"  hello ".trim()           // "hello"\n"a,b,c".split(",")          // ["a","b","c"]\n"7".padStart(3, "0")        // "007"\n"FireTech".includes("Tech") // true',
      },
    ],
    remember: ['Strings are immutable.', 'Use template literals for building text.', '`str.length` counts UTF-16 units; some emoji count as 2.'],
    mistakes: ['Expecting `s.toUpperCase()` to change `s` itself.', 'Comparing strings that only differ in case or spaces.'],
  },

  arrays: {
    icon: '🗂',
    title: 'Array methods',
    summary: 'JavaScript arrays come with powerful methods: map, filter, reduce, find, some, every. They replace most hand-written loops.',
    sections: [
      {
        heading: 'map, filter, reduce',
        text: '`map` turns each item into a new item. `filter` keeps items that pass a test. `reduce` combines all items into one value. All three return new values and leave the original array alone.',
        example: 'A fruit stall: `map` peels every fruit, `filter` throws away the bad ones, `reduce` puts them all into one fruit salad.',
        code: 'const prices = [120, 40, 300];\nprices.map((p) => p * 1.18)        // add GST\nprices.filter((p) => p > 100)      // [120, 300]\nprices.reduce((sum, p) => sum + p, 0)  // 460',
      },
      {
        heading: 'Methods that change the array',
        text: '`push`, `pop`, `shift`, `unshift`, `splice`, `sort` and `reverse` change the array in place. The newer `toSorted`, `toReversed` and `with` return copies instead.',
      },
      {
        heading: 'Sorting numbers',
        text: '`sort()` with no argument sorts as text, so `[10, 9, 1].sort()` gives `[1, 10, 9]`. Pass a compare function for numbers.',
        code: '[10, 9, 1].sort((a, b) => a - b)   // [1, 9, 10]',
      },
    ],
    remember: ['`map` / `filter` return new arrays.', '`find` returns the first match or `undefined`.', 'Always give `sort` a compare function for numbers.'],
    mistakes: ['Forgetting the initial value in `reduce`.', 'Using `map` just to loop (use `forEach` or `for…of`).'],
  },

  javascript: {
    icon: '🟨',
    title: 'How JavaScript runs',
    summary: 'JavaScript is the language of the web. It runs in the browser (and in Node.js on servers), one line at a time on a single thread.',
    sections: [
      {
        heading: 'Where it runs',
        text: 'Every browser has a JavaScript engine (V8 in Chrome and Edge). HTML gives the structure, CSS the looks, and JavaScript the behaviour: clicks, fetching data, updating the page.',
        example: 'A house: HTML is the walls and rooms, CSS is the paint and furniture, JavaScript is the electricity that makes the lights and fan work.',
      },
      {
        heading: 'Functions are values',
        text: 'Functions can be stored in variables, passed to other functions and returned from them. Arrow functions `(x) => x * 2` are a short way to write them.',
        code: 'const greet = (name) => `Hi ${name}`;\n[1, 2, 3].map((n) => n * 2);   // pass a function\nbutton.addEventListener("click", () => alert("hi"));',
      },
      {
        heading: 'Equality',
        text: '`===` compares value and type with no conversion. `==` converts types first, which gives surprises like `"0" == false` being true. Always use `===`.',
      },
    ],
    remember: ['Use `===`, not `==`.', 'Single-threaded: long work freezes the page.', 'Functions are first-class values.'],
    mistakes: ['Forgetting `return` in a multi-line arrow function with braces.', 'Missing `await` on an async call.'],
  },

  html: {
    icon: '📄',
    title: 'HTML',
    summary: 'HTML describes the structure and meaning of a page with tags: headings, paragraphs, links, images, forms, buttons.',
    sections: [
      {
        heading: 'Elements and attributes',
        text: 'An element is an opening tag, content and a closing tag. Attributes give extra details, like the address of a link or the source of an image.',
        example: 'A newspaper: there is a headline, a byline, paragraphs and photos with captions. HTML tags say which part is which.',
        code: '<h1>FireTech</h1>\n<p>Battle with <a href="/modes">tech questions</a>.</p>\n<img src="logo.png" alt="FireTech logo">\n<button type="button">Play</button>',
      },
      {
        heading: 'Semantic HTML',
        text: 'Use tags that say what the content is: `<header>`, `<nav>`, `<main>`, `<article>`, `<button>`, `<label>`. Screen readers, search engines and keyboards all depend on it.',
        example: 'A clickable `<div>` looks like a button but a blind user\'s screen reader does not know it is one. A real `<button>` works with the keyboard and announces itself.',
      },
      {
        heading: 'Forms',
        text: 'Inputs collect data; `<label for>` connects a label to its input; `type="email"`, `required` and `minlength` give free validation in the browser.',
      },
    ],
    remember: ['Every image needs `alt` text.', 'Use `<button>` for actions, `<a>` for navigation.', 'One `<h1>` per page.'],
    mistakes: ['Building buttons out of `<div>`s.', 'Skipping heading levels just for font size.'],
  },

  css: {
    icon: '🎨',
    title: 'CSS',
    summary: 'CSS styles the page: colours, sizes, spacing and layout. Rules pick elements with selectors and set properties on them.',
    sections: [
      {
        heading: 'Selectors and the cascade',
        text: 'When two rules clash, the more specific selector wins (id beats class beats tag); if equal, the later rule wins. That is the "cascade".',
        example: 'School rules: the class teacher\'s rule beats the general school rule, and the principal\'s special instruction beats both.',
        code: 'p { color: gray; }\n.note { color: orange; }   /* wins over p */\n#tip { color: green; }     /* wins over .note */',
      },
      {
        heading: 'The box model',
        text: 'Every element is a box: content, then padding (space inside the border), then the border, then margin (space outside). `box-sizing: border-box` makes width include padding and border, which is much easier to reason about.',
        example: 'A gift: the gift is the content, the bubble wrap is padding, the box is the border, and the space between boxes on the shelf is margin.',
      },
      {
        heading: 'Flexbox and Grid',
        text: 'Flexbox lays items in one direction (a row or a column) and handles spacing and alignment. Grid lays items in rows and columns at once. Media queries change the layout for phones and desktops.',
        code: '.row  { display: flex; gap: 8px; justify-content: space-between; }\n.grid { display: grid; grid-template-columns: repeat(3, 1fr); }\n@media (max-width: 600px) { .grid { grid-template-columns: 1fr; } }',
      },
    ],
    remember: ['Specificity: id > class > tag.', 'Flexbox for a line of items, Grid for 2-D layouts.', 'Design for mobile first.'],
    mistakes: ['Using `!important` to win fights instead of fixing selectors.', 'Fixed pixel widths that break on small phones.'],
  },

  git: {
    icon: '🌿',
    title: 'Git',
    summary: 'Git records snapshots (commits) of your project over time, so you can go back, compare versions, and work in parallel on branches.',
    sections: [
      {
        heading: 'The basic loop',
        text: 'Change files → `git add` the ones you want (staging) → `git commit` with a message (a snapshot) → `git push` to share it on GitHub.',
        example: 'Saving checkpoints in a game: you save before the boss fight, and if it goes wrong you load the last save instead of restarting the whole game.',
        code: 'git status\ngit add index.html\ngit commit -m "Add the home page"\ngit push',
      },
      {
        heading: 'Branches',
        text: 'A branch is a separate line of work. Build a feature on its own branch, then merge it into main when it is ready. Main stays working the whole time.',
        example: 'Writing a draft of an essay in a copy of the document: the original is safe until you are happy with the draft.',
        code: 'git switch -c login-page\n# … work and commit …\ngit switch main\ngit merge login-page',
      },
      {
        heading: 'Merge conflicts',
        text: 'If two branches changed the same lines, Git cannot decide and marks the conflict in the file. You pick the right version, remove the markers, then add and commit.',
      },
    ],
    remember: ['Commit small, with clear messages.', 'Never commit secrets like `.env` files; use `.gitignore`.', '`git log --oneline` shows history.'],
    mistakes: ['Working directly on main for big changes.', 'Committing `node_modules`.'],
  },

  npm: {
    icon: '📦',
    title: 'npm and packages',
    summary: 'npm is the package manager for JavaScript. It installs libraries other people wrote and runs your project\'s scripts.',
    sections: [
      {
        heading: 'package.json',
        text: 'Lists your project\'s name, scripts and dependencies. `npm install` downloads everything listed into `node_modules`. `package-lock.json` pins the exact versions so everyone gets the same ones.',
        example: 'A recipe card lists the ingredients (dependencies); the lock file is the shopping receipt with exact brands and pack sizes, so the dish tastes the same at every home.',
        code: '{\n  "scripts": { "dev": "vite", "test": "node --test" },\n  "dependencies": { "react": "^19.0.0" }\n}',
      },
      {
        heading: 'Versions',
        text: 'Versions look like MAJOR.MINOR.PATCH. A major bump can break your code; minor adds features; patch fixes bugs. `^19.0.0` allows any 19.x.x.',
      },
      {
        heading: 'dependencies vs devDependencies',
        text: 'Libraries your app needs to run go in `dependencies`. Tools only for building or testing (bundlers, linters) go in `devDependencies`.',
      },
    ],
    remember: ['Commit `package-lock.json`, not `node_modules`.', '`npm run <script>` runs a script.', '`npm ci` installs exactly what the lock file says.'],
    mistakes: ['Installing a big library for one tiny function.', 'Ignoring `npm audit` warnings for years.'],
  },

  http: {
    icon: '🌐',
    title: 'HTTP',
    summary: 'HTTP is how browsers and servers talk: the browser sends a request, the server sends back a response with a status code.',
    sections: [
      {
        heading: 'Request and response',
        text: 'A request has a method (GET, POST…), a URL, headers and sometimes a body. A response has a status code, headers and a body (HTML, JSON, an image…).',
        example: 'Ordering at a restaurant counter: you say what you want (the request), and you get your food or a "sorry, sold out" (the response and its status).',
        code: 'GET /api/v1/health HTTP/1.1\nHost: example.com\n\nHTTP/1.1 200 OK\nContent-Type: application/json\n\n{"db":"up"}',
      },
      {
        heading: 'Methods',
        text: 'GET reads, POST creates, PUT replaces, PATCH updates part, DELETE removes. GET should never change data.',
      },
      {
        heading: 'Status codes',
        text: '2xx success (200 OK, 201 Created). 3xx redirect. 4xx your mistake (400 bad request, 401 not logged in, 403 not allowed, 404 not found, 429 too many requests). 5xx the server\'s mistake (500, 503).',
      },
    ],
    remember: ['HTTP is stateless: each request stands alone; cookies or tokens carry who you are.', 'HTTPS = HTTP + encryption (TLS).', '4xx = client, 5xx = server.'],
    mistakes: ['Returning 200 with an error message inside.', 'Changing data on a GET request.'],
  },

  'rest-api': {
    icon: '🔌',
    title: 'REST APIs',
    summary: 'A REST API exposes data as resources at URLs, and uses HTTP methods to act on them. Most apps talk to their server this way, usually with JSON.',
    sections: [
      {
        heading: 'Resources and methods',
        text: 'Use nouns for URLs and let the method say the action: `GET /users/42`, `POST /users`, `PATCH /users/42`, `DELETE /users/42`. Not `/getUser?id=42`.',
        example: 'A library catalogue: /books is the shelf, /books/42 is one book. You can look at it (GET), add a book (POST) or remove one (DELETE).',
        code: 'const res = await fetch("/api/users/42");\nif (!res.ok) throw new Error(res.status);\nconst user = await res.json();',
      },
      {
        heading: 'Good habits',
        text: 'Return the right status codes, validate every input on the server, version the API (`/api/v1/…`), and paginate big lists (`?page=2&limit=20`).',
      },
    ],
    remember: ['Nouns in URLs, verbs in methods.', 'Validate on the server: never trust the client.', 'Stateless: each request carries its own auth.'],
    mistakes: ['Returning all 1 million rows in one response.', 'Leaking internal error details to users.'],
  },

  objects: {
    icon: '🧱',
    title: 'Objects',
    summary: 'An object groups related data as key–value pairs. It is the main way to model things in JavaScript: a user, a product, a match.',
    sections: [
      {
        heading: 'Creating and reading',
        text: 'Read with dot notation (`user.name`) or brackets (`user["name"]`, needed when the key is in a variable). Missing keys give `undefined`. Optional chaining `?.` reads safely through things that may not exist.',
        example: 'An ID card: name, roll number, branch, photo. Each label is a key, each detail is its value.',
        code: 'const user = { name: "Riya", level: 17, college: { city: "Pune" } };\nuser.name               // "Riya"\nuser.college?.city      // "Pune"\nuser.address?.pin       // undefined, no crash',
      },
      {
        heading: 'Spread and destructuring',
        text: 'Destructuring pulls values out into variables. Spread `...` copies an object into a new one, which is how React state is updated without changing the original.',
        code: 'const { name, level } = user;\nconst updated = { ...user, level: 18 };   // new object, user unchanged',
      },
      {
        heading: 'Shallow copies',
        text: 'Spread copies only one level. Nested objects are still shared. Use `structuredClone(obj)` for a deep copy.',
      },
    ],
    remember: ['Objects are passed by reference.', '`?.` and `??` handle missing values.', 'Spread is a shallow copy.'],
    mistakes: ['Mutating state directly in React instead of making a new object.', 'Comparing two objects with `===` (it checks identity, not contents).'],
  },
};
