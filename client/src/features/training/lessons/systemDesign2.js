// System design notes, part 2: sharding, reliability, CDNs, estimates, consistency, streams, classic designs, trade-offs.
export default {
  sharding: {
    icon: '🧩',
    title: 'Sharding',
    summary: 'Sharding splits one big dataset across many databases, each holding part of the data, so writes and storage can grow beyond one machine.',
    sections: [
      {
        heading: 'Choosing a shard key',
        text: 'The shard key decides where each row lives. Hash-based (hash of user ID) spreads data evenly. Range-based (A–F, G–M…) keeps nearby keys together but can create hot spots.',
        example: 'An exam hall sorted by roll number: rolls 1–500 in Hall A, 501–1000 in Hall B. Each invigilator handles only their hall.',
      },
      {
        heading: 'The costs',
        text: 'Queries across shards are slow and complex; joins and transactions across shards are hard; and a celebrity account can overload one shard (a hot key). Re-sharding when you grow is painful, so consistent hashing is often used.',
      },
    ],
    remember: ['Shard only when one machine truly is not enough.', 'Pick a key that matches the most common queries.', 'Plan for hot keys.'],
    mistakes: ['Sharding by date, so all of today\'s writes hit one shard.'],
  },

  reliability: {
    icon: '🛟',
    title: 'Reliability',
    summary: 'Reliable systems keep working when parts fail. Failures are normal at scale, so you design for them.',
    sections: [
      {
        heading: 'Redundancy',
        text: 'Remove single points of failure: two or more of everything important (servers, load balancers, database replicas), ideally in different zones.',
        example: 'A hospital has a backup generator. Power cuts still happen, but the operation theatre keeps running.',
      },
      {
        heading: 'Timeouts, retries and circuit breakers',
        text: 'Always set timeouts on calls to other services. Retry with exponential backoff and jitter, so retries do not all hit at once. A circuit breaker stops calling a failing service for a while and fails fast instead.',
        code: 'delay = base * 2 ** attempt + random.uniform(0, 0.1)',
      },
      {
        heading: 'Measuring it',
        text: 'Availability is often written in nines: 99.9% allows about 8.8 hours of downtime a year; 99.99% about 53 minutes. SLOs set a target; error budgets say how much failure is acceptable.',
      },
    ],
    remember: ['Assume every component can fail.', 'Timeouts everywhere.', 'Test backups by restoring them.'],
    mistakes: ['Retrying instantly and forever, turning a small outage into a big one.'],
  },

  cdn: {
    icon: '🌍',
    title: 'CDNs and the edge',
    summary: 'A CDN (content delivery network) keeps copies of your files on servers all over the world, so users download from somewhere nearby.',
    sections: [
      {
        heading: 'How it helps',
        text: 'Distance adds delay. A user in Chennai fetching from a server in the USA waits much longer than from a CDN server in Chennai. The CDN also takes huge load off your origin server and absorbs traffic spikes and some attacks.',
        example: 'A newspaper is printed in many cities overnight instead of being flown from Delhi every morning.',
      },
      {
        heading: 'What to put on it',
        text: 'Static files (JS, CSS, images, videos, fonts) with long cache times and versioned file names. Dynamic or private data needs careful rules, or should not be cached at all.',
      },
      {
        heading: 'Edge computing',
        text: 'Some CDNs can run small functions at the edge: redirects, A/B tests, simple auth checks, or personalising cached pages close to the user.',
      },
    ],
    remember: ['Closer = faster.', 'Version file names so you can cache them forever.', 'Purge the cache when you must change a file in place.'],
    mistakes: ['Caching pages that contain one user\'s private data.'],
  },

  estimation: {
    icon: '🧮',
    title: 'Back-of-the-envelope estimates',
    summary: 'Quick rough maths tells you how big a system must be: requests per second, storage per year, bandwidth. Interviewers love it.',
    sections: [
      {
        heading: 'Handy numbers',
        text: [
          'A day has about 86,400 seconds; round to 100,000 (10⁵).',
          '1 million requests a day ≈ 12 per second on average; peaks are often 2–5× more.',
          'Reading from memory is ~100 ns; from SSD ~100 µs; a network round trip across a continent ~100 ms.',
          '1 KB × 1 million = 1 GB.',
        ],
        example: 'Planning food for a wedding: 500 guests × 3 rotis each ≈ 1,500 rotis, plus 20% extra. You do not need the exact number to know you need a big kitchen.',
      },
      {
        heading: 'Worked example',
        text: '10 million daily users, each sends 10 messages a day of 200 bytes. Writes: 10⁸ a day ≈ 1,000 per second (peak ~3,000). Storage: 10⁸ × 200 B = 20 GB a day ≈ 7 TB a year. So one database will struggle with storage growth, and you plan for sharding or archiving.',
      },
    ],
    remember: ['Round boldly; keep powers of ten.', 'Always estimate peak, not just average.', 'State your assumptions out loud.'],
    mistakes: ['Spending ten minutes on exact arithmetic instead of the design.'],
  },

  consistency: {
    icon: '🔗',
    title: 'Consistency and CAP',
    summary: 'When data is copied across machines, you must choose how up-to-date every copy must be. The CAP theorem describes the trade-off during network failures.',
    sections: [
      {
        heading: 'CAP',
        text: 'In a distributed system, a network partition (P) will eventually happen. During it, you must choose: Consistency (every read sees the latest write, or gets an error) or Availability (every request gets an answer, maybe a stale one).',
        example: 'Two branches of a bank lose their connection. Either both refuse withdrawals until they reconnect (consistency), or both allow them and risk the account going negative (availability).',
      },
      {
        heading: 'Strong vs eventual',
        text: 'Strong consistency: everyone sees the same latest data, which is needed for balances, stock and bookings. Eventual consistency: copies catch up after a short delay, fine for like counts, feeds and view counts.',
      },
    ],
    remember: ['Partitions are not optional, so you choose C or A when they happen.', 'Money → strong; likes → eventual.', 'Different features can make different choices.'],
    mistakes: ['Saying a system is "CA" as if network failures never happen.'],
  },

  streaming: {
    icon: '🌊',
    title: 'Events and streams',
    summary: 'Event streaming records everything that happens as an ordered log of events that many services can read independently, now or later.',
    sections: [
      {
        heading: 'Log-based streams',
        text: 'Systems like Kafka append events to a durable log, split into partitions for scale. Each consumer group keeps its own position (offset), so analytics, notifications and search indexing can all read the same events at their own pace and even replay old ones.',
        example: 'A cricket ball-by-ball commentary log: the scoreboard, the highlights team and the statistics team all read the same log, each for their own purpose.',
      },
      {
        heading: 'Queue vs stream',
        text: 'A queue hands each task to one worker and then deletes it. A stream keeps events for a long time and lets many readers each see every event.',
      },
      {
        heading: 'Event-driven design',
        text: 'Services publish facts ("OrderPlaced") instead of calling each other directly. New features can subscribe without changing the publisher. The cost: harder to trace and debug, and order is guaranteed only within a partition.',
      },
    ],
    remember: ['Streams are replayable logs.', 'Order holds within a partition.', 'Consumers must handle duplicates.'],
    mistakes: ['Assuming events across partitions arrive in global order.'],
  },

  'case-studies': {
    icon: '📐',
    title: 'Classic designs',
    summary: 'A few designs come up again and again: URL shortener, chat app, news feed, rate limiter. Each teaches a reusable pattern.',
    sections: [
      {
        heading: 'URL shortener',
        text: 'Generate a short unique code (base62 of a counter or random ID), store code → long URL in a key-value store, and redirect on read. Reads vastly outnumber writes, so cache heavily.',
        example: 'A cloakroom token: you hand over a big coat (long URL) and get a small numbered token (short code) to get it back.',
      },
      {
        heading: 'Chat app',
        text: 'WebSocket connections to gateway servers; messages stored per conversation and ordered by time; a pub/sub layer routes messages to the server holding the receiver\'s connection; push notifications for offline users.',
      },
      {
        heading: 'News feed and rate limiter',
        text: [
          'Feed: precompute each user\'s feed when friends post (fan-out on write), but for celebrities with millions of followers, merge their posts at read time instead.',
          'Rate limiter: a token bucket per user in Redis; each request takes a token, tokens refill at a fixed rate.',
        ],
      },
    ],
    remember: ['Start with requirements and scale estimates.', 'Identify read-heavy vs write-heavy.', 'Name the trade-offs you are making.'],
    mistakes: ['Jumping to microservices and Kafka before clarifying requirements.'],
  },

  tradeoffs: {
    icon: '⚖',
    title: 'Trade-offs at scale',
    summary: 'There is no perfect design. Every choice gives something up: speed vs consistency, cost vs reliability, simplicity vs flexibility.',
    sections: [
      {
        heading: 'Common trade-offs',
        text: [
          'Latency vs consistency: faster reads from replicas may be stale.',
          'Cost vs availability: every extra nine costs much more.',
          'Normalised vs denormalised data: less duplication vs faster reads.',
          'Build vs buy: control vs time.',
          'Monolith vs microservices: simplicity vs independent scaling.',
        ],
        example: 'Buying a car: more mileage, more power, lower price: you can usually pick two, and you choose based on your actual needs.',
      },
      {
        heading: 'How to decide',
        text: 'Start from requirements: how many users, what latency, what can never be lost, what budget. Choose the simplest design that meets them, and write down why, so it can be revisited when the requirements change.',
      },
    ],
    remember: ['Say the trade-off out loud.', 'Simple until proven insufficient.', 'Requirements drive design.'],
    mistakes: ['Designing for a billion users when you have a thousand.'],
  },
};
