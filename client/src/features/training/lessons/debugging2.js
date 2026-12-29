// Debugging notes, part 2: debuggers, tests, recursion, git, async, performance, production, concurrency, root cause.
export default {
  debugger: {
    icon: '⏸',
    title: 'Debuggers and breakpoints',
    summary: 'A debugger pauses your program at a line you choose, so you can look at every variable and step through the code one line at a time.',
    sections: [
      {
        heading: 'Breakpoints and stepping',
        text: [
          'Breakpoint: pause when this line is reached.',
          'Step over: run the current line and stop at the next.',
          'Step into: go inside the function being called.',
          'Step out: finish this function and return to the caller.',
          'Watch: keep an eye on chosen variables as you step.',
        ],
        example: 'Watching a cricket replay in slow motion, frame by frame, to see exactly when the bat touched the ball.',
      },
      {
        heading: 'Tools',
        text: 'VS Code has a built-in debugger for Python and Node. In the browser, DevTools → Sources lets you set breakpoints in JavaScript; writing `debugger;` in code also pauses there. Python has `breakpoint()`.',
        code: 'def total(items):\n    s = 0\n    for it in items:\n        breakpoint()    # pauses here, type p it, p s, n, c\n        s += it.price\n    return s',
      },
      {
        heading: 'Conditional breakpoints',
        text: 'Pause only when a condition is true, like `i == 999` or `user.id == 42`, instead of stepping through 999 rounds of a loop.',
      },
    ],
    remember: ['Faster than adding prints everywhere.', 'Look at the call stack to see how you got here.', 'Use conditional breakpoints in loops.'],
    mistakes: ['Leaving `breakpoint()` or `debugger;` in committed code.'],
  },

  testing: {
    icon: '✅',
    title: 'Tests that catch bugs',
    summary: 'A good test fails when the code is wrong and passes when it is right. Tests are the safety net that stops old bugs coming back.',
    sections: [
      {
        heading: 'Write the failing test first',
        text: 'When you find a bug, first write a test that reproduces it and fails. Then fix the code until the test passes. Now that bug can never silently return.',
        example: 'After a pickpocket incident, a shop adds a camera at that exact door. Next time it is caught immediately.',
        code: 'def test_average_of_empty_list():\n    assert average([]) == 0     # failed before the fix',
      },
      {
        heading: 'Test the edges',
        text: 'Most bugs live at the boundaries: empty, one, maximum, negative, missing. Test those, not just the happy path.',
      },
      {
        heading: 'Flaky tests',
        text: 'A test that sometimes passes and sometimes fails usually depends on time, randomness, order or the network. Fix it quickly: a flaky test teaches everyone to ignore failures.',
      },
    ],
    remember: ['Bug → failing test → fix.', 'Each test checks one behaviour.', 'Run tests often.'],
    mistakes: ['Tests that only check that the code "does not crash".'],
  },

  recursion: {
    icon: '🌀',
    title: 'Recursion bugs',
    summary: 'Recursive functions fail in a few predictable ways: no base case, a base case never reached, or too-deep recursion.',
    sections: [
      {
        heading: 'Never reaching the base case',
        text: 'If each call does not move closer to the base case, the recursion never ends and you get a RecursionError or stack overflow.',
        example: 'Telling someone "to find the answer, ask the next person" without ever saying who gives the final answer: the question goes round forever.',
        code: 'def countdown(n):\n    if n == 0: return\n    countdown(n - 2)    # countdown(5) skips 0 and never stops\n\ndef countdown(n):\n    if n <= 0: return   # safer base case\n    countdown(n - 2)',
      },
      {
        heading: 'Forgetting to return',
        text: 'Calling the recursive function without `return` throws away its result, so the outer call returns None.',
        code: 'def find(node, x):\n    if not node: return False\n    if node.val == x: return True\n    find(node.left, x) or find(node.right, x)    # bug: missing return',
      },
      {
        heading: 'Exponential repeats',
        text: 'Naive recursion can recompute the same subproblem millions of times. Add memoisation, or rewrite it as a loop.',
      },
    ],
    remember: ['Base case first, and make it reachable.', 'Return the recursive result.', 'Deep input → use a loop.'],
    mistakes: ['Using `==` in a base case when the value can jump past it.'],
  },

  'git-debugging': {
    icon: '🕰',
    title: 'Version control forensics',
    summary: 'Git can tell you when a bug arrived and which change brought it in, even among hundreds of commits.',
    sections: [
      {
        heading: 'git bisect',
        text: 'Give Git one commit where the bug exists and one where it did not. It checks out the middle commit; you test and say good or bad. In about log₂(n) steps it finds the exact commit that broke things.',
        example: 'Finding which of 100 dominoes started the fall by checking the middle one first, then the middle of the remaining half, again and again.',
        code: 'git bisect start\ngit bisect bad              # current version is broken\ngit bisect good v1.2        # this old version was fine\n# test, then: git bisect good   or   git bisect bad\ngit bisect reset',
      },
      {
        heading: 'blame, log and diff',
        text: '`git blame file` shows who last changed each line and in which commit. `git log -p file` shows its history. `git diff` shows exactly what changed. Use them to understand why a line exists before changing it.',
      },
    ],
    remember: ['Small commits make bisect precise.', 'Blame is for understanding, not blaming people.', 'Read the commit message for the "why".'],
    mistakes: ['Huge commits mixing ten changes, so bisect cannot point to one.'],
  },

  'async-bugs': {
    icon: '⏰',
    title: 'Async and timing bugs',
    summary: 'Async bugs come from things finishing in an order you did not expect: a missing await, a race between two requests, or a stale value.',
    sections: [
      {
        heading: 'The missing await',
        text: 'Without `await`, you get a Promise instead of the value, and errors inside it are not caught by your try/catch.',
        example: 'Ordering a parcel and opening the empty box straight away, before it has been delivered.',
        code: 'const user = getUser(id);       // Promise, not a user\nconsole.log(user.name);         // undefined\n\nconst user = await getUser(id); // correct',
      },
      {
        heading: 'Race conditions',
        text: 'If a user types "re" then "rea" in a search box, the "re" reply may arrive after the "rea" reply and overwrite the newer results. Ignore old responses, cancel them (AbortController), or track a request ID.',
        code: 'let latest = 0;\nasync function search(q) {\n  const id = ++latest;\n  const res = await fetch(`/search?q=${q}`);\n  if (id !== latest) return;    // an older reply: ignore\n  show(await res.json());\n}',
      },
      {
        heading: 'Timers and clean-up',
        text: 'Timers and listeners that are never cleared keep running after a component or page is gone, updating things that no longer exist.',
      },
    ],
    remember: ['Every Promise needs await or .catch.', 'Assume replies can arrive in any order.', 'Clean up timers and listeners.'],
    mistakes: ['`await` inside `forEach`.', 'Fixing a race by adding `setTimeout` delays.'],
  },

  performance: {
    icon: '🐢',
    title: 'Performance bugs',
    summary: 'A performance bug is code that gives the right answer too slowly. The cause is usually an accidental O(n²), repeated work, or too many database calls.',
    sections: [
      {
        heading: 'Measure, do not guess',
        text: 'Use a profiler (Chrome DevTools Performance, Python cProfile) to find where time actually goes. The slow part is often not where you expect.',
        example: 'If a trip takes too long, check the logbook first: maybe the drive was fine and the 2-hour wait was at the toll booth.',
        code: 'python -m cProfile -s cumtime app.py',
      },
      {
        heading: 'Classic causes',
        text: [
          '`x in list` inside a loop: O(n²). Use a set.',
          'N+1 queries: one database query per item. Fetch them all at once.',
          'Re-computing the same value in a loop. Compute once, reuse.',
          'Rendering thousands of rows at once in the UI. Paginate or virtualise.',
        ],
        code: 'banned = set(banned_list)     # O(1) lookups\nfor u in users:\n    if u.id in banned: ...',
      },
    ],
    remember: ['Profile first.', 'Look for loops inside loops.', 'Batch database calls.'],
    mistakes: ['Micro-optimising a line that takes 1% of the time.'],
  },

  logging: {
    icon: '📝',
    title: 'Logging',
    summary: 'Logs are messages your program writes about what it is doing. In production, where you cannot attach a debugger, logs are how you find out what happened.',
    sections: [
      {
        heading: 'Log levels',
        text: 'DEBUG (details for developers), INFO (normal events like "server started"), WARN (something odd but handled), ERROR (something failed). In production, usually INFO and above.',
        example: 'A ship\'s logbook: routine entries every hour, a warning when a storm is spotted, and an urgent entry when the engine fails.',
      },
      {
        heading: 'Good log lines',
        text: 'Include what happened, the relevant IDs (request, user, match), and the error with its stack trace. Structured (JSON) logs are easy to search.',
        code: 'logger.error({ matchId, userId, err }, "Saving match result failed");',
      },
      {
        heading: 'What never to log',
        text: 'Passwords, tokens, OTPs, full card numbers, or other private data. Logs are copied and kept for a long time, and many people can read them.',
      },
    ],
    remember: ['Log with IDs so events can be connected.', 'Use levels.', 'Never log secrets.'],
    mistakes: ['`console.log("here")` everywhere and nothing useful.', 'Logging every request body including passwords.'],
  },

  observability: {
    icon: '🔭',
    title: 'Observability',
    summary: 'Observability means you can understand what a live system is doing from the outside, using logs, metrics and traces.',
    sections: [
      {
        heading: 'The three pillars',
        text: [
          'Logs: individual events with details.',
          'Metrics: numbers over time, like requests per second, error rate, latency, memory.',
          'Traces: the path of one request through many services, with time spent in each.',
        ],
        example: 'A car dashboard: the speedometer and fuel gauge are metrics, the warning-light history is logs, and a GPS route of one trip is a trace.',
      },
      {
        heading: 'Alerts and health checks',
        text: 'A health endpoint (e.g. `/health` returning db status) lets an uptime monitor ping you when the site goes down. Alert on what users feel (errors, slowness), not on every small blip.',
      },
    ],
    remember: ['Watch error rate, latency and traffic.', 'Alert on user impact.', 'Correlate with request IDs.'],
    mistakes: ['Discovering an outage from users\' messages instead of an alert.'],
  },

  concurrency: {
    icon: '🔀',
    title: 'Concurrency bugs',
    summary: 'When two things run at the same time and touch the same data, the result can depend on timing. These bugs are rare, hard to reproduce and serious.',
    sections: [
      {
        heading: 'Race conditions',
        text: 'Two requests read a balance of ₹100, each subtracts ₹80, each writes ₹20. The user spent ₹160 from ₹100. The read-change-write was not atomic.',
        example: 'Two people booking the last train seat at the same second: without a lock, both get a confirmed ticket for the same seat.',
        code: '// unsafe: read, then write\nconst u = await User.findById(id);\nu.coins -= price; await u.save();\n\n// atomic: one conditional update\nawait User.updateOne({ _id: id, coins: { $gte: price } }, { $inc: { coins: -price } });',
      },
      {
        heading: 'Deadlocks',
        text: 'Thread A holds lock 1 and waits for lock 2; thread B holds lock 2 and waits for lock 1. Both wait forever. Always take locks in the same order.',
      },
    ],
    remember: ['Make read-modify-write atomic.', 'Use database transactions or conditional updates.', 'Lock in a fixed order.'],
    mistakes: ['"It works on my machine" because one user never triggers the race.'],
  },

  'memory-leaks': {
    icon: '💧',
    title: 'Memory leaks',
    summary: 'A memory leak is memory that is no longer needed but never freed. The app slowly uses more and more RAM until it slows down or crashes.',
    sections: [
      {
        heading: 'How leaks happen in JS and Python',
        text: 'Garbage collectors free objects nothing points to. Leaks happen when something still points to old data: an ever-growing cache or map, event listeners never removed, timers never cleared, or closures holding big objects.',
        example: 'A hostel room where nobody throws away old newspapers: each day is fine, but after a month you cannot open the door.',
        code: 'const cache = new Map();\nfunction remember(id, data) {\n  cache.set(id, data);   // grows forever: add a limit or expiry\n}',
      },
      {
        heading: 'Finding them',
        text: 'Watch memory over time (it should level off, not climb forever). Take heap snapshots in DevTools or Node and compare them to see which objects keep growing.',
      },
    ],
    remember: ['Every cache needs a size limit or expiry.', 'Remove listeners and clear timers.', 'Watch memory over hours, not seconds.'],
    mistakes: ['Storing every finished game or session in a global map forever.'],
  },

  'root-cause': {
    icon: '🌱',
    title: 'Root cause analysis',
    summary: 'Root cause analysis finds the deepest reason a problem happened, so you fix the cause and not just the symptom.',
    sections: [
      {
        heading: 'The 5 whys',
        text: 'Ask "why?" again and again. The site was down → the server ran out of memory → a cache grew forever → it had no size limit → there was no review checklist for caches. Fixing only the first answer (restart the server) means it happens again.',
        example: 'A plant\'s leaves keep turning yellow. Cutting the leaves treats the symptom; finding the pot has no drainage hole fixes the cause.',
      },
      {
        heading: 'Blameless post-mortems',
        text: 'After an incident, write what happened, the timeline, the impact, the root cause and the follow-up actions. Focus on how the system allowed the mistake, not on whom to blame, so people share the full truth.',
      },
    ],
    remember: ['Symptom ≠ cause.', 'Fix the system, not the person.', 'Every incident should produce a lasting improvement.'],
    mistakes: ['Closing the issue after a restart "fixed" it.'],
  },
};
