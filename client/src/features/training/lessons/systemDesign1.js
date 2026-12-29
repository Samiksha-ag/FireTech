// System design notes, part 1: the web, storage, caching, scaling, queues, APIs, replication.
export default {
  'client-server': {
    icon: '🖥',
    title: 'Client and server',
    summary: 'Almost every app is a client (your phone or browser) asking a server (a computer somewhere else) for data and actions.',
    sections: [
      {
        heading: 'Who does what',
        text: 'The client shows the interface and sends requests. The server holds the data, applies the rules and sends responses. Many clients talk to the same server at once.',
        example: 'A restaurant: you (client) order from the menu; the kitchen (server) cooks and sends food out to many tables at the same time.',
      },
      {
        heading: 'What happens when you open a site',
        text: '1) DNS turns the name (example.com) into an IP address. 2) The browser connects (TCP + TLS for HTTPS). 3) It sends an HTTP request. 4) The server replies with HTML, then the browser fetches CSS, JS and images.',
      },
      {
        heading: 'Never trust the client',
        text: 'Anyone can change what their browser sends. Prices, scores, permissions and answers must be checked on the server.',
      },
    ],
    remember: ['Client = interface, server = data and rules.', 'DNS → connect → request → response.', 'Validate everything on the server.'],
    mistakes: ['Checking a quiz answer in client-side JavaScript, where anyone can read it.'],
  },

  http: {
    icon: '📨',
    title: 'HTTP for system design',
    summary: 'HTTP is the request/response protocol between clients and servers. Its methods, status codes and headers shape how systems are built.',
    sections: [
      {
        heading: 'Stateless by design',
        text: 'Each request carries everything the server needs (like a token). Because no request depends on the server remembering the previous one, any server in a group can answer it, which makes scaling easy.',
        example: 'A token at a large canteen counter: any server at any counter can hand you your meal when you show the token.',
      },
      {
        heading: 'Versions',
        text: 'HTTP/1.1 sends one request at a time per connection. HTTP/2 multiplexes many requests over one connection. HTTP/3 runs over QUIC (UDP) to avoid stalls on lossy mobile networks.',
      },
      {
        heading: 'Idempotency',
        text: 'GET, PUT and DELETE should be idempotent: repeating them has the same effect as doing them once. POST is not, so payments use an idempotency key to stop double charges on retries.',
      },
    ],
    remember: ['Stateless requests scale.', 'Retries need idempotency.', 'Use status codes correctly.'],
    mistakes: ['Retrying a POST payment without an idempotency key.'],
  },

  'data-storage': {
    icon: '💾',
    title: 'Storing data',
    summary: 'Different data needs different stores: relational databases, document stores, key-value stores, object storage and search engines.',
    sections: [
      {
        heading: 'Choosing a store',
        text: [
          'Relational (PostgreSQL, MySQL): structured data with relationships and transactions, like orders and payments.',
          'Document (MongoDB): flexible JSON-like records read as a whole, like user profiles.',
          'Key-value (Redis): very fast lookups by key, for caches, sessions, counters and leaderboards.',
          'Object storage (S3): large files such as images and videos.',
          'Search (Elasticsearch): full-text search with ranking.',
        ],
        example: 'A house: a cupboard with labelled shelves (relational), a box of mixed folders (documents), a key rack by the door (key-value), and a store room for big things (object storage).',
      },
      {
        heading: 'ACID transactions',
        text: 'Atomic (all or nothing), Consistent (rules always hold), Isolated (concurrent transactions do not interfere), Durable (once saved, it survives crashes). Essential for money.',
        example: 'A UPI transfer: money must leave your account and reach your friend\'s together, or not at all.',
      },
    ],
    remember: ['Pick the store for the access pattern.', 'Files go in object storage; the database keeps their URL.', 'Use transactions for money.'],
    mistakes: ['Storing large images directly in the database.'],
  },

  caching: {
    icon: '⚡',
    title: 'Caching',
    summary: 'A cache keeps frequently used data in fast storage (memory) so most requests skip the slow database.',
    sections: [
      {
        heading: 'Cache-aside',
        text: 'Read: check the cache; on a miss, read the database and store the result in the cache with an expiry. Write: update the database, then delete or update the cache entry.',
        example: 'A librarian keeps the 20 most-asked-for books on the front desk. Most students are served instantly; rare books still come from the stacks.',
        code: 'def get_profile(uid):\n    p = redis.get(f"profile:{uid}")\n    if p: return p\n    p = db.find_profile(uid)\n    redis.set(f"profile:{uid}", p, ex=300)   # 5-minute TTL\n    return p',
      },
      {
        heading: 'Eviction and expiry',
        text: 'Memory is limited, so caches evict old entries, commonly LRU (least recently used). A TTL makes entries expire so stale data does not live forever.',
      },
      {
        heading: 'Problems to plan for',
        text: 'Stale data after a write; a "thundering herd" when a popular key expires and thousands of requests hit the database at once (fix with locking or early refresh); and cache failure, where the database must survive without it.',
      },
    ],
    remember: ['Cache reads that are frequent and change rarely.', 'Always set a TTL.', 'Hit rate is the key metric.'],
    mistakes: ['Caching everything, including data that changes every second.'],
  },

  scaling: {
    icon: '📈',
    title: 'Scaling out',
    summary: 'Scaling means handling more traffic. Vertical scaling buys a bigger machine; horizontal scaling adds more machines.',
    sections: [
      {
        heading: 'Vertical vs horizontal',
        text: 'Vertical is simple but has a ceiling and a single point of failure. Horizontal can grow almost without limit and survives a machine dying, but the app must be stateless and the data layer must keep up.',
        example: 'Vertical: replacing an auto-rickshaw with a bus. Horizontal: running ten buses on the route.',
      },
      {
        heading: 'Stateless app servers',
        text: 'Keep sessions, uploads and caches out of the app server\'s memory and disk: put them in Redis, a database or object storage. Then any server can handle any request and you can add or remove servers freely.',
      },
      {
        heading: 'Autoscaling',
        text: 'Add servers automatically when CPU or request count rises, remove them when it falls. You pay for capacity only when you need it.',
      },
    ],
    remember: ['Scale the bottleneck, not everything.', 'Stateless servers scale horizontally.', 'The database is usually the last and hardest part.'],
    mistakes: ['Adding app servers when the database is the bottleneck.'],
  },

  'load-balancing': {
    icon: '⚖',
    title: 'Load balancing',
    summary: 'A load balancer sits in front of many servers and spreads incoming requests across them, skipping servers that are unhealthy.',
    sections: [
      {
        heading: 'Algorithms',
        text: 'Round robin (take turns), least connections (send to the least busy), and hashing (the same user always goes to the same server, useful for caches or WebSockets).',
        example: 'A toll plaza manager waving cars to whichever booth has the shortest queue, and closing a booth whose machine has broken down.',
      },
      {
        heading: 'Health checks',
        text: 'The balancer regularly calls each server\'s health endpoint. A server that fails is taken out of rotation until it recovers.',
      },
      {
        heading: 'Layer 4 vs layer 7',
        text: 'Layer 4 balances raw TCP connections (fast, simple). Layer 7 understands HTTP, so it can route by path (`/api` to one group, `/images` to another), terminate TLS and add headers.',
      },
    ],
    remember: ['Removes single points of failure among app servers.', 'Health checks are essential.', 'Sticky sessions reduce flexibility.'],
    mistakes: ['Having only one load balancer, which becomes the new single point of failure.'],
  },

  queues: {
    icon: '📬',
    title: 'Queues and background work',
    summary: 'A message queue lets one part of a system hand work to another without waiting. Slow tasks run in the background, and traffic spikes are smoothed out.',
    sections: [
      {
        heading: 'How it works',
        text: 'A producer puts a message on the queue ("send welcome email to user 42") and replies to the user at once. Workers take messages off the queue and do the work at their own pace.',
        example: 'A token system at a bank: you take a token and sit down; the counters call the next token when they are free. Nobody blocks the entrance.',
      },
      {
        heading: 'Reliability',
        text: 'A message is removed only after the worker confirms (acks) it. If a worker crashes, the message is retried. Because retries can deliver twice, workers must be idempotent. Messages that fail repeatedly go to a dead-letter queue for inspection.',
      },
      {
        heading: 'When to use one',
        text: 'Sending emails and notifications, resizing images, generating reports, payment webhooks, and any task that can finish a little later.',
      },
    ],
    remember: ['Decouple slow work from the request.', 'At-least-once delivery → idempotent workers.', 'Watch the queue length.'],
    mistakes: ['Assuming each message is processed exactly once.'],
  },

  'api-design': {
    icon: '🔌',
    title: 'Designing APIs',
    summary: 'An API is a contract between systems. A good one is consistent, predictable, safe to retry and easy to change without breaking clients.',
    sections: [
      {
        heading: 'Styles',
        text: 'REST: resources and HTTP methods, simple and cache-friendly. GraphQL: the client asks for exactly the fields it needs. gRPC: fast binary calls between internal services. WebSockets: real-time two-way events.',
        example: 'REST is a fixed menu; GraphQL is building your own thali by picking exactly what you want.',
      },
      {
        heading: 'Good practices',
        text: [
          'Version it: `/api/v1/…`.',
          'Paginate lists with a cursor: `?after=abc&limit=20`.',
          'Use consistent naming and clear error codes.',
          'Rate-limit per user to protect the system.',
          'Idempotency keys for operations that create things.',
        ],
        code: 'GET /api/v1/matches?after=m_93&limit=20\n→ { "items": [...], "next": "m_113" }',
      },
    ],
    remember: ['Never break existing clients; add, do not change.', 'Paginate everything that can grow.', 'Validate all input.'],
    mistakes: ['Offset pagination on huge tables (slow and shifts when rows are added).'],
  },

  replication: {
    icon: '🪞',
    title: 'Replication',
    summary: 'Replication keeps copies of the same data on several machines, for safety (if one dies) and for speed (more machines can serve reads).',
    sections: [
      {
        heading: 'Leader and followers',
        text: 'All writes go to the leader (primary), which streams changes to followers (replicas). Reads can go to followers. If the leader fails, a follower is promoted.',
        example: 'A teacher writes notes on the board (leader); students copy them into notebooks (followers). If the board is wiped, a student\'s notebook still has everything.',
      },
      {
        heading: 'Sync vs async',
        text: 'Synchronous: the write is confirmed only after replicas have it: safer, slower. Asynchronous: confirmed immediately: faster, but a follower may lag and recent writes can be lost if the leader dies.',
      },
      {
        heading: 'Replication lag',
        text: 'With async replicas, a user may write something and then read from a replica that does not have it yet. Read-your-own-writes: send a user\'s reads to the leader for a short time after they write.',
      },
    ],
    remember: ['Replication = copies for availability and read scaling.', 'Writes still go to one leader.', 'Watch replica lag.'],
    mistakes: ['Thinking replicas are backups: a bad delete is replicated too.'],
  },
};
