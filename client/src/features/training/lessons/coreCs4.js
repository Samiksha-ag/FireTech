// Core CS notes, part 4: operating systems and OOP, one note per subject topic
// (the subject list lives in trainingText.js, SUBJECTS).
export default {
  'process-management': {
    icon: '⚙',
    title: 'Processes',
    summary: 'A process is a program in action: its code plus its own memory, open files and CPU state. The OS creates, schedules, switches and ends processes.',
    sections: [
      {
        heading: 'Program vs process, and the PCB',
        text: [
          'A **program** is a file on disk (passive). A **process** is that program running (active). One program can run as many processes, like two Chrome windows.',
          'A process\'s memory has four parts: **text** (code), **data** (globals), **heap** (dynamic memory, grows up) and **stack** (function calls, grows down).',
          'The OS keeps a **Process Control Block (PCB)** for each: process id, state, program counter, CPU registers, scheduling priority, memory limits and the list of open files.',
        ],
        example: 'A recipe book is the program; you actually cooking from it, with your own pans and progress, is the process. Two people cooking the same recipe are two processes.',
      },
      {
        heading: 'Process states',
        text: '**New** → **Ready** (waiting for a CPU) → **Running** → back to Ready when its time slice ends (preempted), or to **Waiting/Blocked** when it needs I/O, then Ready again when the I/O finishes → **Terminated**. The scheduler moves processes between these queues.',
        code: 'New → Ready ⇄ Running → Terminated\n         ↑        ↓\n         └─ Waiting (I/O)',
      },
      {
        heading: 'Context switch',
        text: 'Switching the CPU from one process to another: save the old one\'s registers and program counter into its PCB, load the new one\'s. It is pure overhead (no useful work happens), so too many switches slow the system.',
      },
      {
        heading: 'Creating processes and talking between them',
        text: [
          'On Unix, `fork()` copies the current process (returns 0 in the child, the child\'s pid in the parent) and `exec()` replaces its program. A child that has ended but not been collected by `wait()` is a **zombie**; a child whose parent died is an **orphan** (adopted by init).',
          '**IPC** (inter-process communication): pipes, message queues, shared memory (fastest), sockets and signals.',
        ],
        code: 'pid = os.fork()\nif pid == 0:\n    print("child")\nelse:\n    os.wait()          # avoid a zombie\n    print("parent of", pid)',
      },
    ],
    remember: ['Process = program in execution, with its own memory.', 'PCB stores everything needed to resume it.', 'Context switch = save one PCB, load another.'],
    mistakes: ['Saying fork() starts a new program: it copies the current one; exec() loads a new program.'],
  },

  threads: {
    icon: '🧵',
    title: 'Threads',
    summary: 'A thread is a path of execution inside a process. Threads of one process share its memory and files but each has its own stack and registers.',
    sections: [
      {
        heading: 'Thread vs process',
        text: [
          'Threads **share** code, data, heap and open files; each thread has its **own** stack, program counter and registers.',
          'Threads are cheaper to create and switch between, and they talk through shared memory. But one bad thread can crash the whole process, and shared data needs synchronization. Processes are isolated: safer, heavier.',
        ],
        example: 'A word processor: one thread takes your typing, one checks spelling, one autosaves. All work on the same document (shared memory).',
      },
      {
        heading: 'User and kernel threads',
        text: '**User-level threads** are managed by a library: fast to switch, but if one blocks on I/O the whole process may block, and they cannot use several cores. **Kernel-level threads** are managed by the OS: true parallelism on multiple cores. Models: many-to-one, one-to-one (Linux, Windows), many-to-many.',
      },
      {
        heading: 'Concurrency vs parallelism',
        text: '**Concurrency**: dealing with many tasks at once by interleaving them (possible on one core). **Parallelism**: actually running them at the same instant on many cores. Python\'s GIL means CPU-heavy Python threads do not run in parallel; use processes for that.',
        example: 'One cook switching between two dishes is concurrency; two cooks each making a dish is parallelism.',
        code: 'import threading\nt = threading.Thread(target=download, args=(url,))\nt.start()\nt.join()   # wait for it to finish',
      },
    ],
    remember: ['Threads share heap and data, not stacks.', 'Kernel threads can run on many cores.', 'Concurrency = interleaving, parallelism = same instant.'],
    mistakes: ['Thinking more threads always means faster: switching costs and lock contention can make it slower.'],
  },

  synchronization: {
    icon: '🔒',
    title: 'Synchronization',
    summary: 'When threads or processes share data, their steps can interleave badly. Synchronization tools make sure only safe orders happen.',
    sections: [
      {
        heading: 'Race conditions and the critical section',
        text: [
          'A **race condition** is when the result depends on the timing of threads. `count += 1` is really read, add, write: two threads can both read 5 and both write 6.',
          'The **critical section** is the code that touches shared data. A correct solution needs **mutual exclusion** (one at a time), **progress** (if no one is inside, someone waiting gets in) and **bounded waiting** (no one waits forever).',
        ],
        example: 'Two people editing the same cell of a shared sheet offline: whoever syncs last silently overwrites the other.',
      },
      {
        heading: 'Mutex, semaphore, monitor',
        text: [
          '**Mutex** (lock): lock before the critical section, unlock after. Only the owner unlocks.',
          '**Semaphore**: an integer with wait() (P, decrement, block if it would go below 0) and signal() (V, increment). A **binary** semaphore is 0/1; a **counting** semaphore allows N users at once.',
          '**Monitor**: a language-level object where only one thread runs its methods at a time, with condition variables for waiting (Java `synchronized`, wait/notify).',
          '**Spinlock**: busy-waits instead of sleeping; good only for very short waits on multi-core machines.',
        ],
        code: 'lock = threading.Lock()\ndef add():\n    global count\n    with lock:          # critical section\n        count += 1',
      },
      {
        heading: 'Classic problems',
        text: [
          '**Producer-consumer** (bounded buffer): semaphores `empty` (free slots), `full` (filled slots) and a `mutex`.',
          '**Readers-writers**: many readers at once, but a writer needs exclusive access; watch for writer starvation.',
          '**Dining philosophers**: five philosophers, five forks; if each picks up the left fork first, everyone waits forever (deadlock). Fix: pick forks in a fixed global order, or allow only four to sit.',
        ],
        example: 'A counting semaphore of 3 is a parking lot with 3 spaces: the gate lets cars in until it reaches 0, and each car leaving signals one more space.',
      },
    ],
    remember: ['Race = result depends on timing.', 'Mutual exclusion, progress, bounded waiting.', 'Mutex has an owner; a semaphore is a counter.'],
    mistakes: ['Using a binary semaphore and a mutex as if identical: any thread can signal a semaphore, only the owner unlocks a mutex.'],
  },

  deadlocks: {
    icon: '🔁',
    title: 'Deadlocks',
    summary: 'A deadlock is a set of processes each waiting for a resource another one holds, so none can ever move on.',
    sections: [
      {
        heading: 'The four Coffman conditions',
        text: [
          'All four must hold at once:',
          '1 **Mutual exclusion**: a resource is used by one process at a time.',
          '2 **Hold and wait**: a process holds one resource while waiting for another.',
          '3 **No preemption**: a resource cannot be taken away by force.',
          '4 **Circular wait**: P1 waits for P2, P2 waits for P3 … Pn waits for P1.',
        ],
        example: 'Two cars on a one-lane bridge from opposite ends: each holds half the bridge and waits for the other to back off.',
      },
      {
        heading: 'Prevention and avoidance',
        text: [
          '**Prevention** breaks one condition for good: ask for all resources at the start (no hold-and-wait), allow preemption, or number the resources and always request them in increasing order (no circular wait: the most practical).',
          '**Avoidance** grants a request only if the system stays in a **safe state** (some order exists in which everyone can finish). The **Banker\'s algorithm** checks this using Available, Max, Allocation and Need = Max − Allocation.',
        ],
        code: 'Need = Max - Allocation\nrepeat: find a process with Need <= Available\n        pretend it finishes: Available += its Allocation\nif every process can finish → safe state',
      },
      {
        heading: 'Detection, recovery, or ignoring it',
        text: 'Detection looks for a cycle in the **resource allocation graph** (or wait-for graph). Recovery kills a process or preempts its resources. Most desktop OSs (Windows, Linux) simply ignore deadlocks (the **ostrich algorithm**) because they are rare and prevention is costly.',
      },
      {
        heading: 'Starvation and livelock',
        text: '**Starvation**: a process waits forever because others keep getting chosen (fixed by **aging**, raising its priority over time). **Livelock**: processes keep changing state in response to each other but make no progress, like two people stepping aside in the same direction again and again.',
      },
    ],
    remember: ['Mutual exclusion, hold and wait, no preemption, circular wait.', 'Banker\'s algorithm = avoidance via safe states.', 'Ordering resources breaks circular wait.'],
    mistakes: ['Thinking an unsafe state is a deadlock: it only means a deadlock is possible.'],
  },

  'memory-management': {
    icon: '🧠',
    title: 'Memory management',
    summary: 'The OS decides which part of RAM each process gets, keeps processes out of each other\'s memory, and translates the addresses programs use into real ones.',
    sections: [
      {
        heading: 'Logical vs physical addresses',
        text: 'A program uses **logical** (virtual) addresses starting from 0. The **MMU** (memory management unit) hardware turns each into a **physical** address in RAM. This is what lets each process believe it owns the whole memory and stops it touching another\'s.',
      },
      {
        heading: 'Contiguous allocation and fragmentation',
        text: [
          'Giving each process one continuous block uses placement strategies: **first fit**, **best fit** (smallest hole that fits) and **worst fit** (largest hole).',
          '**External fragmentation**: enough free memory in total, but split into small holes. **Internal fragmentation**: space wasted inside a block bigger than needed. **Compaction** slides blocks together to fix external fragmentation, slowly.',
        ],
        example: 'A cinema with 10 empty seats scattered around cannot seat a family of 4 together: that is external fragmentation.',
      },
      {
        heading: 'Paging',
        text: [
          'Split logical memory into fixed-size **pages** and RAM into same-size **frames** (often 4 KB). A **page table** maps page number → frame number. No external fragmentation; a little internal fragmentation in the last page.',
          'Address = page number + offset. With 4 KB pages, the low 12 bits are the offset.',
          'Looking up the page table costs an extra memory access, so a small fast cache, the **TLB**, stores recent translations.',
        ],
        code: 'page   = address // PAGE_SIZE\noffset = address %  PAGE_SIZE\nphysical = page_table[page] * PAGE_SIZE + offset',
      },
      {
        heading: 'Segmentation',
        text: 'Split memory by meaning instead of fixed size: a code segment, data segment, stack segment, each with a base and a limit. Closer to how programmers think, but it brings back external fragmentation. Some systems combine segmentation with paging.',
      },
    ],
    remember: ['MMU turns logical into physical addresses.', 'Paging: no external fragmentation; TLB speeds up lookups.', 'External = scattered holes; internal = waste inside a block.'],
    mistakes: ['Saying paging has no fragmentation at all: it still has internal fragmentation in the last page.'],
  },

  'virtual-memory': {
    icon: '🪄',
    title: 'Virtual memory and page replacement',
    summary: 'Virtual memory lets a process use more memory than RAM by keeping only the pages it needs in RAM and the rest on disk.',
    sections: [
      {
        heading: 'Demand paging and page faults',
        text: 'Pages are loaded only when first used. If the program touches a page that is not in RAM, a **page fault** happens: the OS finds a free frame (or frees one), reads the page from disk, updates the page table and restarts the instruction. Disk is thousands of times slower than RAM, so faults must be rare.',
        example: 'A big game installs 80 GB but your RAM is 8 GB: only the current level\'s data is in RAM; the rest waits on disk until you reach it.',
      },
      {
        heading: 'Page replacement algorithms',
        text: [
          '**FIFO**: remove the page loaded earliest. Simple, but suffers **Belady\'s anomaly**: more frames can cause more faults.',
          '**Optimal (OPT)**: remove the page used farthest in the future. Fewest faults, but needs to know the future: used only as a benchmark.',
          '**LRU**: remove the page least recently used. Close to optimal and never shows Belady\'s anomaly; costly to track exactly, so real systems use approximations like the **clock** (second chance) algorithm.',
        ],
        code: 'Pages: 7 0 1 2 0 3 0 4, 3 frames, LRU\n7 → [7]        F\n0 → [7 0]      F\n1 → [7 0 1]    F\n2 → [2 0 1]    F (7 least recent)\n0 → hit\n3 → [2 0 3]    F (1 least recent)\n0 → hit\n4 → [4 0 3]    F (2 least recent)   → 6 faults',
      },
      {
        heading: 'Thrashing',
        text: 'When processes do not have enough frames for the pages they keep using (their **working set**), they fault constantly and the CPU spends its time waiting on disk: **thrashing**. Fix: run fewer processes at once, give them more frames, or add RAM.',
        example: 'A student with a tiny desk who must keep fetching books from the library for every line they write: all walking, no writing.',
      },
    ],
    remember: ['Page fault = page not in RAM, load it from disk.', 'FIFO has Belady\'s anomaly, LRU does not.', 'Thrashing = too few frames for the working set.'],
    mistakes: ['Thinking a page fault is an error: it is a normal event; only an access to an invalid address is an error.'],
  },

  'file-systems': {
    icon: '🗄',
    title: 'File systems and disk scheduling',
    summary: 'A file system organises data on disk into files and folders and tracks which blocks belong to which file. Disk scheduling orders read and write requests.',
    sections: [
      {
        heading: 'Files, directories and inodes',
        text: [
          'A file has a name, type, size, owner, permissions and timestamps. Directories form a tree (single-level, two-level, tree, acyclic graph with links).',
          'On Unix every file has an **inode** with its metadata and pointers to its data blocks; the directory only maps names to inode numbers. A **hard link** is a second name for the same inode; a **soft (symbolic) link** is a small file holding a path.',
        ],
        example: 'A library card catalogue: the card (inode) says where the book\'s pages are; the shelf sign (directory) only maps titles to cards.',
      },
      {
        heading: 'Allocation methods',
        text: [
          '**Contiguous**: a file occupies consecutive blocks. Fast reads, but external fragmentation and files are hard to grow.',
          '**Linked**: each block points to the next. No fragmentation, but random access is slow (FAT keeps the links in a table to speed this up).',
          '**Indexed**: an index block lists all the file\'s blocks. Fast random access; inodes use direct, single, double and triple indirect pointers.',
        ],
      },
      {
        heading: 'Disk scheduling',
        text: [
          'On a spinning disk, moving the head (**seek time**) is the slow part, so the OS orders requests:',
          '**FCFS**: in arrival order; fair but lots of head movement. **SSTF**: nearest request first; fast but far requests can starve. **SCAN** (elevator): sweep one way serving requests, then back. **C-SCAN**: sweep one way, jump back to the start, for more even waiting. **LOOK / C-LOOK**: like SCAN / C-SCAN but turn at the last request instead of the disk edge.',
        ],
        example: 'A lift (SCAN) serves every floor on the way up, then on the way down, instead of racing to whoever pressed the button first.',
      },
    ],
    remember: ['Inode = metadata + block pointers; directory = name → inode.', 'Contiguous, linked, indexed allocation.', 'SCAN = elevator; SSTF can starve.'],
    mistakes: ['Thinking deleting a hard link deletes the file while another link remains: data is freed only when the last link goes.'],
  },

  'classes-objects': {
    icon: '🏗',
    title: 'Classes, objects and constructors',
    summary: 'A class is a blueprint; an object is one thing built from it, with its own data. Constructors set up a new object.',
    sections: [
      {
        heading: 'Class and object',
        text: 'A class defines **attributes** (data) and **methods** (behaviour). Each object (instance) has its own copy of the instance attributes. Creating an object allocates memory for it (on the heap in Java) and runs the constructor.',
        example: 'The class is the house plan; each house built from it is an object with its own wall colour and its own family inside.',
        code: 'class Student:\n    school = "FireTech High"      # class attribute (shared)\n    def __init__(self, name, roll):\n        self.name = name          # instance attributes\n        self.roll = roll\n\na = Student("Asha", 1)\nb = Student("Ravi", 2)',
      },
      {
        heading: 'Constructors and destructors',
        text: [
          'A **constructor** runs automatically when an object is created. Kinds: **default** (no arguments), **parameterised**, and in C++ the **copy constructor** (builds an object from another). Constructors can be overloaded in Java and C++.',
          'A **destructor** runs when the object is destroyed (C++ `~Student()`) to free resources. Java has no destructors; its garbage collector frees memory.',
          '**Shallow copy** copies references (both objects share inner data); **deep copy** copies the inner data too.',
        ],
      },
      {
        heading: 'this, static and final',
        text: [
          '`this` (Java/C++) or `self` (Python) means the current object.',
          '**Static** members belong to the class, not to any object: one shared copy (a counter of all students). Static methods cannot use `this`.',
          '`final` in Java: a final variable cannot be reassigned, a final method cannot be overridden, a final class cannot be extended.',
        ],
        code: 'class Student {\n    static int count = 0;   // shared by all\n    String name;\n    Student(String name) { this.name = name; count++; }\n}',
      },
    ],
    remember: ['Class = blueprint, object = instance.', 'Constructor sets up, destructor cleans up.', 'Static belongs to the class, not the object.'],
    mistakes: ['Giving a constructor a return type: then it is just an ordinary method, not a constructor.'],
  },

  'encapsulation-abstraction': {
    icon: '💊',
    title: 'Encapsulation and abstraction',
    summary: 'Encapsulation keeps an object\'s data private and lets others change it only through its methods. Abstraction shows what an object does and hides how.',
    sections: [
      {
        heading: 'Encapsulation and access modifiers',
        text: [
          'Bundle data with the methods that use it, and hide the data. Others call methods (getters, setters with checks) instead of touching fields.',
          'Java access: **private** (this class only), **default** (same package), **protected** (package + subclasses), **public** (everyone). Python uses a convention: `_name` means internal, `__name` is name-mangled.',
        ],
        example: 'An ATM: you cannot open the cash box and change your balance; you can only use the buttons, and the machine checks every request.',
        code: 'class Account {\n    private double balance;\n    public void withdraw(double amt) {\n        if (amt <= 0 || amt > balance) throw new IllegalArgumentException();\n        balance -= amt;\n    }\n    public double getBalance() { return balance; }\n}',
      },
      {
        heading: 'Abstraction',
        text: 'Expose only what the user needs. In Java it is built with **abstract classes** and **interfaces**. Encapsulation is *how* you hide (private fields); abstraction is *what* you show (a simple contract).',
        example: 'You drive a car with a steering wheel and pedals; the engine\'s fuel-injection timing is hidden from you.',
      },
      {
        heading: 'Abstract class vs interface',
        text: [
          '**Abstract class**: cannot be instantiated; can have fields, constructors and both abstract and normal methods. A class extends only **one**.',
          '**Interface**: a contract of methods (Java 8+ also allows default and static methods); fields are constants. A class can implement **many**.',
          'Use an abstract class for "is-a with shared code", an interface for "can-do" abilities (Comparable, Runnable).',
        ],
        code: 'abstract class Shape { abstract double area(); }\ninterface Drawable  { void draw(); }\nclass Circle extends Shape implements Drawable { ... }',
      },
    ],
    remember: ['Encapsulation = hide data behind methods.', 'Abstraction = show what, hide how.', 'Extend one abstract class, implement many interfaces.'],
    mistakes: ['Writing a public getter and setter for every field without checks: that is encapsulation in name only.'],
  },

  inheritance: {
    icon: '🧬',
    title: 'Inheritance',
    summary: 'Inheritance lets a new class (child) reuse and extend an existing class (parent). It models an "is-a" relationship.',
    sections: [
      {
        heading: 'The idea',
        text: 'A child class gets the parent\'s fields and methods, adds its own, and can **override** methods. `super` calls the parent\'s constructor or method. Constructors run parent first, then child.',
        example: 'A Dog is an Animal: every animal eats and sleeps; a dog adds bark() and may override makeSound().',
        code: 'class Animal:\n    def speak(self): return "..."\nclass Dog(Animal):\n    def speak(self): return "Woof"   # override\n\nprint(Dog().speak())  # Woof',
      },
      {
        heading: 'Types of inheritance',
        text: '**Single** (A → B), **multilevel** (A → B → C), **hierarchical** (A → B and A → C), **multiple** (C from both A and B) and **hybrid** (a mix). Java allows multiple inheritance only through interfaces; C++ and Python allow it for classes.',
      },
      {
        heading: 'The diamond problem',
        text: 'If B and C both inherit from A and override the same method, and D inherits from both B and C, which version does D get? C++ fixes it with **virtual inheritance**; Python uses the **MRO** (method resolution order, C3 linearisation): `D.__mro__`. Java avoids it by allowing only one parent class.',
      },
      {
        heading: 'Composition over inheritance',
        text: '"Has-a" is often better than "is-a": build objects from parts instead of deep class trees. Deep inheritance couples child to parent details, so a parent change can break every child.',
        example: 'A Car has an Engine (composition). Making Car inherit from Engine would be wrong: a car is not an engine.',
      },
    ],
    remember: ['Inheritance = is-a; composition = has-a.', 'Parent constructor runs first; super calls the parent.', 'Java: one parent class, many interfaces.'],
    mistakes: ['Using inheritance just to reuse a few methods when the "is-a" sentence makes no sense.'],
  },

  polymorphism: {
    icon: '🎭',
    title: 'Polymorphism',
    summary: 'Polymorphism means "many forms": the same call does different things depending on the arguments or on the object\'s actual type.',
    sections: [
      {
        heading: 'Compile-time: overloading',
        text: '**Method overloading**: same name, different parameter lists (number or types), in the same class. The compiler picks which one at compile time (**static binding**). Changing only the return type is not overloading. **Operator overloading** (C++, Python `__add__`) is also compile-time polymorphism.',
        code: 'int add(int a, int b)          { return a + b; }\ndouble add(double a, double b) { return a + b; }\nint add(int a, int b, int c)   { return a + b + c; }',
      },
      {
        heading: 'Run-time: overriding',
        text: '**Method overriding**: a child class gives its own version of a parent method with the same signature. Which version runs is decided at run time by the real object type (**dynamic binding / dynamic dispatch**). In C++ the method must be **virtual**; the object carries a pointer to a **vtable** of its methods.',
        example: 'A payment screen calls pay() on whatever was chosen: UPI, card or wallet each runs its own pay(). The screen code never changes when a new method is added.',
        code: 'Shape s = new Circle(2);\ns.area();   // Circle.area() runs, decided at run time',
      },
      {
        heading: 'Overloading vs overriding',
        text: [
          'Overloading: same class, different parameters, compile time.',
          'Overriding: parent and child, same signature, run time, needs inheritance.',
          'Static, private and final methods cannot be overridden in Java (static ones are hidden instead).',
        ],
      },
    ],
    remember: ['Overloading = compile time, overriding = run time.', 'C++ needs virtual for run-time polymorphism.', 'Return type alone cannot overload.'],
    mistakes: ['Calling it overriding when the child changes the parameter list: that is overloading (a new method).'],
  },
};
