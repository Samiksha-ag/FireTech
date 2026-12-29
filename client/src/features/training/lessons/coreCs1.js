// Core CS notes, part 1: how computers think, programming, OOP, networks, databases, OS.
export default {
  'number-systems': {
    icon: '🔢',
    title: 'Number systems',
    summary: 'Computers store everything as binary (base 2: only 0 and 1). Hexadecimal (base 16) is a short way for people to write binary.',
    sections: [
      {
        heading: 'Place values',
        text: 'In decimal each place is a power of 10 (ones, tens, hundreds). In binary each place is a power of 2: 1, 2, 4, 8, 16… So binary 1011 = 8 + 0 + 2 + 1 = 11.',
        example: 'A row of light bulbs labelled 8, 4, 2, 1. Switch on the 8, 2 and 1 bulbs and the row shows 11.',
        code: 'bin(11)          # \'0b1011\'\nint("1011", 2)   # 11\nhex(255)         # \'0xff\'\nint("ff", 16)    # 255',
      },
      {
        heading: 'Decimal to binary',
        text: 'Divide by 2 again and again, writing down the remainders; read them from bottom to top. 13 → 6 r1 → 3 r0 → 1 r1 → 0 r1, so 13 = 1101.',
      },
      {
        heading: 'Bits, bytes and hex',
        text: 'A bit is one 0/1. A byte is 8 bits (0–255). One hex digit = 4 bits, so a byte is exactly two hex digits: colours like `#FF8800` are three bytes (red, green, blue). Negative numbers use two\'s complement: flip the bits and add 1.',
      },
    ],
    remember: ['Binary places: 1, 2, 4, 8, 16, 32…', '1 byte = 8 bits = 2 hex digits.', 'n bits hold 2ⁿ different values.'],
    mistakes: ['Thinking 1 KB is exactly 1,000 bytes in every context (memory often uses 1,024).'],
  },

  'boolean-logic': {
    icon: '🔌',
    title: 'Boolean logic and gates',
    summary: 'Boolean logic works with true/false values using AND, OR and NOT. In hardware these are logic gates, the building blocks of every chip.',
    sections: [
      {
        heading: 'The basic operations',
        text: 'AND is 1 only if both inputs are 1. OR is 1 if at least one input is 1. NOT flips the input. XOR is 1 if the inputs are different. NAND and NOR are "universal": any circuit can be built from just one of them.',
        example: 'A bike that starts only if the key is in AND the kill-switch is on is an AND gate. A room light with two switches, either of which turns it on, is an OR gate.',
        code: 'A B | AND OR XOR\n0 0 |  0   0   0\n0 1 |  0   1   1\n1 0 |  0   1   1\n1 1 |  1   1   0',
      },
      {
        heading: 'De Morgan\'s laws',
        text: 'NOT (A AND B) = (NOT A) OR (NOT B). NOT (A OR B) = (NOT A) AND (NOT B). Useful for simplifying circuits and `if` conditions.',
      },
      {
        heading: 'From gates to computers',
        text: 'Gates combine into adders (which add binary numbers), flip-flops (which remember a bit), and finally registers, memory and the CPU.',
      },
    ],
    remember: ['AND = both, OR = either, XOR = different.', 'NAND alone can build anything.', 'De Morgan flips AND/OR when you negate.'],
    mistakes: ['Negating `A and B` as `not A and not B`.'],
  },

  'computer-basics': {
    icon: '💻',
    title: 'How a computer works',
    summary: 'A computer has a CPU that runs instructions, memory (RAM) that holds what is being worked on, storage that keeps files, and input/output devices.',
    sections: [
      {
        heading: 'The main parts',
        text: [
          'CPU: fetches an instruction, decodes it, executes it, billions of times a second.',
          'RAM: fast, temporary memory; cleared when power goes off.',
          'Storage (SSD/HDD): slower but permanent.',
          'I/O: keyboard, screen, network card.',
        ],
        example: 'A kitchen: the chef is the CPU, the counter is RAM (what you are cooking now), the fridge and store room are storage, and the order window is input/output.',
      },
      {
        heading: 'The memory hierarchy',
        text: 'Registers (inside the CPU) → cache (L1, L2, L3) → RAM → SSD → network. Each step down is bigger and cheaper but much slower. Programs are fast when the data they need is already close to the CPU.',
      },
      {
        heading: 'Hardware and software',
        text: 'The operating system manages the hardware and lets many programs share it. Programs are written in languages that are compiled or interpreted into the CPU\'s machine instructions.',
      },
    ],
    remember: ['Fetch → decode → execute.', 'RAM is temporary, storage is permanent.', 'Closer memory is faster.'],
    mistakes: ['Confusing RAM (memory) with storage ("my phone has 128 GB of RAM").'],
  },

  'programming-basics': {
    icon: '🧑‍💻',
    title: 'Programming basics',
    summary: 'Every program is built from a few ideas: variables, data types, conditions, loops and functions.',
    sections: [
      {
        heading: 'The building blocks',
        text: [
          'Variables store values with a name.',
          'Conditions (`if/else`) choose what to do.',
          'Loops repeat work.',
          'Functions package steps under a name so they can be reused.',
        ],
        example: 'A recipe: ingredients are variables, "if the dough is sticky add flour" is a condition, "stir 10 times" is a loop, and "make the dough" is a function you can use in many recipes.',
        code: 'def grade(marks):\n    if marks >= 90:\n        return "A"\n    elif marks >= 75:\n        return "B"\n    return "C"\n\nfor m in [95, 80, 60]:\n    print(grade(m))',
      },
      {
        heading: 'Compiled vs interpreted',
        text: 'Compiled languages (C, C++, Go) are translated to machine code before running: fast. Interpreted languages (Python, JavaScript) are run by another program, often with just-in-time compilation. Java compiles to bytecode that runs on the JVM.',
      },
      {
        heading: 'Static vs dynamic typing',
        text: 'Statically typed languages (Java, C++) check types before running; dynamically typed (Python, JS) check while running. Static types catch mistakes earlier; dynamic types are quicker to write.',
      },
    ],
    remember: ['Variables, conditions, loops, functions.', 'Functions should do one thing.', 'Readable names save hours.'],
    mistakes: ['Copy-pasting code instead of making a function.'],
  },

  oop: {
    icon: '🧱',
    title: 'Object-oriented programming',
    summary: 'OOP organises code around objects: bundles of data (fields) and behaviour (methods). A class is the blueprint; an object is one thing built from it.',
    sections: [
      {
        heading: 'Class and object',
        text: 'A class describes what every object of that kind has and can do. Each object has its own values.',
        example: 'A car design drawing is the class. Every car rolling out of the factory, each with its own colour and number plate, is an object.',
        code: 'class Player:\n    def __init__(self, name, level=1):\n        self.name = name\n        self.level = level\n    def level_up(self):\n        self.level += 1\n\nriya = Player("Riya")\nriya.level_up()     # riya.level == 2',
      },
      {
        heading: 'The four pillars',
        text: [
          'Encapsulation: keep data private and change it only through methods.',
          'Abstraction: show what an object does, hide how it does it.',
          'Inheritance: a class can reuse and extend another (Dog extends Animal).',
          'Polymorphism: the same method call does the right thing for different types (`shape.area()` for circles and squares).',
        ],
        example: 'A TV remote: you press "volume up" without knowing the electronics (abstraction); the same button works on every brand that follows the standard (polymorphism).',
      },
      {
        heading: 'Composition over inheritance',
        text: 'Deep inheritance trees become hard to change. Often it is better to build objects from parts ("a car has an engine") than to inherit ("a car is an engine").',
      },
    ],
    remember: ['Class = blueprint, object = instance.', 'Encapsulation, abstraction, inheritance, polymorphism.', 'Prefer composition for flexibility.'],
    mistakes: ['Inheriting just to reuse one method.', 'Making every field public.'],
  },

  networks: {
    icon: '📡',
    title: 'Networks 101',
    summary: 'A network lets computers talk. Data is broken into packets, addressed with IP addresses, and delivered using agreed rules called protocols.',
    sections: [
      {
        heading: 'IP addresses and ports',
        text: 'An IP address identifies a machine (like 142.250.183.14). A port identifies a program on that machine (443 for HTTPS, 22 for SSH). DNS turns names like google.com into IP addresses.',
        example: 'An IP address is a building\'s address; the port is the flat number; DNS is the contact list that turns "Riya\'s place" into the real address.',
      },
      {
        heading: 'TCP and UDP',
        text: 'TCP is reliable: it sets up a connection (three-way handshake), numbers packets, resends lost ones and keeps order. Used for web, email, files. UDP just sends packets with no guarantees: faster, used for video calls, games and DNS.',
        example: 'TCP is a registered post with acknowledgement; UDP is shouting across the playground: quick, but some words may be lost.',
      },
      {
        heading: 'The layers',
        text: 'The TCP/IP model: Application (HTTP, DNS) → Transport (TCP, UDP) → Internet (IP) → Link (Wi-Fi, Ethernet). The OSI model splits the same ideas into 7 layers: Physical, Data link, Network, Transport, Session, Presentation, Application.',
      },
    ],
    remember: ['IP finds the machine, the port finds the program.', 'TCP reliable and ordered, UDP fast and loose.', 'DNS: name → IP.'],
    mistakes: ['Mixing up the transport layer (TCP/UDP) with the application layer (HTTP).'],
  },

  dbms: {
    icon: '🗄',
    title: 'Database management systems',
    summary: 'A DBMS stores data in an organised way and lets many users read and change it safely at the same time.',
    sections: [
      {
        heading: 'Tables, keys and relations',
        text: 'A relational database stores tables of rows and columns. A primary key uniquely identifies each row; a foreign key in one table points to a primary key in another, linking them.',
        example: 'A college: a Students table (roll number as primary key) and a Marks table where each row has a roll number (foreign key) linking it to the student.',
      },
      {
        heading: 'Normalisation',
        text: 'Split data so each fact is stored once, to avoid inconsistencies. 1NF: no repeating groups, one value per cell. 2NF: no column depends on only part of a composite key. 3NF: no column depends on another non-key column.',
        example: 'If a student\'s phone number is written in 10 different mark rows, changing it in one row and forgetting the others leaves contradictory data.',
      },
      {
        heading: 'Transactions (ACID)',
        text: 'Atomicity (all or nothing), Consistency (rules always hold), Isolation (concurrent transactions do not interfere), Durability (committed data survives crashes).',
      },
    ],
    remember: ['Primary key = unique ID; foreign key = link.', 'Normalise to remove duplication.', 'ACID keeps data correct.'],
    mistakes: ['Storing comma-separated lists in one column.'],
  },

  sql: {
    icon: '🧾',
    title: 'SQL',
    summary: 'SQL is the language for asking questions of relational databases: select, filter, join, group and change data.',
    sections: [
      {
        heading: 'Reading data',
        text: 'SELECT picks columns, FROM names the table, WHERE filters rows, ORDER BY sorts, and LIMIT caps the count.',
        example: 'Asking the office clerk: "From the student register, give me the names of students in CSE with CGPA above 8, highest first."',
        code: 'SELECT name, cgpa\nFROM students\nWHERE branch = \'CSE\' AND cgpa > 8\nORDER BY cgpa DESC\nLIMIT 10;',
      },
      {
        heading: 'Joins',
        text: 'INNER JOIN keeps rows that match in both tables. LEFT JOIN keeps every row of the left table, with NULLs where there is no match.',
        code: 'SELECT s.name, m.subject, m.score\nFROM students s\nLEFT JOIN marks m ON m.roll_no = s.roll_no;',
      },
      {
        heading: 'Grouping',
        text: 'GROUP BY combines rows into groups, with aggregate functions like COUNT, SUM, AVG, MAX. WHERE filters rows before grouping; HAVING filters groups after.',
        code: 'SELECT branch, AVG(cgpa) AS avg_cgpa\nFROM students\nGROUP BY branch\nHAVING COUNT(*) > 30;',
      },
    ],
    remember: ['Order of execution: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY.', 'LEFT JOIN keeps unmatched left rows.', 'Indexes speed up WHERE and JOIN.'],
    mistakes: ['Using WHERE with an aggregate (use HAVING).', '`= NULL` instead of `IS NULL`.'],
  },

  os: {
    icon: '🪟',
    title: 'Operating systems',
    summary: 'The operating system manages the computer\'s hardware and lets many programs share the CPU, memory, files and devices safely.',
    sections: [
      {
        heading: 'What the OS does',
        text: 'Runs and schedules processes, manages memory, provides the file system, controls devices through drivers, and enforces security between users and programs. Programs ask it for things through system calls.',
        example: 'A school principal: decides which class uses the lab when (scheduling), assigns classrooms (memory), keeps the records room (file system), and makes sure one class does not barge into another (protection).',
      },
      {
        heading: 'Processes and threads',
        text: 'A process is a running program with its own memory. A thread is a path of execution inside a process; threads of the same process share memory, which makes them light but needs care (locks).',
        example: 'A process is a restaurant; threads are the cooks in that one kitchen, sharing the same ingredients and stove.',
      },
      {
        heading: 'Kernel and user mode',
        text: 'The kernel runs with full access to the hardware. Normal programs run in user mode and must ask the kernel. A crash in one user program does not take down the whole machine.',
      },
    ],
    remember: ['Process = own memory; threads share memory.', 'System calls cross into the kernel.', 'Context switches have a cost.'],
    mistakes: ['Saying threads have separate memory.'],
  },
};
