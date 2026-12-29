// Core CS notes, part 2: language internals, memory, networks and databases in depth, scheduling, architecture, security, distributed, compilers, design.
export default {
  java: {
    icon: '☕',
    title: 'Java and language internals',
    summary: 'Java code is compiled to bytecode that runs on the JVM (Java Virtual Machine), which makes it portable: "write once, run anywhere".',
    sections: [
      {
        heading: 'From source to running code',
        text: '`javac` compiles `.java` files into `.class` bytecode. The JVM loads it, verifies it, interprets it, and the JIT compiler turns hot code into fast machine code while it runs.',
        example: 'A movie with subtitles: the film (bytecode) is the same everywhere, and each country\'s player (JVM) shows it in a way that local audience understands.',
      },
      {
        heading: 'Key language points',
        text: [
          'Primitives (`int`, `double`, `boolean`) hold values; everything else is an object reference.',
          '`==` on objects compares references; `.equals()` compares contents. Always compare strings with `.equals()`.',
          'Strings are immutable; use `StringBuilder` to build text in loops.',
          'Java is always pass-by-value; for objects, the value passed is the reference.',
        ],
        code: 'String a = new String("hi");\nString b = new String("hi");\na == b;        // false (different objects)\na.equals(b);   // true',
      },
    ],
    remember: ['JDK (tools) ⊃ JRE (runtime) ⊃ JVM.', '`.equals()` for content.', 'Bytecode + JIT gives portability and speed.'],
    mistakes: ['Comparing strings with `==`.', 'Ignoring checked exceptions with an empty catch.'],
  },

  memory: {
    icon: '🧠',
    title: 'Stack and heap memory',
    summary: 'A program uses two main memory areas: the stack for function calls and local variables, and the heap for objects that live longer.',
    sections: [
      {
        heading: 'Stack',
        text: 'Each function call pushes a frame with its local variables and return address; returning pops it. Very fast and automatic, but small: very deep recursion overflows it.',
        example: 'A stack of plates in a canteen: you add and take only from the top, in order.',
      },
      {
        heading: 'Heap',
        text: 'Objects created with `new` (or any list/object in Python and JS) live on the heap. They stay until nothing refers to them. Bigger and more flexible than the stack, but slower to allocate.',
        example: 'A warehouse: you can store big things of any size there for as long as you want, but you need a ticket (reference) to find them again.',
      },
      {
        heading: 'Garbage collection',
        text: 'Java, Python and JavaScript free heap memory automatically when objects become unreachable. C and C++ require manual `free`/`delete`; forgetting causes leaks, and freeing twice causes crashes.',
      },
    ],
    remember: ['Stack: calls and locals, LIFO, fast.', 'Heap: objects, managed by GC or by hand.', 'Leaks happen when references are kept by mistake.'],
    mistakes: ['Thinking GC means memory leaks are impossible.'],
  },

  'networks-advanced': {
    icon: '🛰',
    title: 'Networks in depth',
    summary: 'Behind every web request: DNS resolution, TCP handshakes, TLS encryption, routing across many networks, and congestion control.',
    sections: [
      {
        heading: 'TCP in detail',
        text: 'Three-way handshake: SYN → SYN-ACK → ACK. Sequence numbers keep order; acknowledgements trigger retransmission of lost data; flow control stops a fast sender drowning a slow receiver; congestion control slows down when the network is busy.',
        example: 'A phone call: "Hello?" "Hello, I can hear you." "Great, I can hear you too." Only then does the real conversation start.',
      },
      {
        heading: 'Routing, NAT and ARP',
        text: 'Routers forward packets hop by hop towards the destination using routing tables. NAT lets many devices at home share one public IP. ARP finds the hardware (MAC) address for an IP on the local network.',
      },
      {
        heading: 'TLS handshake',
        text: 'The client and server agree on encryption settings, the server proves its identity with a certificate signed by a trusted authority, and they derive shared keys. After that, everything is encrypted.',
      },
    ],
    remember: ['SYN, SYN-ACK, ACK.', 'MAC = local hardware address; IP = network address.', 'Certificates prove server identity.'],
    mistakes: ['Thinking packets always take the same path.'],
  },

  subnetting: {
    icon: '🧮',
    title: 'IP addressing and subnetting',
    summary: 'Subnetting divides an IP network into smaller networks. CIDR notation like /24 says how many bits are the network part.',
    sections: [
      {
        heading: 'CIDR',
        text: 'An IPv4 address has 32 bits. In 192.168.1.0/24, the first 24 bits are the network and the last 8 bits are for hosts: 2⁸ = 256 addresses, of which 254 are usable (the first is the network address, the last is broadcast).',
        example: 'A PIN code area (network part) and house numbers inside it (host part). /24 means a fixed area with room for 254 houses.',
        code: '/24 → 255.255.255.0   → 256 addresses (254 hosts)\n/25 → 255.255.255.128 → 128 addresses (126 hosts)\n/26 → 255.255.255.192 → 64 addresses  (62 hosts)\nhosts = 2^(32 − prefix) − 2',
      },
      {
        heading: 'Private ranges and IPv6',
        text: '10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16 are private, used inside homes and offices behind NAT. IPv6 uses 128-bit addresses, so there are enough for every device without NAT.',
      },
    ],
    remember: ['Hosts = 2^(32 − prefix) − 2.', 'Each extra prefix bit halves the subnet.', 'Know the private ranges.'],
    mistakes: ['Forgetting to subtract the network and broadcast addresses.'],
  },

  'dbms-advanced': {
    icon: '🏗',
    title: 'Databases in depth',
    summary: 'How databases stay fast and correct: indexes (B-trees), isolation levels, locking, and query plans.',
    sections: [
      {
        heading: 'Indexes',
        text: 'Most indexes are B+ trees: balanced, sorted trees where lookups, range scans and sorted reads take O(log n). Composite indexes work left to right: an index on (branch, cgpa) helps `WHERE branch = ?` but not `WHERE cgpa = ?` alone.',
        example: 'A phone directory sorted by surname then first name: great for finding "Sharma, Riya", useless for finding everyone named Riya.',
      },
      {
        heading: 'Isolation levels and anomalies',
        text: [
          'Dirty read: seeing another transaction\'s uncommitted data.',
          'Non-repeatable read: the same row gives different values in one transaction.',
          'Phantom read: new rows appear in a repeated query.',
          'Levels from weak to strong: Read Uncommitted, Read Committed, Repeatable Read, Serializable.',
        ],
      },
      {
        heading: 'Query plans',
        text: '`EXPLAIN` shows how the database will run a query: index scan or full table scan, join order, estimated rows. Read it when a query is slow.',
        code: 'EXPLAIN SELECT * FROM students WHERE roll_no = 42;',
      },
    ],
    remember: ['B+ trees power most indexes.', 'Stronger isolation = fewer anomalies, less concurrency.', 'Use EXPLAIN.'],
    mistakes: ['Indexing every column, slowing all writes.'],
  },

  'os-advanced': {
    icon: '🧭',
    title: 'Memory management and deadlocks',
    summary: 'The OS gives each process its own virtual memory using paging, and must avoid deadlocks when processes compete for resources.',
    sections: [
      {
        heading: 'Virtual memory and paging',
        text: 'Each process sees its own address space. Memory is split into fixed-size pages (often 4 KB) mapped to physical frames by a page table. Pages not in RAM can live on disk; touching one causes a page fault while the OS loads it. Too many page faults is called thrashing.',
        example: 'A library where each student thinks they have their own full bookshelf. The librarian actually keeps only the books being read on the desks and fetches others from storage when asked.',
      },
      {
        heading: 'Page replacement',
        text: 'When RAM is full, the OS evicts a page: FIFO (oldest), LRU (least recently used, a good approximation of optimal), or Optimal (the one used furthest in the future, only possible in theory).',
      },
      {
        heading: 'Deadlocks',
        text: 'Four conditions must all hold: mutual exclusion, hold and wait, no pre-emption, and circular wait. Break any one to prevent it, for example by always taking locks in the same order. The Banker\'s algorithm avoids unsafe states.',
        example: 'Four cars at a four-way crossing, each waiting for the car on its right to move. Nobody can ever go.',
      },
    ],
    remember: ['Paging maps virtual pages to physical frames.', 'LRU is the practical favourite.', 'Deadlock needs all four conditions.'],
    mistakes: ['Confusing paging (fixed size) with segmentation (variable size).'],
  },

  scheduling: {
    icon: '⏲',
    title: 'CPU scheduling',
    summary: 'The scheduler decides which process runs on the CPU next. Different algorithms balance fairness, speed and responsiveness.',
    sections: [
      {
        heading: 'The algorithms',
        text: [
          'FCFS (first come, first served): simple, but short jobs wait behind long ones (convoy effect).',
          'SJF (shortest job first): lowest average waiting time, but needs to know job length and can starve long jobs.',
          'Round Robin: each process gets a time slice (quantum) in turn; fair and responsive.',
          'Priority: highest priority first; ageing slowly raises waiting processes\' priority to prevent starvation.',
        ],
        example: 'A photocopy shop: FCFS serves in arrival order; SJF lets the person with one page go before the person with a 300-page thesis; Round Robin copies 10 pages for each customer in turn.',
      },
      {
        heading: 'Measuring',
        text: 'Turnaround time = completion − arrival. Waiting time = turnaround − burst time. Response time = first run − arrival. Pre-emptive schedulers can interrupt a running process; non-pre-emptive ones cannot.',
      },
    ],
    remember: ['SJF minimises average waiting time.', 'Round Robin is fair; quantum size matters.', 'Ageing prevents starvation.'],
    mistakes: ['Choosing a tiny quantum, so the CPU spends its time context switching.'],
  },

  architecture: {
    icon: '🔧',
    title: 'Computer architecture',
    summary: 'Architecture is how a CPU is organised to run instructions fast: registers, the instruction cycle, pipelines, caches and multiple cores.',
    sections: [
      {
        heading: 'Pipelining',
        text: 'Instead of finishing one instruction before starting the next, the CPU overlaps stages: while one instruction executes, the next is being decoded and the one after is being fetched. Hazards (dependencies, branches) can stall the pipeline; branch prediction guesses ahead.',
        example: 'A washing line at a laundry: while one load is drying, the next is washing and a third is being folded. Every machine is busy at once.',
      },
      {
        heading: 'Caches and locality',
        text: 'Caches keep recently used data (temporal locality) and nearby data (spatial locality) close to the CPU. Looping through an array in order is fast because neighbouring items arrive together in one cache line.',
      },
      {
        heading: 'RISC vs CISC, and cores',
        text: 'RISC (ARM, RISC-V) uses simple, fixed-size instructions; CISC (x86) has complex ones. Modern CPUs have many cores, so parallel programs can run several threads truly at the same time.',
      },
    ],
    remember: ['Pipelining overlaps instruction stages.', 'Locality makes caches work.', 'Amdahl\'s law: the serial part limits speed-up.'],
    mistakes: ['Assuming 8 cores make any program 8 times faster.'],
  },

  security: {
    icon: '🔐',
    title: 'Security fundamentals',
    summary: 'Core security ideas every engineer should know: the CIA triad, authentication vs authorisation, encryption, hashing, and common attacks.',
    sections: [
      {
        heading: 'Core ideas',
        text: 'Confidentiality, Integrity, Availability. Authentication proves identity; authorisation grants permissions. Least privilege gives each user and program only what it needs.',
        example: 'An office building: your ID badge proves who you are (authentication); it opens only your floor (authorisation, least privilege).',
      },
      {
        heading: 'Encryption and hashing',
        text: 'Symmetric encryption (AES) uses one shared key; asymmetric (RSA, ECC) uses a public/private pair. Hashing (SHA-256) is one-way; passwords use slow salted hashes like bcrypt.',
      },
      {
        heading: 'Common attacks',
        text: 'SQL injection, XSS, CSRF, buffer overflows (writing past the end of memory in C), phishing, man-in-the-middle, and denial of service. Most are stopped by validating input, encrypting traffic and keeping software updated.',
      },
    ],
    remember: ['CIA triad.', 'AuthN ≠ AuthZ.', 'Hash passwords, encrypt data in transit.'],
    mistakes: ['Security through obscurity as the only defence.'],
  },

  distributed: {
    icon: '🌐',
    title: 'Distributed systems',
    summary: 'A distributed system is many computers working together as one. They gain scale and fault tolerance, but face partial failures, delays and disagreement.',
    sections: [
      {
        heading: 'Why it is hard',
        text: 'Networks drop and delay messages, clocks on different machines disagree, and a machine can fail halfway through a task. You cannot tell a slow machine from a dead one.',
        example: 'Planning a trip in a family WhatsApp group: messages arrive late, some people are offline, and two people book tickets at the same time because neither saw the other\'s message.',
      },
      {
        heading: 'Key ideas',
        text: [
          'CAP: during a network partition, choose consistency or availability.',
          'Consensus (Raft, Paxos): machines agree on one value or leader even if some fail; needs a majority (quorum).',
          'Replication and sharding: copies for safety, splits for scale.',
          'Idempotency and retries: safe to repeat a message.',
        ],
      },
    ],
    remember: ['Expect partial failure.', 'Majority quorums tolerate minority failures.', 'Do not trust wall clocks for ordering.'],
    mistakes: ['Assuming the network is reliable and instant.'],
  },

  compilers: {
    icon: '⚙',
    title: 'Compilers and runtimes',
    summary: 'A compiler translates source code into a lower-level form (machine code or bytecode) through a series of stages.',
    sections: [
      {
        heading: 'The stages',
        text: '1) Lexical analysis: split text into tokens. 2) Parsing: build a syntax tree using the grammar. 3) Semantic analysis: check types and names. 4) Intermediate code. 5) Optimisation. 6) Code generation.',
        example: 'Translating a letter: first separate the words, then understand the grammar of each sentence, check it makes sense, and finally write it in the new language, as smoothly as possible.',
        code: 'x = a + 2 * b\ntokens: [x] [=] [a] [+] [2] [*] [b]\ntree:      =\n         x    +\n            a    *\n               2   b',
      },
      {
        heading: 'Compiler, interpreter, JIT',
        text: 'A compiler translates everything before running. An interpreter runs code line by line. A JIT (in the JVM and JavaScript engines) interprets first, then compiles the hot parts to machine code while the program runs.',
      },
    ],
    remember: ['Lexer → parser → semantic check → IR → optimise → codegen.', 'Syntax errors come from the parser.', 'JIT combines both approaches.'],
    mistakes: ['Thinking Python never compiles (it compiles to bytecode first).'],
  },

  'design-principles': {
    icon: '📐',
    title: 'Design principles',
    summary: 'Principles like SOLID, DRY and KISS keep code easy to understand and change as it grows.',
    sections: [
      {
        heading: 'SOLID',
        text: [
          'S: Single responsibility: a class has one reason to change.',
          'O: Open/closed: extend behaviour without editing working code.',
          'L: Liskov substitution: a subclass must work wherever its parent is expected.',
          'I: Interface segregation: many small interfaces beat one giant one.',
          'D: Dependency inversion: depend on abstractions, not concrete classes.',
        ],
        example: 'A phone charger with a standard USB-C port (dependency inversion): any brand\'s cable works, and you can change the cable without rebuilding the phone.',
      },
      {
        heading: 'DRY, KISS, YAGNI',
        text: 'Don\'t Repeat Yourself: one place for each piece of knowledge. Keep It Simple: the simplest solution that works. You Aren\'t Gonna Need It: do not build features for imagined futures.',
      },
      {
        heading: 'Design patterns',
        text: 'Named, reusable solutions: Singleton (one shared instance), Factory (create objects without naming the class), Observer (notify subscribers of changes), Strategy (swap algorithms). Use them when they fit, not to show off.',
      },
    ],
    remember: ['Small, focused pieces.', 'Simple first.', 'Patterns are tools, not goals.'],
    mistakes: ['Over-engineering a small app with ten layers of abstraction.'],
  },
};
