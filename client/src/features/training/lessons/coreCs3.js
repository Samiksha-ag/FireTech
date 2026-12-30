// Core CS notes, part 3: DBMS and computer networks, one note per subject topic
// (the subject list lives in trainingText.js, SUBJECTS).
export default {
  'dbms-intro': {
    icon: '🗂',
    title: 'What a DBMS is',
    summary: 'A DBMS (database management system) is software that stores data safely, lets many users read and change it at once, and answers questions about it. MySQL, PostgreSQL, Oracle and MongoDB are DBMSs.',
    sections: [
      {
        heading: 'Why not just files?',
        text: [
          'With plain files every program has to handle storage itself, and problems pile up: the same data copied in many files (redundancy), copies that disagree (inconsistency), no easy way to search, no control over who sees what, and broken data if two people save at once or the power goes off.',
          'A DBMS solves all of these in one place: one copy of the data, a query language (SQL), access control, transactions, backups and recovery.',
        ],
        example: 'A college keeping marks in separate Excel sheets per teacher ends up with a student\'s name spelt three ways. A database with one Students table fixes it once for everyone.',
      },
      {
        heading: 'The three-schema architecture',
        text: 'Data is described at three levels. The **external** level is what one user or app sees (a view). The **conceptual** (logical) level is the whole design: tables, columns, relations. The **internal** (physical) level is how it sits on disk: files, pages, indexes.',
        example: 'In a bank, the cashier\'s screen shows balances (external), the designers see all tables (conceptual), and the DBMS stores them in B+ tree files (internal).',
      },
      {
        heading: 'Data independence',
        text: '**Physical** data independence: you can change storage (add an index, move files) without changing the logical design. **Logical** data independence: you can change the logical design (add a column) without breaking the apps that use views. Physical is easier to achieve than logical.',
      },
      {
        heading: 'Kinds of databases',
        text: 'Relational (tables with rows and columns, SQL): MySQL, PostgreSQL. NoSQL: document (MongoDB), key-value (Redis), column-family (Cassandra), graph (Neo4j). DBA = database administrator, the person who manages the DBMS.',
      },
    ],
    remember: ['DBMS = one safe, shared, queryable copy of data.', 'Three levels: external (views), conceptual (logical), internal (physical).', 'Physical independence is easier than logical independence.'],
    mistakes: ['Saying "database" and "DBMS" mean the same: the database is the data, the DBMS is the software managing it.'],
  },

  'er-model': {
    icon: '🧩',
    title: 'ER model',
    summary: 'The Entity-Relationship (ER) model is a drawing of your data before you build tables: the things (entities), their details (attributes) and how they connect (relationships).',
    sections: [
      {
        heading: 'Entities and attributes',
        text: [
          'An **entity** is a real thing you store data about (Student, Course). Drawn as a rectangle. A **weak entity** cannot be identified on its own and depends on another (a Dependent of an Employee): double rectangle.',
          'Attributes (ovals): **simple** (age), **composite** (name = first + last), **multi-valued** (phone numbers, double oval), **derived** (age from date of birth, dashed oval), **key** attribute (underlined, like roll number).',
        ],
        example: 'For a hostel app: entity Student with key roll_no, composite name, multi-valued phones, and derived age from dob.',
      },
      {
        heading: 'Relationships and cardinality',
        text: 'A relationship (diamond) links entities: Student **enrols in** Course. Cardinality says how many: one-to-one (1:1, person–passport), one-to-many (1:N, department–employees), many-to-many (M:N, students–courses). Participation is **total** (every entity must take part, double line) or **partial**.',
        example: 'Every order must belong to a customer (total participation), but a customer may have zero orders (partial).',
      },
      {
        heading: 'From ER to tables',
        text: [
          'Each strong entity becomes a table; its key becomes the primary key.',
          '1:N: put the "one" side\'s key as a foreign key in the "many" side\'s table.',
          'M:N: make a new table holding both keys (enrolments(student_id, course_id)).',
          'Multi-valued attribute: its own table (student_phones(roll_no, phone)).',
        ],
        code: 'CREATE TABLE enrolments (\n  student_id INT REFERENCES students(id),\n  course_id  INT REFERENCES courses(id),\n  PRIMARY KEY (student_id, course_id)\n);',
      },
      {
        heading: 'Extended ER',
        text: '**Generalisation** (bottom-up: Car and Bike → Vehicle), **specialisation** (top-down: Employee → Engineer, Manager) and **aggregation** (treat a relationship as an entity so it can join another relationship).',
      },
    ],
    remember: ['Rectangle = entity, oval = attribute, diamond = relationship.', 'M:N always needs a separate junction table.', '1:N: foreign key goes on the many side.'],
    mistakes: ['Putting a list of values (all phone numbers) in one column instead of a separate table.'],
  },

  'db-keys': {
    icon: '🔑',
    title: 'Keys and constraints',
    summary: 'Keys are columns that identify a row or link tables. Constraints are rules the DBMS enforces so bad data never gets in.',
    sections: [
      {
        heading: 'The keys',
        text: [
          '**Super key**: any set of columns that uniquely identifies a row ({roll_no}, {roll_no, name}).',
          '**Candidate key**: a minimal super key: remove any column and it stops being unique ({roll_no}, {email}).',
          '**Primary key**: the one candidate key you choose. Unique and never NULL. The other candidate keys are **alternate keys**.',
          '**Composite key**: a key made of two or more columns ((student_id, course_id)).',
          '**Foreign key**: a column that points to the primary key of another table.',
        ],
        example: 'In a Students table, roll_no, email and Aadhaar number are all candidate keys. You pick roll_no as primary; email and Aadhaar become alternate keys.',
      },
      {
        heading: 'Integrity constraints',
        text: [
          '**Domain**: a value must be of the right type and range (age INT CHECK (age > 0)).',
          '**Entity integrity**: the primary key can never be NULL.',
          '**Referential integrity**: a foreign key must match an existing row, or be NULL. ON DELETE CASCADE removes children with the parent; RESTRICT refuses the delete.',
          '**UNIQUE**, **NOT NULL**, **CHECK** and **DEFAULT** are the everyday constraints.',
        ],
        code: 'CREATE TABLE orders (\n  id          INT PRIMARY KEY,\n  customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,\n  amount      DECIMAL(10,2) CHECK (amount >= 0)\n);',
      },
      {
        heading: 'Surrogate vs natural keys',
        text: 'A **natural** key comes from real data (email, PAN). A **surrogate** key is made up just to be an id (auto-increment number, UUID). Surrogates are stable: an email can change, an id should not.',
        example: 'If a user changes their email and email was the primary key, every order row pointing to them must change too. With a surrogate id, nothing else changes.',
      },
    ],
    remember: ['Candidate key = minimal super key.', 'Primary key: unique + NOT NULL, one per table.', 'Foreign key enforces referential integrity.'],
    mistakes: ['Thinking a table can have two primary keys: it has one primary key, which may be composite.', 'Forgetting that a foreign key column may be NULL unless you say NOT NULL.'],
  },

  normalization: {
    icon: '🧹',
    title: 'Normalization',
    summary: 'Normalization splits tables so each fact is stored once. It removes the insert, update and delete anomalies that duplicated data causes.',
    sections: [
      {
        heading: 'Anomalies and functional dependencies',
        text: [
          'If one table holds (student, course, teacher, teacher_phone), the teacher\'s phone is repeated in many rows. **Update anomaly**: change it in one row and miss another. **Insert anomaly**: cannot add a teacher who has no course yet. **Delete anomaly**: deleting the last student of a course loses the teacher\'s phone.',
          'A **functional dependency** X → Y means X decides Y: roll_no → name. Normal forms are rules about which dependencies are allowed.',
        ],
        example: 'A shop writes the customer\'s address on every bill. When the customer moves, old and new bills disagree: that is an update anomaly.',
      },
      {
        heading: '1NF, 2NF, 3NF, BCNF',
        text: [
          '**1NF**: every cell holds one atomic value, no lists or repeating groups.',
          '**2NF**: 1NF + no **partial dependency**: no non-key column depends on only part of a composite key.',
          '**3NF**: 2NF + no **transitive dependency**: a non-key column must not depend on another non-key column (roll_no → dept_id → dept_name breaks 3NF).',
          '**BCNF**: for every dependency X → Y, X must be a super key. Stricter than 3NF.',
        ],
        code: '-- Not 3NF: dept_name depends on dept_id, not on the key\nstudents(roll_no, name, dept_id, dept_name)\n-- 3NF\nstudents(roll_no, name, dept_id)\ndepartments(dept_id, dept_name)',
      },
      {
        heading: 'Good decompositions and when to stop',
        text: 'A split must be **lossless** (joining the parts gives back exactly the original) and ideally **dependency preserving**. 3NF is usually enough. Sometimes you **denormalize** on purpose (copy a value) to make heavy reads faster, accepting the update cost.',
        example: 'An e-commerce site stores the product name inside each order row too, so old orders still show the name it had when it was bought, and order pages need no join.',
      },
    ],
    remember: ['1NF atomic · 2NF no partial · 3NF no transitive · BCNF left side is a super key.', 'Every BCNF table is in 3NF, not the other way round.', 'Decomposition must be lossless.'],
    mistakes: ['Saying 2NF matters for a table with a single-column key: with no composite key there can be no partial dependency.', 'Normalising so far that every page needs ten joins.'],
  },

  'sql-joins': {
    icon: '🔗',
    title: 'Joins, subqueries and views',
    summary: 'Joins combine rows from two tables on a matching column. Subqueries put one query inside another. Views save a query under a name.',
    sections: [
      {
        heading: 'Kinds of joins',
        text: [
          '**INNER JOIN**: only rows that match in both tables.',
          '**LEFT JOIN**: every row of the left table, with NULLs where the right has no match. **RIGHT JOIN** is the mirror.',
          '**FULL OUTER JOIN**: every row from both sides.',
          '**CROSS JOIN**: every pair (m × n rows). **SELF JOIN**: a table joined to itself (employee and their manager).',
        ],
        example: 'Students LEFT JOIN Fees shows every student, and NULL fees reveal who has not paid yet. An INNER JOIN would hide them.',
        code: 'SELECT s.name, f.amount\nFROM students s\nLEFT JOIN fees f ON f.student_id = s.id\nWHERE f.id IS NULL;   -- students with no fee row',
      },
      {
        heading: 'Subqueries',
        text: 'A subquery is a query inside WHERE, FROM or SELECT. A **correlated** subquery uses a column from the outer query, so it runs once per outer row. EXISTS checks whether a subquery returns any row; IN compares against a list.',
        code: '-- employees paid more than their department\'s average\nSELECT name FROM employees e\nWHERE salary > (SELECT AVG(salary) FROM employees\n                WHERE dept_id = e.dept_id);',
      },
      {
        heading: 'Views and set operations',
        text: 'A **view** is a saved SELECT you can query like a table; it hides complexity and columns users should not see. A **materialized view** stores the result and must be refreshed. UNION joins results and removes duplicates; UNION ALL keeps them (faster). INTERSECT and EXCEPT (MINUS) also exist.',
        example: 'A "toppers" view over marks lets the notice-board app read the top 10 without knowing how marks are stored.',
      },
      {
        heading: 'Classic interview query',
        text: 'Second highest salary: take the highest salary that is below the maximum. Or use DENSE_RANK() OVER (ORDER BY salary DESC) and keep rank 2.',
        code: 'SELECT MAX(salary) FROM employees\nWHERE salary < (SELECT MAX(salary) FROM employees);',
      },
    ],
    remember: ['LEFT JOIN keeps all left rows; unmatched right columns are NULL.', 'Correlated subquery = runs per outer row.', 'UNION removes duplicates, UNION ALL does not.'],
    mistakes: ['Putting a condition on the right table in WHERE after a LEFT JOIN, which silently turns it into an INNER JOIN. Put it in ON instead.', 'Writing `= NULL` instead of `IS NULL`.'],
  },

  transactions: {
    icon: '💳',
    title: 'Transactions and ACID',
    summary: 'A transaction is a group of steps that must happen completely or not at all. ACID is the promise a database makes about transactions.',
    sections: [
      {
        heading: 'ACID',
        text: [
          '**Atomicity**: all steps happen, or none (rollback on failure).',
          '**Consistency**: the data moves from one valid state to another; every rule (constraint) still holds.',
          '**Isolation**: transactions running together do not see each other\'s half-done work.',
          '**Durability**: once committed, the change survives a crash (it is in the log on disk).',
        ],
        example: 'Sending ₹500 by UPI: debit your account and credit your friend\'s. If the credit fails, atomicity rolls back the debit, so money never disappears.',
        code: 'BEGIN;\nUPDATE accounts SET balance = balance - 500 WHERE id = 1;\nUPDATE accounts SET balance = balance + 500 WHERE id = 2;\nCOMMIT;   -- or ROLLBACK on any error',
      },
      {
        heading: 'Transaction states',
        text: 'Active (running) → Partially committed (last step done) → Committed. Or Active → Failed → Aborted (rolled back). After abort the transaction may be restarted or killed.',
      },
      {
        heading: 'Read anomalies and isolation levels',
        text: [
          '**Dirty read**: reading another transaction\'s uncommitted change. **Non-repeatable read**: the same row gives different values in one transaction. **Phantom read**: the same query returns new rows.',
          'Isolation levels, weakest to strongest: **Read Uncommitted** (allows all three), **Read Committed** (no dirty reads; PostgreSQL default), **Repeatable Read** (no non-repeatable reads; MySQL InnoDB default), **Serializable** (none; as if run one by one).',
        ],
        example: 'Two people book the last seat. Under weak isolation both may read "1 seat left" and both book. Serializable (or a row lock) lets only one succeed.',
      },
      {
        heading: 'How durability and atomicity are built',
        text: 'Before changing data pages, the DBMS writes the change to a **write-ahead log (WAL)**. After a crash it **redoes** committed work and **undoes** uncommitted work from the log. Checkpoints limit how much log must be replayed.',
      },
    ],
    remember: ['ACID: Atomicity, Consistency, Isolation, Durability.', 'Dirty → non-repeatable → phantom; Serializable stops all three.', 'Durability comes from the write-ahead log.'],
    mistakes: ['Confusing ACID consistency (rules hold) with CAP consistency (all replicas agree).'],
  },

  'concurrency-control': {
    icon: '🚦',
    title: 'Concurrency control',
    summary: 'Concurrency control lets many transactions run at the same time while giving the same result as running them one after another.',
    sections: [
      {
        heading: 'Schedules and serializability',
        text: [
          'A **schedule** is the order in which steps of different transactions run. A **serial** schedule runs them one by one. A schedule is **serializable** if its result equals some serial schedule.',
          '**Conflict serializable**: draw a precedence graph (edge T1 → T2 when T1 does a conflicting step first: read-write, write-read or write-write on the same item). No cycle → conflict serializable.',
        ],
        example: 'Two cashiers updating the same account: T1 reads ₹1000, T2 reads ₹1000, T1 writes 900, T2 writes 1100. The ₹100 withdrawal is lost: a lost update, not serializable.',
      },
      {
        heading: 'Locks and two-phase locking',
        text: [
          '**Shared (S) lock** to read: many may hold it. **Exclusive (X) lock** to write: only one, and no S locks alongside.',
          '**Two-phase locking (2PL)**: a growing phase (only take locks) then a shrinking phase (only release). It guarantees conflict serializability but can deadlock. **Strict 2PL** holds X locks until commit, which also avoids cascading rollbacks.',
        ],
        code: '-- lock the row while you decide\nBEGIN;\nSELECT seats FROM shows WHERE id = 7 FOR UPDATE;\nUPDATE shows SET seats = seats - 1 WHERE id = 7;\nCOMMIT;',
      },
      {
        heading: 'Without locks: timestamps and MVCC',
        text: '**Timestamp ordering** gives each transaction a start time and aborts any step that would break that order. **MVCC** (multi-version concurrency control, used by PostgreSQL and MySQL InnoDB) keeps old versions of rows, so readers never block writers: each transaction reads a snapshot.',
        example: 'While a long report reads yesterday\'s snapshot of orders, new orders keep coming in without waiting for the report.',
      },
      {
        heading: 'Deadlocks in databases',
        text: 'T1 locks A and waits for B, T2 locks B and waits for A. The DBMS finds the cycle in a **wait-for graph** and aborts one transaction (the victim). Wait-die and wound-wait are timestamp schemes that prevent it.',
      },
    ],
    remember: ['Serializable = same result as some serial order.', 'Precedence graph without a cycle → conflict serializable.', '2PL: grow then shrink; strict 2PL holds write locks till commit.'],
    mistakes: ['Thinking 2PL prevents deadlocks: it guarantees serializability, not deadlock freedom.'],
  },

  indexing: {
    icon: '📇',
    title: 'Indexing and B+ trees',
    summary: 'An index is a sorted lookup structure on a column, like the index at the back of a book, so the DBMS finds rows without reading the whole table.',
    sections: [
      {
        heading: 'Why indexes help',
        text: 'Without an index a query scans every row (O(n)). A B+ tree index finds a key in O(log n) disk reads. The cost: extra disk space, and every INSERT, UPDATE and DELETE must update the index too.',
        example: 'Finding a word in a 1,000-page book by reading every page vs turning to the index at the back.',
        code: 'CREATE INDEX idx_users_email ON users(email);\nEXPLAIN SELECT * FROM users WHERE email = \'a@b.com\';',
      },
      {
        heading: 'B+ trees',
        text: 'A B+ tree is a balanced tree with many keys per node (high fan-out), so it is only 3–4 levels deep even for millions of rows. All data pointers are in the **leaves**, and the leaves are linked in order, which makes range queries (BETWEEN, ORDER BY) fast. A B tree stores data in inner nodes too and has no linked leaves.',
      },
      {
        heading: 'Kinds of indexes',
        text: [
          '**Clustered** (primary) index: the table rows themselves are stored in index order. Only one per table.',
          '**Non-clustered** (secondary) index: a separate structure pointing to rows. Many per table.',
          '**Dense** index: an entry for every key. **Sparse** index: an entry per block.',
          '**Hash** index: O(1) for exact matches, useless for ranges. **Composite** index on (a, b) helps queries on a, or a and b, but not on b alone (leftmost-prefix rule).',
        ],
        example: 'A phone book is clustered by surname. A separate list "by city" pointing to pages is a non-clustered index.',
      },
      {
        heading: 'When an index is not used',
        text: 'Functions on the column (WHERE LOWER(email) = …), a leading wildcard (LIKE \'%gmail\'), very low selectivity (a gender column) or a tiny table often make the planner scan instead. Check with EXPLAIN.',
      },
    ],
    remember: ['B+ tree: balanced, data in linked leaves, great for ranges.', 'One clustered index per table, many non-clustered.', 'Composite index follows the leftmost prefix.'],
    mistakes: ['Adding an index on every column: writes get slower and many go unused.'],
  },

  'sql-vs-nosql': {
    icon: '⚖',
    title: 'SQL vs NoSQL',
    summary: 'SQL databases store tables with a fixed schema and strong transactions. NoSQL databases trade some of that for flexible data and easy horizontal scaling.',
    sections: [
      {
        heading: 'The four NoSQL families',
        text: [
          '**Document** (MongoDB): JSON-like documents, flexible fields.',
          '**Key-value** (Redis, DynamoDB): get and put by key, very fast.',
          '**Column-family** (Cassandra, HBase): rows with many columns, built for huge write loads.',
          '**Graph** (Neo4j): nodes and edges, for relationships like friends of friends.',
        ],
        example: 'A product catalogue where phones have "RAM" and shirts have "size" fits documents well; a bank ledger fits SQL tables.',
      },
      {
        heading: 'Side by side',
        text: [
          'Schema: SQL fixed and enforced; NoSQL flexible (schema-on-read).',
          'Scaling: SQL usually scales up (a bigger machine) plus read replicas; NoSQL is designed to scale out (sharding across many machines).',
          'Transactions: SQL gives full ACID; many NoSQL stores give BASE (Basically Available, Soft state, Eventually consistent), though MongoDB now supports multi-document transactions.',
          'Queries: SQL has joins; NoSQL usually stores related data together instead.',
        ],
      },
      {
        heading: 'CAP in one line',
        text: 'In a distributed store, when the network splits (Partition) you must choose between Consistency (every read sees the latest write) and Availability (every request gets an answer). Cassandra leans AP; a single-leader SQL setup leans CP.',
        example: 'A shopping cart can be briefly out of date (AP is fine). A bank balance must not be (CP).',
      },
    ],
    remember: ['Document, key-value, column-family, graph.', 'SQL: ACID + joins + fixed schema. NoSQL: flexible + scale-out.', 'CAP: during a partition, choose C or A.'],
    mistakes: ['"NoSQL is faster than SQL" in general: it depends entirely on the access pattern.'],
  },

  'osi-model': {
    icon: '🧱',
    title: 'OSI and TCP/IP models',
    summary: 'The OSI model splits networking into 7 layers, each doing one job and serving the layer above. The TCP/IP model is the 4-layer version the internet actually uses.',
    sections: [
      {
        heading: 'The 7 layers (top to bottom)',
        text: [
          '7 **Application**: what apps speak: HTTP, DNS, SMTP, FTP.',
          '6 **Presentation**: formats, encryption, compression (TLS, JPEG).',
          '5 **Session**: opens, keeps and closes conversations.',
          '4 **Transport**: end-to-end delivery between processes, ports: TCP, UDP. Unit: segment.',
          '3 **Network**: logical addressing and routing: IP, ICMP. Device: router. Unit: packet.',
          '2 **Data link**: delivery on one link, MAC addresses, error detection: Ethernet, Wi-Fi. Device: switch. Unit: frame.',
          '1 **Physical**: bits as signals on wire, fibre or radio. Device: hub. Unit: bit.',
        ],
        example: 'Mnemonic from layer 7 down: "All People Seem To Need Data Processing".',
      },
      {
        heading: 'Encapsulation',
        text: 'Going down, each layer adds its own header: data → segment (TCP header) → packet (IP header) → frame (MAC header and trailer) → bits. The receiver strips them off in reverse order.',
        example: 'Like a letter put in an envelope, then in a courier bag with a city label, then on a truck: each stage adds its own label and the receiver unwraps them.',
      },
      {
        heading: 'TCP/IP model',
        text: '4 layers: **Application** (OSI 5–7), **Transport** (4), **Internet** (3), **Network access / Link** (1–2). Some books use 5 layers, keeping physical separate.',
      },
    ],
    remember: ['Bit → frame → packet → segment → data.', 'Hub L1, switch L2, router L3.', 'TCP/IP: application, transport, internet, link.'],
    mistakes: ['Putting TCP at the network layer: TCP and UDP are transport (layer 4), IP is network (layer 3).'],
  },

  'network-devices': {
    icon: '🔌',
    title: 'Network devices and topologies',
    summary: 'Hubs, switches, routers and their friends move data between machines. Each works at a different layer and knows a different kind of address.',
    sections: [
      {
        heading: 'The devices',
        text: [
          '**Hub** (L1): repeats every bit to every port. Everyone shares one collision domain.',
          '**Switch** (L2): learns which MAC address is on which port and sends frames only there. Each port is its own collision domain.',
          '**Router** (L3): joins different networks and picks the path by IP address. Each interface is its own broadcast domain.',
          '**Gateway**: connects networks that speak different protocols. **Modem**: turns digital data into line signals and back. **Access point**: brings Wi-Fi devices onto a wired network.',
          '**Firewall**: allows or blocks traffic by rules. **Proxy**: makes requests on behalf of clients (caching, filtering).',
        ],
        example: 'Your home "router" is really several boxes in one: a modem, a router, a switch with 4 LAN ports, a Wi-Fi access point and a small firewall.',
      },
      {
        heading: 'Topologies',
        text: '**Bus** (one shared cable), **star** (everyone to a central switch: common in offices), **ring**, **mesh** (many links, fault tolerant, expensive), **tree** (stars joined in a hierarchy). LAN = one building, MAN = a city, WAN = across countries (the internet).',
        example: 'In a star, one broken cable only cuts off one PC; if the central switch dies, everyone is cut off.',
      },
      {
        heading: 'Transmission modes',
        text: '**Simplex**: one way only (keyboard to computer). **Half duplex**: both ways, one at a time (walkie-talkie). **Full duplex**: both ways at once (phone call).',
      },
    ],
    remember: ['Hub floods, switch learns MACs, router routes by IP.', 'Switch splits collision domains, router splits broadcast domains.', 'Star is the most common LAN topology.'],
    mistakes: ['Saying a switch uses IP addresses to forward frames: a plain (L2) switch uses MAC addresses.'],
  },

  'data-link-layer': {
    icon: '🔗',
    title: 'Data link layer',
    summary: 'The data link layer delivers frames across one link: it adds MAC addresses, detects errors, and decides who may talk on a shared medium.',
    sections: [
      {
        heading: 'MAC addresses and framing',
        text: 'A MAC address is a 48-bit hardware address written as 6 hex pairs (3C:22:FB:…); the first half names the maker. A frame wraps the packet with destination MAC, source MAC, type, and a trailer with a CRC checksum.',
        example: 'IP is like a home address that can change when you move; the MAC is like the serial number printed on your phone.',
      },
      {
        heading: 'Error detection and correction',
        text: [
          '**Parity bit**: one extra bit makes the count of 1s even (or odd). Catches single-bit errors.',
          '**Checksum**: add up the data words and send the sum.',
          '**CRC** (cyclic redundancy check): divides the data by a fixed polynomial and sends the remainder; catches burst errors. Ethernet uses CRC-32.',
          '**Hamming code** can also **correct** single-bit errors by placing parity bits at positions 1, 2, 4, 8…',
        ],
      },
      {
        heading: 'Flow control and sharing the medium',
        text: [
          '**Stop-and-wait**: send one frame, wait for ACK. **Sliding window** (Go-Back-N, Selective Repeat): send several frames before waiting.',
          '**CSMA/CD** (old wired Ethernet): listen, send, and if a collision happens stop and wait a random time. **CSMA/CA** (Wi-Fi): avoid collisions up front because radios cannot detect them while sending.',
        ],
        example: 'People in a meeting: listen before speaking (carrier sense); if two start together, both stop and wait a random moment before trying again (collision detection with backoff).',
      },
    ],
    remember: ['MAC = 48 bits, used on the local link only.', 'CRC detects, Hamming corrects.', 'Wired Ethernet: CSMA/CD; Wi-Fi: CSMA/CA.'],
    mistakes: ['Thinking a MAC address travels across the internet: it is rewritten at every router hop.'],
  },

  'tcp-udp': {
    icon: '🤝',
    title: 'TCP and UDP in depth',
    summary: 'TCP gives a reliable, ordered byte stream with a connection. UDP sends independent datagrams with no promises, which makes it light and fast.',
    sections: [
      {
        heading: 'TCP vs UDP',
        text: [
          'TCP: connection-oriented, reliable (ACKs and retransmission), ordered, flow and congestion control, 20-byte header. Used by HTTP/1.1 and 2, email, SSH, file transfer.',
          'UDP: connectionless, no delivery or order guarantee, 8-byte header, no handshake delay. Used by DNS, video calls, online games, live streaming, and QUIC (HTTP/3) which builds reliability on top of it.',
        ],
        example: 'TCP is a registered courier that confirms every parcel; UDP is shouting across a field: quick, but some words may be lost, and for a live call that is better than waiting.',
      },
      {
        heading: 'The three-way handshake and closing',
        text: 'Open: client sends **SYN** (seq = x), server replies **SYN-ACK** (seq = y, ack = x+1), client sends **ACK** (ack = y+1). Close: a four-way exchange of FIN and ACK in each direction; the side that closes first waits in **TIME_WAIT** so late packets die out.',
        code: 'Client                Server\n  | --- SYN x ---------> |\n  | <-- SYN y, ACK x+1 - |\n  | --- ACK y+1 -------> |   connection open',
      },
      {
        heading: 'Flow control and congestion control',
        text: [
          '**Flow control** protects the receiver: it advertises a **receive window** (how many bytes it can take); the sender never has more unacknowledged data than that.',
          '**Congestion control** protects the network: **slow start** doubles the congestion window each round trip until a threshold, then **congestion avoidance** grows it by one segment per round trip. On loss the window is cut (fast retransmit after 3 duplicate ACKs).',
        ],
        example: 'Flow control: the person you are pouring water for says "my glass holds 200 ml". Congestion control: you slow down because the pipe itself is getting blocked.',
      },
    ],
    remember: ['SYN → SYN-ACK → ACK.', 'Flow control = receiver window; congestion control = network window.', 'UDP for DNS, games, calls; TCP when every byte matters.'],
    mistakes: ['Saying UDP is "unreliable so never used": DNS, video calls and HTTP/3 depend on it.'],
  },

  routing: {
    icon: '🧭',
    title: 'Routing, NAT, DHCP and ARP',
    summary: 'Routers pick the path for each packet. NAT lets many private devices share one public IP, DHCP hands out addresses, and ARP finds the MAC for an IP.',
    sections: [
      {
        heading: 'Routing',
        text: [
          'Each router has a **routing table**: destination network → next hop. **Static** routes are typed in by an admin; **dynamic** routes are learned from neighbours.',
          '**Distance vector** (RIP): share your whole table with neighbours, hop count as cost; simple but slow to converge (count-to-infinity). **Link state** (OSPF): every router learns the full map and runs Dijkstra. **BGP** (path vector) connects the big networks (ISPs) of the internet.',
        ],
        example: 'Distance vector is asking neighbours "how far is Delhi from you?"; link state is everyone sharing a full road map and each computing the shortest path.',
      },
      {
        heading: 'NAT',
        text: 'Homes use private IPs (192.168.x.x, 10.x.x.x, 172.16–31.x.x). **NAT** in the router rewrites the source to the one public IP and remembers the mapping by port (PAT), so replies come back to the right device. It also saves IPv4 addresses.',
      },
      {
        heading: 'DHCP and ARP',
        text: [
          '**DHCP** gives a joining device its IP, subnet mask, gateway and DNS server in four steps: **D**iscover, **O**ffer, **R**equest, **A**ck (DORA).',
          '**ARP** asks on the local network "who has 192.168.1.1?" and the owner replies with its MAC. Results are cached in the ARP table. ARP spoofing is the attack of answering falsely.',
        ],
        example: 'Joining café Wi-Fi: DHCP gives your phone an address, ARP finds the router\'s MAC, and NAT shares the café\'s one public IP among everyone.',
      },
      {
        heading: 'Handy tools',
        text: '`ping` checks reachability (ICMP echo). `traceroute`/`tracert` lists each router hop using increasing TTL values. `ipconfig`/`ip addr` shows your IP, and `arp -a` shows the ARP cache.',
      },
    ],
    remember: ['RIP = distance vector, OSPF = link state, BGP = between ISPs.', 'DHCP: DORA.', 'ARP: IP → MAC on the local network.'],
    mistakes: ['Thinking NAT is a security feature by design: it hides devices as a side effect, but a firewall does the real filtering.'],
  },

  dns: {
    icon: '📒',
    title: 'DNS',
    summary: 'DNS (Domain Name System) is the internet\'s phone book: it turns names like example.com into IP addresses.',
    sections: [
      {
        heading: 'How a lookup works',
        text: [
          'Your browser checks its cache, then the OS cache, then asks a **recursive resolver** (your ISP\'s, or 8.8.8.8 / 1.1.1.1).',
          'The resolver asks a **root server** ("who knows .com?"), then the **TLD server** for .com ("who knows example.com?"), then the **authoritative server** for example.com, which gives the IP. The answer is cached for its **TTL**.',
        ],
        example: 'Asking reception for a person: reception (resolver) asks the building directory (root), which sends it to the right floor (TLD), whose desk (authoritative) gives the room number.',
      },
      {
        heading: 'Record types',
        text: '**A**: name → IPv4. **AAAA**: name → IPv6. **CNAME**: an alias to another name. **MX**: the mail server. **NS**: the authoritative name servers. **TXT**: free text (used for domain verification and SPF). **PTR**: reverse lookup, IP → name.',
        code: 'nslookup example.com\n# Windows/Linux: shows the A record\nnslookup -type=MX gmail.com',
      },
      {
        heading: 'Details interviewers ask',
        text: 'DNS uses **UDP port 53** for normal queries and TCP 53 for large answers and zone transfers. A TTL that is too long makes changes slow to spread ("propagation"). DNS-over-HTTPS hides your lookups from the network.',
      },
    ],
    remember: ['Resolver → root → TLD → authoritative.', 'A, AAAA, CNAME, MX, NS, TXT.', 'Port 53, mostly UDP.'],
    mistakes: ['Thinking DNS is one central server: it is a distributed, cached hierarchy.'],
  },

  http: {
    icon: '🌍',
    title: 'HTTP and HTTPS',
    summary: 'HTTP is the request-response language of the web. HTTPS is HTTP inside an encrypted TLS connection.',
    sections: [
      {
        heading: 'Requests and responses',
        text: [
          'A request has a **method**, a path, headers and maybe a body. Methods: **GET** read, **POST** create, **PUT** replace, **PATCH** update part, **DELETE** remove. GET, PUT and DELETE are **idempotent** (repeating them gives the same result); POST is not.',
          'Status codes: **2xx** success (200 OK, 201 Created, 204 No Content), **3xx** redirect (301 permanent, 304 Not Modified), **4xx** client error (400, 401 not logged in, 403 forbidden, 404, 429 too many requests), **5xx** server error (500, 502 bad gateway, 503 unavailable).',
        ],
        code: 'GET /api/users/42 HTTP/1.1\nHost: example.com\nAccept: application/json\n\nHTTP/1.1 200 OK\nContent-Type: application/json\n\n{"id":42,"name":"Asha"}',
      },
      {
        heading: 'State: cookies and sessions',
        text: 'HTTP is **stateless**: each request stands alone. Cookies let the server remember you: it sends Set-Cookie, the browser sends it back on every request. Flags: HttpOnly (scripts cannot read it), Secure (HTTPS only), SameSite (limits cross-site sending).',
        example: 'A movie ticket stub: the cinema does not remember your face, but the stub (cookie) proves you already paid.',
      },
      {
        heading: 'HTTPS and TLS',
        text: 'In the TLS handshake the server sends its **certificate** (signed by a trusted certificate authority), the two sides agree on a shared secret using public-key cryptography, then switch to fast **symmetric** encryption for the data. Default ports: HTTP 80, HTTPS 443.',
      },
      {
        heading: 'Versions',
        text: 'HTTP/1.1: keep-alive connections, one request at a time per connection. HTTP/2: many requests multiplexed on one TCP connection, binary, header compression. HTTP/3: runs on QUIC over UDP, so one lost packet no longer stalls every stream.',
      },
    ],
    remember: ['401 = not authenticated, 403 = not allowed.', 'HTTP is stateless; cookies add state.', 'TLS: asymmetric to agree a key, symmetric for data.'],
    mistakes: ['Saying PUT and PATCH are the same: PUT replaces the whole resource, PATCH changes part of it.'],
  },
};
