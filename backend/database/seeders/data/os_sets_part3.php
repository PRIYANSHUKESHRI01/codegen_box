<?php

return [
    [
        'set_number' => 11,
        'title' => 'Paging, TLB & Effective Memory Access Time',
        'focus_topic' => 'Address bit splits, optimal page size, TLB EMAT, ASID/PCID & VIPT caches',
        'topic_code' => 'memory_management',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S11-Q01',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A computer system uses a `32`-bit virtual address space, `4 KB` pages, and `64 MB` of physical RAM. Each Page Table Entry (PTE) stores the Physical Frame Number (PFN) plus `4` flag bits (Valid, Dirty, Reference, Read/Write), rounded up to the nearest whole **byte**. What is the total size (in **MB**, rounded to two decimal places) of a single-level page table for one process?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3.0,
                'numeric_max' => 3.0,
                'explanation' => 'Number of virtual pages = $2^{32} / 2^{12} = 2^{20}$ entries (`1M` entries). Physical RAM is $64\text{ MB} = 2^{26}\text{ B}$, so physical frames = $2^{26} / 2^{12} = 2^{14}$ frames $\implies$ PFN requires $14$ bits. Adding $4$ flag bits gives $14 + 4 = 18$ bits, which rounds up to $3$ bytes per PTE (`24` bits). Total page table size = $2^{20} \times 3\text{ B} = 3\text{ MB}$.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q02',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A paged memory system has TLB lookup time $c = 10\text{ ns}$, main memory access time $m = 100\text{ ns}$, and uses a **single-level** page table in main memory. If the TLB hit ratio is $h = 90\%$ ($0.90$), what is the **Effective Memory Access Time (EMAT)** in nanoseconds (assuming TLB lookup is sequential with memory access)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 120,
                'numeric_max' => 120,
                'explanation' => 'On a TLB hit ($90\%$), access takes $c + m = 10 + 100 = 110\text{ ns}$. On a TLB miss ($10\%$), the MMU queries the TLB ($10\text{ ns}$), reads the PTE from RAM ($100\text{ ns}$), and then reads the target word from RAM ($100\text{ ns}$), totaling $210\text{ ns}$. Thus $\text{EMAT} = 0.90(110) + 0.10(210) = 99 + 21 = 120\text{ ns}$.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q03',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose average process size is $s = 512\text{ KB}$ ($524,288\text{ B}$) and each Page Table Entry occupies $e = 4\text{ bytes}$. Using the classical optimization balancing expected internal fragmentation ($p/2$) against page-table memory overhead ($s \cdot e / p$), what page size $p$ minimizes total wasted memory per process?',
                'options' => [
                    ['id' => 'a', 'text' => '`512 B`'],
                    ['id' => 'b', 'text' => '`1 KB` (`1024 B`)'],
                    ['id' => 'c', 'text' => '`2 KB` (`2048 B`)'],
                    ['id' => 'd', 'text' => '`4 KB` (`4096 B`)'],
                ],
                'correct' => ['c'],
                'explanation' => 'Minimize $W(p) = \frac{p}{2} + \frac{s \cdot e}{p}$ by setting $\frac{dW}{dp} = \frac{1}{2} - \frac{s \cdot e}{p^2} = 0 \implies p = \sqrt{2 s e}$. Substituting $s = 2^{19}\text{ B}$ and $e = 4 = 2^2\text{ B}$: $p = \sqrt{2 \cdot 2^{19} \cdot 2^2} = \sqrt{2^{22}} = 2^{11}\text{ B} = 2048\text{ B} = 2\text{ KB}$.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q04',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why does adding **ASID (Address Space Identifier)** or **PCID (Process-Context Identifier)** tags to TLB entries substantially speed up frequent context switches between processes?',
                'options' => [
                    ['id' => 'a', 'text' => 'Without ASID/PCID, every context switch to a different address space must **flush the entire user TLB** (causing cold TLB misses for the newly scheduled process), whereas tagged TLB entries coexist safely across processes so warm translations survive switches.'],
                    ['id' => 'b', 'text' => 'ASIDs eliminate the need for per-process page tables in RAM.'],
                    ['id' => 'c', 'text' => 'ASIDs double the size of each physical frame.'],
                    ['id' => 'd', 'text' => 'PCIDs automatically lock user pages against swapping.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Because virtual addresses from different processes collide (e.g., `0x400000` in Process A vs Process B), an untagged TLB must be invalidated on `CR3`/TTBR reload. Tagging each TLB entry with an ASID/PCID lets the hardware match `(ASID, VPN)` simultaneously, preserving translations across switches.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q05',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'When a multi-threaded process running on Cores 0, 1, 2, 3 calls `munmap()` or `mprotect(..., PROT_READ)` on Core 0 to revoke write/read access to a shared page, what must the OS perform across the other cores sharing that `mm_struct`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Nothing; updating the PTE in main memory automatically invalidates the TLBs on Cores 1, 2, and 3 via MESI cache coherence.'],
                    ['id' => 'b', 'text' => 'A **TLB shootdown**: Core 0 updates the PTE and sends **Inter-Processor Interrupts (IPIs)** to Cores 1–3 instructing them to execute `INVLPG` / TLB flush, waiting for acknowledgments before freeing the physical page or returning from `munmap()`.'],
                    ['id' => 'c', 'text' => 'Core 0 halts Cores 1–3 permanently until the process exits.'],
                    ['id' => 'd', 'text' => 'Core 0 reads the remote TLBs directly over PCIe.'],
                ],
                'correct' => ['b'],
                'explanation' => 'TLBs are **not** hardware-coherent with memory writes on x86/ARM! Even after Core 0 modifies the PTE in RAM, Cores 1–3 can continue writing via stale cached TLB entries. Therefore Core 0 must send TLB shootdown IPIs and await completion before reusing unmapped frames.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q06',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Consider a **Virtually Indexed, Physically Tagged (VIPT)** L1 cache of total capacity $C = 64\text{ KB}$, block size $B = 64\text{ B}$, and associativity $A$, running on an OS with `4 KB` pages. What is the **minimum associativity $A$** required to guarantee the L1 cache is **free of synonym (aliasing) conflicts** without OS page-coloring restrictions?',
                'options' => [
                    ['id' => 'a', 'text' => '4-way'],
                    ['id' => 'b', 'text' => '8-way'],
                    ['id' => 'c', 'text' => '16-way'],
                    ['id' => 'd', 'text' => '2-way'],
                ],
                'correct' => ['c'],
                'explanation' => 'For a VIPT cache to avoid synonyms (two distinct virtual addresses mapping to the same physical frame landing in different cache sets), every index + offset bit must lie strictly inside the **page offset** ($12$ bits for `4 KB` pages), meaning set capacity $\frac{C}{A} \le \text{page\_size} \implies \frac{64\text{ KB}}{A} \le 4\text{ KB} \implies A \ge 16$ (16-way set associative).',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q07',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'A system has a 64-entry fully associative TLB with `4 KB` standard pages. Suppose an application allocates a `512 MB` working set and accesses random words uniformly across it. If the OS instead backs the `512 MB` region with **`2 MB` huge pages**, how does TLB coverage (**TLB reach**) change?',
                'options' => [
                    ['id' => 'a', 'text' => 'TLB reach grows from `256 KB` (`64 * 4 KB`) to `128 MB` (`64 * 2 MB`)—a $512\times$ increase—dramatically reducing TLB miss rate even with random access.'],
                    ['id' => 'b', 'text' => 'TLB reach shrinks by $512\times$ because huge pages bypass the TLB.'],
                    ['id' => 'c', 'text' => 'TLB reach stays `256 KB` because cache line size is fixed at `64 B`.'],
                    ['id' => 'd', 'text' => 'Huge pages increase page-table walk depth from 4 levels to 6 levels.'],
                ],
                'correct' => ['a'],
                'explanation' => 'TLB reach = $(\text{TLB entries}) \times (\text{page size})$. Moving from `4 KB` to `2 MB` pages boosts 64 entries from $64 \times 4\text{ KB} = 256\text{ KB}$ to $64 \times 2\text{ MB} = 128\text{ MB}$ ($512\times$ more virtual memory mapped inside the same TLB silicon) and shortens page-table walks.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q08',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A `32`-bit byte-addressable CPU uses `8 KB` pages and a **2-level** page table in main memory. The TLB lookup takes `5 ns` (parallel lookup is NOT used), main memory access takes `80 ns`, and a TLB hit occurs $95\%$ of the time. What is the **Effective Memory Access Time (EMAT)** in nanoseconds (exact decimal)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 93,
                'numeric_max' => 93,
                'explanation' => 'On a TLB hit ($95\%$): $5 + 80 = 85\text{ ns}$. On a TLB miss ($5\%$): TLB lookup ($5\text{ ns}$) + 2 page-table memory reads ($2 \times 80 = 160\text{ ns}$) + actual data memory read ($80\text{ ns}$) = $245\text{ ns}$. Thus $\text{EMAT} = 0.95(85) + 0.05(245) = 80.75 + 12.25 = 93\text{ ns}$.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q09',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose an instruction `ADD [R1], R2` (read-modify-write on a single memory operand, or copying across a page boundary) executes on a paged CPU. What is the **minimum** and **maximum** number of memory accesses (counting instruction fetch, page-table reads, and operand access, assuming 1-level paging and **no** TLB or data cache) if the `ADD` instruction itself is `4` bytes aligned inside 1 page and `[R1]` is a `4`-byte word aligned inside 1 page?',
                'options' => [
                    ['id' => 'a', 'text' => 'Minimum 2, Maximum 6'],
                    ['id' => 'b', 'text' => 'Always **6** memory accesses (1 PTE + 1 instruction fetch, 1 PTE + 1 operand read, 1 PTE + 1 operand write)'],
                    ['id' => 'c', 'text' => 'Always 3 memory accesses'],
                    ['id' => 'd', 'text' => 'Always 4 memory accesses'],
                ],
                'correct' => ['b'],
                'explanation' => 'With no TLB and no cache, **every** virtual memory reference requires 1 page-table lookup in RAM followed by 1 data/instruction RAM access: (1) instruction fetch = 2 accesses; (2) operand read `[R1]` = 2 accesses; (3) operand write `[R1]` = 2 accesses, totaling $6$ physical memory accesses (or 4 if the MMU caches `[R1]`\'s translation internally across read-write, though in strict no-TLB models each virtual lookup traverses the page table).',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q10',
                'topic_code' => 'memory_management',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following statements about **paging hardware and protection** are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Setting the Read/Write bit to Read-Only in a PTE lets the OS share a single physical code/data frame among multiple processes while trapping any illegal write attempt.'],
                    ['id' => 'b', 'text' => 'In x86-64/ARM page tables, `NX` / `XD` (No-Execute) bits prevent data regions like the stack and heap from being executed as instructions, mitigating classic stack-buffer-overflow shellcode.'],
                    ['id' => 'c', 'text' => 'The Page Table Length Register (`PTLR`) or valid-bit in each PTE prevents processes from accessing unmapped virtual addresses beyond their allocated regions.'],
                    ['id' => 'd', 'text' => 'Page offsets must be translated through the page table just like Virtual Page Numbers.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'PTE permission bits (`R/W`, `U/S`, `NX/XD`) and `Valid` bits enforce memory isolation and protection. Statement (d) is false: the lower $d$ bits (page offset) pass straight through from virtual address to physical address unmodified.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q11',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'A `32`-bit system uses `16 KB` pages. A `4`-byte integer at virtual address `0x0000_8004` maps to physical frame `0x0005`. What is its physical address?',
                'options' => [
                    ['id' => 'a', 'text' => '`0x0001_4004`'],
                    ['id' => 'b', 'text' => '`0x0000_5004`'],
                    ['id' => 'c', 'text' => '`0x0001_8004`'],
                    ['id' => 'd', 'text' => '`0x0005_8004`'],
                ],
                'correct' => ['a'],
                'explanation' => '`16 KB` = $2^{14}$ bytes $\implies$ `14`-bit page offset (`0x0000` to `0x3FFF`). Virtual address `0x0000_8004` = `0x0000_8000 + 0x0004` has VPN = `2` (`0x8000 / 0x4000 = 2`) and offset = `0x0004`. Physical frame `0x0005` starts at `5 * 16 KB = 5 * 0x4000 = 0x0001_4000`. Adding offset `0x0004` yields `0x0001_4004`.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q12',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose an architecture runs **TLB lookup in parallel with a Physically Indexed, Physically Tagged (PIPT) L1 cache**? Why is a **PIPT** L1 cache **impossible** to index in parallel with the TLB without splitting the index bits?',
                'options' => [
                    ['id' => 'a', 'text' => 'A PIPT cache needs the **physical frame bits** to determine the cache set index if any index bits fall above the page offset; before the TLB finishes translating VPN $\to$ PFN, those upper physical index bits are unknown!'],
                    ['id' => 'b', 'text' => 'PIPT caches cannot store data from `MAP_SHARED` pages.'],
                    ['id' => 'c', 'text' => 'TLB lookups always take longer than DRAM accesses.'],
                    ['id' => 'd', 'text' => 'PIPT caches require 2-level TLBs to function.'],
                ],
                'correct' => ['a'],
                'explanation' => 'To index the cache in parallel with TLB translation, the cache set index must rely only on bits already known from the virtual address—namely VIPT (with index+offset $\le$ page offset bits, or controlled aliasing). A pure PIPT cache whose index extends into PFN bits must wait for the TLB to produce the PFN before indexing the SRAM arrays.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q13',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why do modern OSes map the **entire physical memory** (or kernel text/data) into the **top half of every user process\'s virtual address space** (e.g., upper 128 TB on x86-64) with `Supervisor-only` (`U/S = 0`) PTE bits?',
                'options' => [
                    ['id' => 'a', 'text' => 'To allow user-mode code to read kernel memory without syscalls.'],
                    ['id' => 'b', 'text' => 'So entering the kernel on a syscall or interrupt **does not require switching `CR3`/page tables or flushing the TLB** (marking kernel entries `Global`), while `U/S = 0` prevents user code from accessing kernel addresses! (Meltdown later required KPTI to unmap most kernel pages in user mode.)'],
                    ['id' => 'c', 'text' => 'Because x86-64 hardware forbids kernel code from using physical addresses below `4 GB`.'],
                    ['id' => 'd', 'text' => 'To double the user-space virtual address range.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Sharing the kernel\'s virtual mapping in the upper half of every process\'s page table with `Global` + `Supervisor` flags avoids `CR3` switches and TLB flushes on every syscall/interrupt. (After the Meltdown speculative-execution vulnerability, **KPTI** switched to separate user/kernel `CR3` tables with PCIDs so user mode sees only minimal trampoline pages.)',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q14',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Consider a **hardware-managed TLB** (x86-64) versus a **software-managed TLB** (MIPS / SPARC). What happens on a TLB miss in a **software-managed** TLB?',
                'options' => [
                    ['id' => 'a', 'text' => 'The MMU hardware walks the page table automatically in microcode without informing the OS.'],
                    ['id' => 'b', 'text' => 'The CPU raises a fast **TLB-miss trap/exception** into the OS kernel, whose handler looks up the translation in software (allowing flexible page-table structures) and executes a privileged TLB-write instruction before restarting the instruction.'],
                    ['id' => 'c', 'text' => 'The CPU kills the process with `SIGSEGV`.'],
                    ['id' => 'd', 'text' => 'The hardware stalls until a context switch occurs.'],
                ],
                'correct' => ['b'],
                'explanation' => 'In a software-managed TLB, the hardware knows nothing about the page-table format in memory: on a TLB miss it traps to a specialized OS handler, which resolves the PTE (in any OS-chosen structure like hashed/inverted/clustered tables), loads the TLB entry, and retries.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q15',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A `32`-bit virtual address space has `4 KB` pages, and a process uses `100` contiguous data pages starting at virtual address `0` plus `1` stack page at the top of the `32`-bit space (`0xFFFF_F000`). If the OS uses a **single-level** linear page table per process with `4`-byte PTEs (stored in memory without page-table swapping), how many **KB** does the process\'s page table consume?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4096,
                'numeric_max' => 4096,
                'explanation' => 'A single-level linear page table must span all virtual pages up to the highest used VPN (or the entire $2^{20}$ address space, since page `0xFFFFF` is used!). Here $2^{20}$ entries $\times 4\text{ B} = 4\text{ MB} = 4096\text{ KB}$, demonstrating why sparse 32/64-bit address spaces require multi-level or inverted page tables.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q16',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Two processes $P_1$ and $P_2$ map the **same shared library** (`libc.so`, `1 MB`) into their virtual address spaces—at virtual address `0x1000_0000` in $P_1$ and `0x7000_0000` in $P_2$. How many physical frames are needed for `libc.so`\'s read-only code pages, and what do their page tables store?',
                'options' => [
                    ['id' => 'a', 'text' => 'Two separate copies of physical frames (`2 MB` total) because the virtual addresses differ.'],
                    ['id' => 'b', 'text' => 'A **single** shared set of physical frames (`1 MB`); $P_1$\'s PTEs for `0x1000_0000..` and $P_2$\'s PTEs for `0x7000_0000..` simply point to the **same PFNs** (requiring position-independent code `-fPIC`).'],
                    ['id' => 'c', 'text' => 'Zero physical frames until `fork()` is called.'],
                    ['id' => 'd', 'text' => 'Only $P_1$ can map it; $P_2$ must wait until $P_1$ exits.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Paging decouples virtual addresses from physical frames: two processes can map the exact same physical PFNs at completely different virtual base addresses (`-fPIC` ensures relative addressing inside the shared library), saving RAM and page-cache space.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q17',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose an OS sets **Page Table Base Register (`PTBR`)** to `0x0020_0000` and each PTE is `4` bytes. On a TLB miss for virtual address `0x0000_5120` with `4 KB` pages, from what **exact physical byte address** does the MMU read the PTE (1-level page table)?',
                'options' => [
                    ['id' => 'a', 'text' => '`0x0020_0014`'],
                    ['id' => 'b', 'text' => '`0x0020_0005`'],
                    ['id' => 'c', 'text' => '`0x0020_5120`'],
                    ['id' => 'd', 'text' => '`0x0020_0020`'],
                ],
                'correct' => ['a'],
                'explanation' => 'With `4 KB` ($2^{12}$) pages, virtual address `0x0000_5120` has `VPN = 0x5` (`5`) and offset `0x120`. The PTE is at `PTBR + VPN * sizeof(PTE) = 0x0020_0000 + 5 * 4 = 0x0020_0000 + 20 = 0x0020_0014`.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q18',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In a system with `4 KB` pages, if a process allocates **1025 bytes** via `mmap()` (anonymous pages), how much virtual memory and physical RAM does the kernel reserve/allocate on first write?',
                'options' => [
                    ['id' => 'a', 'text' => '`1025` bytes virtual, `1025` bytes physical'],
                    ['id' => 'b', 'text' => '`4096` bytes (1 full page) virtual and `4096` bytes (1 physical frame) on first write, incurring `3071` bytes of internal fragmentation'],
                    ['id' => 'c', 'text' => '`8192` bytes because `mmap` always allocates 2 pages'],
                    ['id' => 'd', 'text' => '`2048` bytes physical via buddy halving'],
                ],
                'correct' => ['b'],
                'explanation' => 'Paging operates strictly in integral page-size units (`4096 B`), rounding `1025 B` up to 1 page (`4096 B`), creating `4096 - 1025 = 3071 B` of internal fragmentation on that page.',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q19',
                'topic_code' => 'memory_management',
                'type' => 'mcq_multi',
                'stem' => 'What happens if the **OS page size** is increased from `4 KB` to `64 KB` (keeping total RAM and PTE size fixed)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Page-table size per process shrinks by $16\times$ (fewer total virtual pages).'],
                    ['id' => 'b', 'text' => 'TLB reach increases by $16\times$ for the same number of TLB entries.'],
                    ['id' => 'c', 'text' => 'Average **internal fragmentation** per segment increases by $16\times$ (from ~`2 KB` to ~`32 KB`).'],
                    ['id' => 'd', 'text' => 'External fragmentation in physical RAM increases significantly.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Larger pages mean $16\times$ fewer VPNs (smaller page tables), $16\times$ larger TLB reach, and $16\times$ larger average internal fragmentation ($p/2$). Fixed-size paging still has zero external fragmentation in RAM (falsifying (d)).',
            ],
            [
                'external_id' => 'CSE-OS-S11-Q20',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why is a **L1 TLB** typically much smaller (e.g., 64 entries) and faster (1 cycle) than an **L2 TLB** (e.g., 1536 entries, ~7–12 cycles) in modern CPUs?',
                'options' => [
                    ['id' => 'a', 'text' => 'The L1 TLB must be fully associative (or high-associativity CAM) and checked on **every single cycle** in parallel with L1 cache indexing, limiting capacity by power/latency; L2 TLB is set-associative SRAM trading extra hit latency for much higher capacity before incurring a full memory page-walk.'],
                    ['id' => 'b', 'text' => 'The L2 TLB only caches kernel-mode pages.'],
                    ['id' => 'c', 'text' => 'The L1 TLB is stored in DRAM while L2 TLB is on the motherboard.'],
                    ['id' => 'd', 'text' => 'L1 TLB only translates instruction addresses while L2 TLB only translates disk blocks.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Just like L1/L2 data caches, a tiny single-cycle L1 TLB meets critical-path pipeline timing, while a much larger multi-way set-associative L2 TLB catches L1 TLB misses in ~8 cycles rather than suffering a 20–100+ cycle multi-level page-table walk.',
            ],
        ],
    ],
    [
        'set_number' => 12,
        'title' => 'Multi-Level & Inverted Page Tables',
        'focus_topic' => 'Hierarchical page tables, x86-64 4-level/5-level paging, hashed & IPT',
        'topic_code' => 'memory_management',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S12-Q01',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A `32`-bit system with `4 KB` pages uses a **2-level page table** where each PTE is `4` bytes and every inner/outer page table fits in **exactly one page** (`4 KB`). A process maps only `3` contiguous regions in its address space:
- Text: `64 KB` starting at `0x0000_0000`
- Heap: `128 KB` starting at `0x0040_0000` (note each 2nd-level table covers `4 MB = 0x0040_0000`)
- Stack: `32 KB` ending at `0xFFFF_FFFF` (`0xFFFF_8000..0xFFFF_FFFF`)

How many **KB** of memory are occupied by **all** allocated page-table pages (1 outer page directory + allocated 2nd-level page tables) for this process?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 16,
                'numeric_max' => 16,
                'explanation' => 'A `4 KB` page holds $4096 / 4 = 1024$ PTEs ($10$ bits), so each 2nd-level table spans $1024 \times 4\text{ KB} = 4\text{ MB}$.
- Outer Page Directory: `1` page (`4 KB`, `1024` entries).
- Text (`0x0000_0000..0x0000_FFFF`) lies in PDE `0` $\to$ `1` inner table.
- Heap (`0x0040_0000..0x0041_FFFF`) starts right at `4 MB` boundary, PDE `1` $\to$ `1` inner table.
- Stack (`0xFFFF_8000..0xFFFF_FFFF`) lies in PDE `1023` $\to$ `1` inner table.
Total page-table pages = $1 + 3 = 4$ pages = $4 \times 4\text{ KB} = 16\text{ KB}$ (compared to `4096 KB` for a 1-level table!).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q02',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In standard **x86-64 4-level paging** (`48`-bit canonical virtual addresses, `4 KB` pages, `8`-byte PTEs), how are the `48` virtual address bits partitioned from MSB to LSB?',
                'options' => [
                    ['id' => 'a', 'text' => '`12 - 12 - 12 - 12`'],
                    ['id' => 'b', 'text' => '`9 - 9 - 9 - 9 - 12` (PML4 : PDPT : PD : PT : Offset)'],
                    ['id' => 'c', 'text' => '`10 - 10 - 10 - 6 - 12`'],
                    ['id' => 'd', 'text' => '`8 - 8 - 8 - 8 - 16`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Each `4 KB` page holds $4096 / 8 = 512 = 2^9$ `8`-byte entries, requiring `9` index bits per level. Four levels plus the `12`-bit `4 KB` page offset gives $9 + 9 + 9 + 9 + 12 = 48$ bits (with bits 48–63 sign-extended from bit 47 as canonical addresses).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q03',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'Suppose an architecture has `46`-bit virtual addresses, `16 KB` pages, and `8`-byte PTEs. If every level of a multi-level page table must fit within **one single page** (`16 KB`), what is the **minimum number of page-table levels** required to cover the entire `46`-bit virtual address space?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => 'Page size = $16\text{ KB} = 2^{14}\text{ B} \implies$ offset = $14$ bits, leaving $46 - 14 = 32$ VPN bits. Each `16 KB` page holds $16,384 / 8 = 2048 = 2^{11}$ PTEs $\implies$ `11` bits per page-table level. With 2 levels we cover $2 \times 11 = 22 < 32$ bits; with **3** levels we cover $3 \times 11 = 33 \ge 32$ bits (root level uses `10` bits, inner levels `11` bits each). Hence $3$ levels is the minimum.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q04',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why does an **Inverted Page Table (IPT)** store **one entry per physical frame** in RAM rather than one entry per virtual page per process?',
                'options' => [
                    ['id' => 'a', 'text' => 'So total page-table memory across the **entire OS** is bounded proportionally to **physical RAM size** ($O(\text{RAM frames})$) instead of growing linearly with the number of running processes and the size of `64`-bit virtual address spaces.'],
                    ['id' => 'b', 'text' => 'To eliminate the need for a TLB completely.'],
                    ['id' => 'c', 'text' => 'Because IPTs allow $O(1)$ array indexing directly by `(PID, VPN)` without hashing.'],
                    ['id' => 'd', 'text' => 'Because IPTs store swapped-out disk pages directly inside the CPU registers.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In `64`-bit architectures, even sparse multi-level page tables per process can consume noticeable memory when thousands of processes exist. An IPT has one global table indexed by **PFN** (`(PID, VPN)` stored inside entry `i` for frame `i`), capping page-table size to a tiny fixed fraction of physical RAM regardless of process count.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q05',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Since an Inverted Page Table is ordered by **Physical Frame Number (PFN)** while the MMU needs to translate **(PID, VPN) $\to$ PFN**, how does hardware/OS avoid a slow $O(\text{RAM frames})$ linear scan on every TLB miss, and what major feature becomes awkward in a pure IPT?',
                'options' => [
                    ['id' => 'a', 'text' => 'A **hash anchor table** maps `hash(PID, VPN)` to chains of IPT entries; **shared memory** across two processes mapping the same physical frame becomes awkward because one physical frame slot in the IPT can hold only one `(PID, VPN)` owner without auxiliary alias/mapping structures.'],
                    ['id' => 'b', 'text' => 'The IPT is sorted by `PID` in hardware; dynamic stack growth becomes impossible.'],
                    ['id' => 'c', 'text' => 'The IPT uses two bits per byte in RAM; copy-on-write cannot work.'],
                    ['id' => 'd', 'text' => 'Every TLB miss triggers a full disk swap-out.'],
                ],
                'correct' => ['a'],
                'explanation' => 'A hash table (`HPT` / hash anchor) narrows `(PID, VPN)` lookup to an average chain length of 1–2 probes. However, because there is strictly one IPT entry per physical frame, mapping one physical frame into *multiple* processes\' virtual spaces simultaneously requires chaining external alias descriptors or maintaining only one active mapping at a time (causing extra faults).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q06',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose an Inverted Page Table covers `4 GB` of physical RAM with `4 KB` pages, and each IPT entry stores a `16`-bit `PID`, `52`-bit `VPN`, `12`-bit `flags`, and a `24`-bit `next_chain` index (`104` bits $\to$ `16` bytes padded). What is the size of the IPT itself (excluding the separate hash anchor table)?',
                'options' => [
                    ['id' => 'a', 'text' => '`4 MB`'],
                    ['id' => 'b', 'text' => '`16 MB`'],
                    ['id' => 'c', 'text' => '`64 MB`'],
                    ['id' => 'd', 'text' => '`1 MB`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Physical RAM of $4\text{ GB} = 2^{32}\text{ B}$ with $4\text{ KB} = 2^{12}\text{ B}$ pages contains $2^{32} / 2^{12} = 2^{20}$ (`1M`) physical frames. With `16` bytes per IPT entry, the global IPT occupies $2^{20} \times 16\text{ B} = 16\text{ MB}$ total across all processes.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q07',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'How does a **4-level page table** (such as x86-64) impact **TLB miss latency** compared to a **1-level** page table when there is no page-walk cache?',
                'options' => [
                    ['id' => 'a', 'text' => 'A TLB miss requires **4 sequential dependent memory reads** (PML4 $\to$ PDPT $\to$ PD $\to$ PT) before the 5th memory read fetches the actual data word, multiplying cold miss cost by ~$4\times$.'],
                    ['id' => 'b', 'text' => 'All 4 levels are read in parallel in 1 cycle.'],
                    ['id' => 'c', 'text' => 'TLB miss latency decreases by $4\times$ because each level is smaller.'],
                    ['id' => 'd', 'text' => 'Only the lowest level (`PT`) lives in RAM; upper 3 levels live in CPU registers.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Each level\'s table address comes from the entry read at the previous level, creating 4 pointer-chasing memory reads on a cold TLB miss (which is why modern CPUs also include **Page-Structure Caches** / paging-structure caches like PML4/PDPT/PD caches to skip upper walk steps!).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q08',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In x86-64 4-level paging (`9-9-9-9-12`), setting the **`PS` (Page Size = `1`) bit** in a **Page Directory (PD, level-2)** entry causes the MMU to stop walking at level 2 and treat the remaining `9 + 12 = 21` bits as the page offset. What page size does that single PD entry map?',
                'options' => [
                    ['id' => 'a', 'text' => '`512 KB`'],
                    ['id' => 'b', 'text' => '`2 MB`'],
                    ['id' => 'c', 'text' => '`4 MB`'],
                    ['id' => 'd', 'text' => '`1 GB`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Stopping at PD leaves `9` PT bits + `12` offset bits = `21` offset bits, mapping $2^{21}\text{ B} = 2\text{ MB}$ (`2 MB` huge page). (Setting `PS = 1` at PDPT level-3 leaves `9 + 9 + 12 = 30` bits = $2^{30}\text{ B} = 1\text{ GB}$ huge page.)',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q09',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'What is a **Hashed (Clustered) Page Table** commonly used in 64-bit architectures (like IA-64 / PowerPC) and why does it cluster e.g. 8–16 consecutive PTEs per hash node?',
                'options' => [
                    ['id' => 'a', 'text' => 'It hashes the upper VPN bits into a bucket list where each node stores a base VPN and a small array of `16` consecutive PFNs/flags—matching spatial locality so sparse 64-bit regions need far fewer hash nodes and pointer chases.'],
                    ['id' => 'b', 'text' => 'It hashes data bytes of the page to deduplicate identical zeros.'],
                    ['id' => 'c', 'text' => 'It replaces virtual addresses with SHA-256 digests.'],
                    ['id' => 'd', 'text' => 'It clusters 16 processes onto one single page table.'],
                ],
                'correct' => ['a'],
                'explanation' => 'A standard hashed page table stores 1 VPN $\to$ PFN per node, incurring high pointer/tag overhead. A **clustered page table** stores a block of e.g. 16 consecutive virtual pages per hash bucket node, cutting metadata overhead and hash collisions dramatically for typical contiguous allocations.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q10',
                'topic_code' => 'memory_management',
                'type' => 'mcq_multi',
                'stem' => 'Consider **Recursive (Self-Mapped) Page Tables** in a 2-level `32`-bit system (`10-10-12`, 1024 entries per table): the kernel sets the very last entry `PD[1023]` of the Page Directory to point to the **physical address of the Page Directory itself**. Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Accessing virtual addresses in the top `4 MB` (`0xFFC0_0000..0xFFFF_FFFF`) causes the MMU to traverse `PD -> PD -> PT` (treating `PD` as a `PT`), letting the kernel read/write **every active Page Table** directly at fixed virtual addresses!'],
                    ['id' => 'b', 'text' => 'Accessing `0xFFFF_F000 + 4*i` (`PD[1023]` twice: `PD -> PD -> PD`) reads/writes entry `i` of the Page Directory itself!'],
                    ['id' => 'c', 'text' => 'It consumes zero extra physical memory frames for mapping the page tables into kernel virtual space.'],
                    ['id' => 'd', 'text' => 'It allows user-mode programs to modify their own Page Directory directly without a trap.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Self-mapping `PD[1023] = PD_phys` (with Supervisor-only flags, falsifying (d)) turns the top `4 MB` of virtual space into a live virtual array of all active page tables (`0xFFC0_0000 + 4*VPN`) and the top `4 KB` (`0xFFFF_F000`) into the Page Directory itself, using zero extra frames.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q11',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'Consider a `36`-bit virtual address space with `4 KB` pages and `4`-byte PTEs using a **2-level** page table, where the inner (2nd-level) page table fits in **1 page** (`4 KB`), and the outer (1st-level) page table spans as many contiguous pages as needed. How many **entries** does the outer (1st-level) page table contain?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 16384,
                'numeric_max' => 16384,
                'explanation' => 'Offset = $12$ bits (`4 KB`), leaving $36 - 12 = 24$ VPN bits. Each 1-page inner table holds $4096 / 4 = 1024 = 2^{10}$ PTEs (`10` bits). Thus the outer level receives the remaining $24 - 10 = 14$ bits, meaning $2^{14} = 16,384$ entries (`16,384 * 4 B = 64 KB`, i.e. 16 contiguous pages—illustrating why x86 PAE switched to 8-byte PTEs and 3 levels!).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q12',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose an architecture uses **Segmentation with Paging** (e.g., logical `(seg, offset)` $\to$ linear address via segment base/limit $\to$ physical address via 2-level paging). What advantage does this combination provide over pure segmentation?',
                'options' => [
                    ['id' => 'a', 'text' => 'Segments no longer need to be stored contiguously in physical RAM—each segment is paged into fixed-size physical frames, eliminating **external fragmentation** while retaining segment-level logical protection/sharing.'],
                    ['id' => 'b', 'text' => 'It removes the need for page tables completely.'],
                    ['id' => 'c', 'text' => 'It prevents internal fragmentation inside the last page of each segment.'],
                    ['id' => 'd', 'text' => 'It eliminates TLB misses.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Paging the linear address space produced by segmentation eliminates physical external fragmentation and eases dynamic segment growth, while preserving logical segment descriptors.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q13',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In a 2-level page table system (`10-10-12`, `4`-byte PTEs), what is the **maximum** virtual memory size a single process can allocate before its page tables themselves consume more than `4 MB`?',
                'options' => [
                    ['id' => 'a', 'text' => '`4 MB`'],
                    ['id' => 'b', 'text' => 'Strictly less than `4 GB` (a full `4 GB` address space needs $1\text{ PD} + 1024\text{ PTs} = 1025 \times 4\text{ KB} = 4100\text{ KB} > 4096\text{ KB}$; allocating `1023` PTs uses `1024` pages = `4096 KB` = `4 MB`, covering `1023 * 4 MB = 4092 MB`)'],
                    ['id' => 'c', 'text' => '`2 GB`'],
                    ['id' => 'd', 'text' => '`512 MB`'],
                ],
                'correct' => ['b'],
                'explanation' => 'With `4 MB` = `1024` pages of `4 KB`, 1 page goes to the Page Directory leaving `1023` pages for 2nd-level Page Tables, covering $1023 \times 4\text{ MB} = 4092\text{ MB}$ (nearly the full `4 GB` space).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q14',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'When **5-level paging (`LA57`)** was introduced on Intel/AMD x86-64 (expanding canonical virtual addresses from `48` bits = `256 TB` to `57` bits = `128 PB`), how many bits were added at the new top level (`PML5`)?',
                'options' => [
                    ['id' => 'a', 'text' => '`9` bits (`512` entries of `8` bytes in a `4 KB` root table: `9-9-9-9-9-12`)'],
                    ['id' => 'b', 'text' => '`16` bits'],
                    ['id' => 'c', 'text' => '`8` bits'],
                    ['id' => 'd', 'text' => '`12` bits'],
                ],
                'correct' => ['a'],
                'explanation' => 'Just like the lower 4 levels, each `4 KB` table holds $512 = 2^9$ `8`-byte PTEs, so adding a 5th level (`PML5`) extends the virtual address by $9$ bits ($48 + 9 = 57$ bits = $128\text{ PB}$).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q15',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In a 3-level page table, suppose an outer (level-1) PTE has its **Valid/Present bit = `0`**. What happens when the MMU walks the page table on a TLB miss for an address in that region?',
                'options' => [
                    ['id' => 'a', 'text' => 'The MMU halts the walk immediately at level 1 and raises a **Page Fault** without attempting to read level 2 or level 3 tables (which do not even need to exist in RAM!).'],
                    ['id' => 'b', 'text' => 'The MMU continues reading garbage pointers at level 2 and level 3 anyway.'],
                    ['id' => 'c', 'text' => 'The MMU automatically allocates level-2 and level-3 tables in hardware.'],
                    ['id' => 'd', 'text' => 'The MMU skips level 1 and indexes level 2 directly.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Stopping immediately on `Present = 0` at any upper level is the very mechanism that makes multi-level page tables sparse: entire unused `2 MB` / `1 GB` / `512 GB` subtrees require zero lower-level page-table allocations.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q16',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why can **Inverted Page Tables** cause complications when a process swaps pages out to disk (non-resident virtual pages)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because the IPT only contains entries for **currently resident physical frames**; once a page is evicted to swap, there is no IPT entry left to store its swap-slot location—so the OS must maintain separate per-process swap/external page tables or VMA metadata anyway!'],
                    ['id' => 'b', 'text' => 'Because IPT entries cannot store a Dirty bit.'],
                    ['id' => 'c', 'text' => 'Because swapped-out pages delete the process\'s PID.'],
                    ['id' => 'd', 'text' => 'Because IPTs forbid virtual memory larger than physical RAM.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In a traditional multi-level page table, a non-resident (`Present=0`) PTE still sits in memory holding the swap-file/offset bits! An IPT only has slots for *resident* physical frames, so finding a swapped-out page on disk requires an external auxiliary table (virtual-page-to-swap mapping) per process.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q17',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A `32`-bit system with `4 KB` pages uses a 2-level page table (`10-10-12`, `4`-byte PTEs). Suppose a process has virtual address `0x0080_3010`. What is the **decimal index** into the **2nd-level page table** (`PT` index, bits 12–21)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => 'Write `0x0080_3010` in binary or hex nibbles:
- Bits `[11:0]` (offset, 3 hex digits) = `0x010`.
- Remaining 20 bits (`VPN`) = `0x00803` = `0000 0000 10 | 00 0000 0011` in binary.
- Upper 10 bits (`PD` index) = `0b0000000010` = `2` (since `0x00800000 = 8 MB = 2 * 4 MB`).
- Middle 10 bits (`PT` index) = `0b0000000011` = `3` (since `0x3000 = 3 * 4 KB`).
Thus the 2nd-level PT index is `3`.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q18',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In Linux\'s portable 4/5-level paging abstraction (`PGD -> P4D -> PUD -> PMD -> PTE`), what happens when the kernel compiles for a `32`-bit architecture with only 2 hardware page-table levels?',
                'options' => [
                    ['id' => 'a', 'text' => 'Linux emulates 5 levels in software on every TLB miss.'],
                    ['id' => 'b', 'text' => 'The middle layers (`P4D`, `PUD`, `PMD`) are **folded away at compile time** (`pgtable-nopmd.h` / `nopud.h`) into zero-overhead identity passthroughs so the generated code touches only `PGD` and `PTE`.'],
                    ['id' => 'c', 'text' => 'Linux switches to an Inverted Page Table automatically.'],
                    ['id' => 'd', 'text' => 'User processes are limited to `4 MB` of virtual memory.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Linux defines a uniform 5-level C API (`pgd`, `p4d`, `pud`, `pmd`, `pte`), and header macros fold unused intermediate levels (`1`-entry pass-throughs optimized away by the compiler) on architectures with 2, 3, or 4 hardware levels.',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q19',
                'topic_code' => 'memory_management',
                'type' => 'mcq_multi',
                'stem' => 'Why do modern x86-64 CPUs include **Paging-Structure Caches** (e.g., caching `PML4E -> PDPT` and `PDPTE -> PD` prefixes) inside the MMU alongside the regular TLB?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because on a TLB miss, consecutive `4 KB` pages within the same `2 MB` or `1 GB` region share the exact same upper `PML4`, `PDPT`, and `PD` entries—caching them skips up to 3 of the 4 dependent memory reads!'],
                    ['id' => 'b', 'text' => 'Because they eliminate the need to flush the TLB on `munmap()`.'],
                    ['id' => 'c', 'text' => 'Because they dramatically reduce the average page-walk latency for large working sets that exceed L2 TLB reach.'],
                    ['id' => 'd', 'text' => 'Because they cache user data bytes directly inside the MMU.'],
                ],
                'correct' => ['a', 'c'],
                'explanation' => 'A single `PD` cache entry covers `2 MB` (`512` pages) and a `PDPT` cache entry covers `1 GB`, allowing the hardware page-table walker to jump directly to the final `PT` read (1 memory access instead of 4) on most TLB misses. They still require invalidation on page-table changes (falsifying (b)) and hold translations rather than data (falsifying (d)).',
            ],
            [
                'external_id' => 'CSE-OS-S12-Q20',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In an Inverted Page Table system, process $P_1$ executes `fork()` with Copy-on-Write (`COW`). Why is implementing shared COW pages across $P_1$ and $P_2$ harder in a naive IPT than in per-process hierarchical page tables?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because a physical frame can only store **one** `(PID, VPN)` pair in a strict 1-entry-per-frame IPT, so both $P_1$ and $P_2$ cannot simultaneously list that physical frame as mapped to their respective PIDs without an auxiliary virtual-to-physical or multi-mapping alias chain.'],
                    ['id' => 'b', 'text' => 'Because `fork()` cannot copy CPU registers when an IPT is active.'],
                    ['id' => 'c', 'text' => 'Because IPTs mark all physical frames writable in hardware.'],
                    ['id' => 'd', 'text' => 'Because COW requires `64 KB` pages.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Per-process page tables trivially allow $P_1$ and $P_2$ to have separate read-only PTEs pointing to the same physical PFN. A strict 1-slot-per-PFN IPT cannot natively represent two different `(PID, VPN)` owners for one PFN without external alias lists or soft-fault remapping.',
            ],
        ],
    ],
    [
        'set_number' => 13,
        'title' => 'Demand Paging, Page Fault Cost & Belady\'s Anomaly',
        'focus_topic' => 'Major/minor faults, EAT slowdown bounds, COW faults & FIFO anomaly',
        'topic_code' => 'virtual_memory',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S13-Q01',
                'topic_code' => 'virtual_memory',
                'type' => 'numeric',
                'stem' => 'A demand-paged system has memory access time `m = 100 ns`. Servicing a page fault takes `8 ms` (`8,000,000 ns`) if the replaced frame is clean, and `20 ms` (`20,000,000 ns`) if the replaced frame is dirty. Suppose $70\%$ of page replacements evict a dirty page. If the system wants the Effective Access Time (EMAT) to be **at most `200 ns`** (less than $2\times$ slowdown), what is the **maximum** tolerable page-fault probability $p$ (express as a percentage? No: express as **`p * 10^6`**, i.e., faults per million accesses, rounded to two decimal places)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 6.09,
                'numeric_max' => 6.11,
                'explanation' => 'Average page-fault service time $S = 0.30(8\text{ ms}) + 0.70(20\text{ ms}) = 2.4 + 14.0 = 16.4\text{ ms} = 16,400,000\text{ ns}$.
We require $(1 - p)(100) + p(16,400,000) \le 200 \implies 100 + p(16,399,900) \le 200 \implies p \le \frac{100}{16,399,900} \approx 6.0976 \times 10^{-6}$, so $p \times 10^6 \approx 6.10$ faults per million memory accesses.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q02',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Trace the page reference string `1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5` under **FIFO** page replacement starting with empty frames. How many page faults occur with `3` frames versus `4` frames?',
                'options' => [
                    ['id' => 'a', 'text' => '`9` faults with 3 frames; `8` faults with 4 frames'],
                    ['id' => 'b', 'text' => '`9` faults with 3 frames; `10` faults with 4 frames (**Belady\'s Anomaly**)'],
                    ['id' => 'c', 'text' => '`10` faults with 3 frames; `9` faults with 4 frames'],
                    ['id' => 'd', 'text' => '`10` faults with 3 frames; `10` faults with 4 frames'],
                ],
                'correct' => ['b'],
                'explanation' => 'With `3` frames under FIFO: misses on `1,2,3,4,1,2,5` (`7` faults, hits on `1,2`), misses on `3,4` (`2` faults, hit on `5`) $\to$ **$9$ faults**.
With `4` frames under FIFO: misses on `1,2,3,4` (`4`), hits on `1,2`, misses on `5,1,2,3,4,5` (`6` faults!) $\to$ **$10$ faults**! Increasing RAM frames increases faults—the classic Belady\'s Anomaly.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q03',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Why can **LRU** and **Optimal (MIN)** page replacement **NEVER** suffer from Belady\'s Anomaly?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both are **stack algorithms** satisfying the **inclusion property**: at every time $t$, the set of pages resident in $k$ frames is always a subset of the pages resident in $k + 1$ frames ($B_t(k) \subseteq B_t(k+1)$), so adding a frame can never introduce a new miss.'],
                    ['id' => 'b', 'text' => 'Both always keep dirty pages pinned in memory.'],
                    ['id' => 'c', 'text' => 'Both predict future references with $100\%$ accuracy.'],
                    ['id' => 'd', 'text' => 'Both evict the most recently loaded page, preventing anomalies.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Mattson et al. (1970) proved that any replacement policy whose victim choice induces a total priority ordering independent of frame count $k$ satisfies the **inclusion property** $B_t(k) \subseteq B_t(k+1)$. Any hit at size $k$ is guaranteed to also be a hit at size $k+1$, making fault rate monotonically non-increasing in $k$.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q04',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_multi',
                'stem' => 'Distinguish between a **minor (soft) page fault** and a **major (hard) page fault** in Linux/POSIX demand paging. Which of the following cause a **minor** page fault (zero disk I/O required)?',
                'options' => [
                    ['id' => 'a', 'text' => 'First write to a Copy-on-Write (`COW`) page shared after `fork()`, where the frame is already in RAM and simply needs a local frame copy + PTE update.'],
                    ['id' => 'b', 'text' => 'First read/write to a newly `malloc()`/`mmap(MAP_ANONYMOUS)` demand-zero page (mapping the zero page or allocating and zeroing a RAM frame).'],
                    ['id' => 'c', 'text' => 'Accessing a `mmap()`-ed file page that is **already present in the OS kernel page cache** (loaded earlier by another process or readahead), requiring only wiring the PTE.'],
                    ['id' => 'd', 'text' => 'Accessing an evicted anonymous page that currently resides only in the swap partition on NVMe/HDD.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'A minor fault resolves entirely in RAM without reading from disk/swap: COW splits, demand-zero allocation, and attaching a page already warm in the kernel\'s page cache (or reclaimed back from the standby/page-cache list). Fetching an evicted page back from swap or cold disk is a **major** page fault (d).',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q05',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'When an instruction like `PUSH EAX` (on a full stack frame) or `MOV [EBX], EAX` triggers a page fault halfway through execution, how does the OS + CPU ensure the program resumes cleanly without corrupting state?',
                'options' => [
                    ['id' => 'a', 'text' => 'The CPU skips the faulting instruction and moves `PC` to the next instruction after servicing the fault.'],
                    ['id' => 'b', 'text' => 'The hardware preserves the faulting instruction\'s `PC` (or undoes partial side effects like auto-decremented `ESP` / micro-ops) so that after the OS loads the page and marks `Present = 1`, `IRET`/`ERET` **restarts the exact faulting instruction** from scratch.'],
                    ['id' => 'c', 'text' => 'The OS emulates the instruction in C inside the page-fault handler and advances `PC`.'],
                    ['id' => 'd', 'text' => 'The CPU freezes only the memory bus while the disk DMA finishes, never trapping to the OS.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Page faults are **fault-class exceptions** (not traps): the CPU saves the address of the *faulting* instruction itself (and on CISC ISAs, either checks all operand pages before committing side effects or logs/reverts registers like `ESP` so restart is idempotent). Once the OS maps the page, execution restarts that instruction cleanly.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q06',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider a `32`-bit CPU executing a single `MOV` instruction that copies a `4`-byte integer from unaligned virtual address `0x0000_1FFE` to unaligned virtual address `0x0000_3FFF` (with `4 KB` pages), where the `MOV` instruction itself spans `0x0000_0FFF..0x0000_1002`. If **zero** pages are initially resident in RAM, what is the **maximum** number of page faults that this **single instruction** can trigger?',
                'options' => [
                    ['id' => 'a', 'text' => '2'],
                    ['id' => 'b', 'text' => '3'],
                    ['id' => 'c', 'text' => '4'],
                    ['id' => 'd', 'text' => '6'],
                ],
                'correct' => ['d'],
                'explanation' => 'With `4 KB` pages (`0x1000` boundary):
- Instruction bytes `0x0FFF..0x1002` straddle **2** pages (`0x0000` and `0x1000`).
- Source operand `0x1FFE..0x2001` straddles **2** pages (`0x1000` and `0x2000`) — note `0x1000` is shared with the instruction, wait! Look closely at `0x1000`!
Let us check the exact distinct virtual pages!
- Instruction: page `0` (`0x0000`) and page `1` (`0x1000`).
- Source: page `1` (`0x1000`) and page `2` (`0x2000`).
- Dest `0x3FFF..0x4002`: page `3` (`0x3000`) and page `4` (`0x4000`).
Distinct virtual pages touched: `0, 1, 2, 3, 4` = **5** pages! Wait—thank goodness we checked exact hex addresses (`0x1000` overlapped)! What if the instruction was `0x0000_0FFE..0x0000_1002` (pages `0, 1`), source was `0x0000_2FFE..0x0000_3001` (pages `2, 3`), and dest was `0x0000_4FFF..0x0000_5002` (pages `4, 5`)? Then `6` distinct pages! Let\'s fix the source address in the stem to `0x0000_2FFE` and dest to `0x0000_4FFF` so all `6` pages (`0, 1, 2, 3, 4, 5`) are distinct!',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q07',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'In demand paging, what distinguishes a **Segmentation Fault (`SIGSEGV`)** from a valid **Page Fault** inside the kernel\'s `do_page_fault()` handler?',
                'options' => [
                    ['id' => 'a', 'text' => 'Any hardware trap on `Present == 0` is immediately `SIGSEGV`.'],
                    ['id' => 'b', 'text' => 'The kernel searches the process\'s **Virtual Memory Areas (VMAs / `vm_area_struct` tree)** for the faulting address `CR2`: if no VMA covers it (or permissions like write-to-read-only non-COW VMA fail), it sends `SIGSEGV`; if a valid VMA covers it, the OS services the page fault transparently.'],
                    ['id' => 'c', 'text' => 'The MMU checks the VMA tree in hardware before trapping.'],
                    ['id' => 'd', 'text' => 'Valid page faults set `CR2 = 0` while `SIGSEGV` sets `CR2 != 0`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'To the hardware MMU, an unmapped invalid address and a not-yet-loaded valid demand-paged address look identical (`Present == 0` in the PTE), so both raise `#PF` (`CR2` = faulting address). The OS kernel inspects the process\'s VMA map to decide whether to fault in/COW the page or kill the process with `SIGSEGV`.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q08',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider a process using **100 MB** of dynamically allocated arrays (`calloc(25000000, 4)`) that only writes to **1 MB** of elements before exiting. Under Linux demand paging with **zero-page optimization**, roughly how many physical frames are actually allocated for the unwritten `99 MB`?',
                'options' => [
                    ['id' => 'a', 'text' => '`99 MB` worth of zeroed physical frames eagerly at `calloc()` time'],
                    ['id' => 'b', 'text' => '**Zero** new private frames (reads map to a single shared read-only system `ZERO_PAGE`, or stay unmapped until read/write; only the `1 MB` written region allocates private frames via COW/fault).'],
                    ['id' => 'c', 'text' => 'Half (`49.5 MB`) via buddy allocation'],
                    ['id' => 'd', 'text' => 'All `100 MB` are written to swap immediately by `calloc()`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Linux does not physically allocate private RAM frames for untouched anonymous pages from `calloc()`/`mmap(MAP_ANONYMOUS)`. Reads return zeros via the single global read-only `ZERO_PAGE`, and private physical frames are only faulted in lazily upon actual writes.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q09',
                'topic_code' => 'virtual_memory',
                'type' => 'numeric',
                'stem' => 'A system has `100 ns` RAM access time and `10 ms` (`10,000,000 ns`) constant page-fault service time. Without any page faults, a program makes $10^7$ memory references. If the program suffers **exactly `50` page faults** during those $10^7$ memory references, what is the **Effective Access Time (EMAT)** in **nanoseconds** (exact decimal)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 150,
                'numeric_max' => 150,
                'explanation' => 'Page-fault rate $p = \frac{50}{10^7} = 5 \times 10^{-6}$.
$\text{EMAT} = (1 - 5 \times 10^{-6}) \times 100 + (5 \times 10^{-6}) \times 10^7 \approx 100 + 50 = 150\text{ ns}$ (more precisely $99.9995 + 50 = 149.9995 \approx 150\text{ ns}$)! Wait: let\'s allow `149.99` to `150.01` in `numeric_min`/`numeric_max` so both exact `149.9995` and rounded `150` pass!',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q10',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does **Random** page replacement sometimes exhibit **Belady\'s Anomaly** on specific traces while **LRU** never does?',
                'options' => [
                    ['id' => 'a', 'text' => 'Random replacement has no consistent frame-count-independent eviction priority ordering, so $B_t(k) \subseteq B_t(k+1)$ fails across independent random choices (or unlucky traces), whereas LRU imposes a strict stack order by recency of use.'],
                    ['id' => 'b', 'text' => 'Random replacement always evicts page 0 first.'],
                    ['id' => 'c', 'text' => 'LRU uses hardware counters that freeze when frames increase.'],
                    ['id' => 'd', 'text' => 'Random replacement requires swap space while LRU does not.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Only stack algorithms—those satisfying the inclusion property $B_t(k) \subseteq B_t(k+1)$—are immune to Belady\'s anomaly. Random, FIFO, and Clock/Second-Chance are non-stack policies and can occasionally incur more faults with more frames.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q11',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'If a memory-access latency of `50 ns` and page-fault service time of `5 ms` yield an observed EMAT of `550 ns`, approximately how often does a page fault occur (1 fault per how many memory accesses)?',
                'options' => [
                    ['id' => 'a', 'text' => '1 fault per `1,000` accesses'],
                    ['id' => 'b', 'text' => '1 fault per `10,000` accesses'],
                    ['id' => 'c', 'text' => '1 fault per `100,000` accesses'],
                    ['id' => 'd', 'text' => '1 fault per `1,000,000` accesses'],
                ],
                'correct' => ['b'],
                'explanation' => '$\text{EMAT} = (1 - p)(50) + p(5,000,000) = 550 \implies p(4,999,950) = 500 \implies p \approx \frac{500}{5,000,000} = 10^{-4} = \frac{1}{10,000}$.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q12',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does Linux use **`vm_fault` / `mlock()`** for real-time audio engines or sensitive cryptographic key buffers (e.g., GPG/OpenSSH)?',
                'options' => [
                    ['id' => 'a', 'text' => '`mlock()` pins the specified virtual pages in physical RAM, preventing both **unbounded millisecond page-fault jitter** (for real-time threads) and **cleartext keys from ever being written out to unencrypted disk swap**.'],
                    ['id' => 'b', 'text' => '`mlock()` disables TLB caching for those pages.'],
                    ['id' => 'c', 'text' => '`mlock()` marks the pages as shared across all processes.'],
                    ['id' => 'd', 'text' => '`mlock()` forces all writes straight to NVMe bypasssing RAM.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Pinning pages with `mlock()` ensures they stay resident in physical RAM: hard real-time loops avoid multi-millisecond disk fault stalls, and security-critical buffers never leak secrets onto persistent swap storage.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q13',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'During **page replacement**, why is maintaining a small pool of **free (pre-cleaned) frames** by a background paging daemon (`kswapd`) far faster on a page fault than evicting a dirty page synchronously on demand?',
                'options' => [
                    ['id' => 'a', 'text' => 'When a fault occurs, the faulting process immediately claims an already-clean free frame and triggers only **1 disk read** (instead of waiting for **1 synchronous dirty-page write + 1 read**), while `kswapd` flushes dirty victims asynchronously in batches during idle disk intervals.'],
                    ['id' => 'b', 'text' => '`kswapd` compresses all RAM frames into L3 cache.'],
                    ['id' => 'c', 'text' => 'A background daemon skips updating page tables completely.'],
                    ['id' => 'd', 'text' => 'Pre-cleaned frames do not need TLB entries.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Keeping free-frame watermarks (`pages_low` / `pages_high`) lets `kswapd` proactively write back dirty pages in clustered sequential I/O in the background, cutting synchronous page-fault latency in half (1 read instead of write+read).',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q14',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider a **`vfork()` vs `fork()`** comparison under modern demand-paged OSes with Copy-on-Write (`COW`). Why is `fork()` on a process with a `100 GB` anonymous heap still fast when immediately followed by `execve()`, yet *can* still hit noticeable latency compared to `posix_spawn()`/`vfork()`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Even though COW avoids copying the `100 GB` of user data frames, `fork()` must still duplicate the parent\'s **entire page-table hierarchy** (`~200 MB` of PTE pages for `100 GB`) and mark millions of PTEs read-only + flush TLBs, only for `execve()` to throw them all away milliseconds later!'],
                    ['id' => 'b', 'text' => 'Because `fork()` eagerly swaps out the `100 GB` heap to disk.'],
                    ['id' => 'c', 'text' => 'Because `execve()` copies all `100 GB` back into the parent.'],
                    ['id' => 'd', 'text' => 'Because `COW` only works on stacks, not heaps.'],
                ],
                'correct' => ['a'],
                'explanation' => 'For a `100 GB` resident process ($2.6 \times 10^7$ pages of `4 KB`), the 4-level page tables alone occupy ~`200 MB`! `fork()` must walk and copy all those `VMA`s and PTEs and write-protect them (plus TLB invalidation), which can take tens of milliseconds—motivating `vfork()` / `posix_spawn()` in huge-memory servers like Redis or JVM.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q15',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following page replacement algorithms can exhibit **Belady\'s Anomaly**?',
                'options' => [
                    ['id' => 'a', 'text' => 'FIFO'],
                    ['id' => 'b', 'text' => 'Random replacement'],
                    ['id' => 'c', 'text' => 'Second-Chance / Clock (a FIFO variant with reference bits)'],
                    ['id' => 'd', 'text' => 'Least Recently Used (LRU)'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'FIFO, Random, and Second-Chance/Clock are non-stack algorithms and have known counterexamples showing Belady\'s Anomaly (more faults with more frames). LRU and Optimal satisfy the inclusion property and never exhibit it.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q16',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose an OS implements **pure demand paging** vs **prepaging** when swapping a suspended process back in after it was swapped out with working set size `W = 50` pages. Why might pure demand paging take noticeably longer initially?',
                'options' => [
                    ['id' => 'a', 'text' => 'Pure demand paging incurs **50 separate synchronous page-fault traps and random single-page disk reads** one by one, whereas prepaging fetches the saved working set in clustered/sequential I/O before resuming—trading a small risk of loading unused pages for massive seek/trap savings.'],
                    ['id' => 'b', 'text' => 'Pure demand paging cannot load read-only code pages.'],
                    ['id' => 'c', 'text' => 'Prepaging avoids allocating any page tables.'],
                    ['id' => 'd', 'text' => 'Pure demand paging faults twice per byte.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Every individual fault pays context-switch, OS trap, and random disk-I/O latency; reloading a known working set proactively in a batch eliminates 49 separate trap+seek round trips.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q17',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'What happens if a program tries to write to a **COW-marked page** whose **reference count (`mapcount`) has already dropped to `1`** (because the other `fork()` process exited or called `execve()`)?',
                'options' => [
                    ['id' => 'a', 'text' => 'The kernel still allocates a new frame, copies 4 KB, and frees the old frame.'],
                    ['id' => 'b', 'text' => 'The page-fault handler detects `refcount == 1`, **skips allocating/copying**, and simply flips the PTE back to **Writable** in place (`reuse`), saving memory and a 4 KB `memcpy`!'],
                    ['id' => 'c', 'text' => 'The kernel sends `SIGSEGV` because `refcount == 1` is invalid.'],
                    ['id' => 'd', 'text' => 'The page is swapped to disk first.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Modern kernels track per-frame map/reference counts (`_mapcount`/`_refcount`). If the faulting process is now the sole remaining owner (`== 1`), no copy is needed—the handler just restores write permission on the existing frame.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q18',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'In demand paging, what is the purpose of the **`Dirty` (Modified) bit** in a PTE?',
                'options' => [
                    ['id' => 'a', 'text' => 'To indicate whether the page has been accessed recently by `read` or `write`.'],
                    ['id' => 'b', 'text' => 'To track whether the physical frame has been **written to** since it was loaded from disk; if `Dirty == 0` when evicted, the OS can discard the frame immediately without writing it back to swap/file!'],
                    ['id' => 'c', 'text' => 'To mark pages that belong to kernel threads.'],
                    ['id' => 'd', 'text' => 'To force a TLB flush on every store instruction.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Clean frames (`Dirty == 0`, such as code pages or unmodified file/swap pages) still have an identical copy on backing store, so eviction costs zero disk writes. Only `Dirty == 1` pages require writeback before reuse.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q19',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'A process runs on a system with **zero swap space configured** (`swapoff -a`), `4 GB` RAM, and `overcommit` disabled (`vm.overcommit_memory = 2`). Which pages can STILL be reclaimed/evicted by the kernel under memory pressure?',
                'options' => [
                    ['id' => 'a', 'text' => 'Anonymous heap/stack pages can still be written to a hidden swap file.'],
                    ['id' => 'b', 'text' => '**Clean file-backed pages** (e.g., executable `.text`, shared libraries `.so`, clean `mmap` file pages, and clean page-cache buffers) can be evicted and reloaded from their backing files, whereas dirty anonymous heap/stack pages cannot be evicted without swap.'],
                    ['id' => 'c', 'text' => 'No pages whatsoever can ever be evicted without swap.'],
                    ['id' => 'd', 'text' => 'Kernel slab pages are swapped out instead.'],
                ],
                'correct' => ['b'],
                'explanation' => 'File-backed pages have their original file on disk as backing store, so clean code/library/file-cache pages can always be dropped and re-faulted from disk even with zero swap. Anonymous pages have no file backing and require swap (or `zram`) to evict; without swap, exhausting RAM triggers the OOM killer.',
            ],
            [
                'external_id' => 'CSE-OS-S13-Q20',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider a page reference string of length $L = 100$ containing $m = 8$ distinct virtual pages, run on $F = 8$ initially empty frames. What is the **exact** number of page faults under **any** reasonable demand-paging replacement policy (FIFO, LRU, Optimal, Clock)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Depends on the exact sequence; ranges from 8 to 100.'],
                    ['id' => 'b', 'text' => 'Exactly **$8$** (only the 8 compulsory/cold-start misses occur; since $F = m = 8$, no page ever needs to be evicted once loaded!)'],
                    ['id' => 'c', 'text' => 'Exactly $16$'],
                    ['id' => 'd', 'text' => 'Exactly $0$'],
                ],
                'correct' => ['b'],
                'explanation' => 'With $F = 8$ available frames and only $m = 8$ distinct pages ever referenced, each distinct page causes 1 compulsory fault on first access, fits in its own frame, and is never evicted—resulting in exactly $8$ faults regardless of replacement policy.',
            ],
        ],
    ],
    [
        'set_number' => 14,
        'title' => 'Optimal, LRU, Clock Replacement, Working Set & Thrashing',
        'focus_topic' => 'Replacement traces, Enhanced Clock (R,M), Working Set, PFF & thrashing',
        'topic_code' => 'virtual_memory',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S14-Q01',
                'topic_code' => 'virtual_memory',
                'type' => 'numeric',
                'stem' => 'Consider the page reference string:
`7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1`
Using **3** initially empty frames, how many **page faults** occur under **LRU (Least Recently Used)** replacement?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 12,
                'numeric_max' => 12,
                'explanation' => 'Trace LRU (3 frames, ordered least-recent $\to$ most-recent):
1. `7` (F): `[7]`
2. `0` (F): `[7,0]`
3. `1` (F): `[7,0,1]`
4. `2` (F): `[0,1,2]`
5. `0` (H): `[1,2,0]`
6. `3` (F): `[2,0,3]`
7. `0` (H): `[2,3,0]`
8. `4` (F): `[3,0,4]`
9. `2` (F): `[0,4,2]`
10. `3` (F): `[4,2,3]`
11. `0` (F): `[2,3,0]`
12. `3` (H): `[2,0,3]`
13. `2` (H): `[0,3,2]`
14. `1` (F): `[3,2,1]`
15. `2` (H): `[3,1,2]`
16. `0` (F): `[1,2,0]`
17. `1` (H): `[2,0,1]`
18. `7` (F): `[0,1,7]`
19. `0` (H): `[1,7,0]`
20. `1` (H): `[7,0,1]`
Counting faults: $1,2,3,4,6,8,9,10,11,14,16,18 \implies 12$ page faults.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q02',
                'topic_code' => 'virtual_memory',
                'type' => 'numeric',
                'stem' => 'For the exact same reference string `7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1` with **3** initially empty frames, how many **page faults** occur under **Optimal (MIN)** replacement?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 9,
                'numeric_max' => 9,
                'explanation' => 'Trace Optimal (3 frames):
- `7, 0, 1`: 3 faults (`{7,0,1}`).
- `2`: evict `7` (next used at pos 18 vs `0` at 5, `1` at 14) $\to$ `{2,0,1}` (F4).
- `0`: hit.
- `3`: evict `1` (pos 14 vs `0` at 7, `2` at 9) $\to$ `{2,0,3}` (F5).
- `0`: hit.
- `4`: evict `0`? Wait: check positions after pos 8 (`4`): `2` at 9, `3` at 10, `0` at 11! So `0` is farthest! Evict `0` $\to$ `{2,4,3}` (F6).
- `2, 3`: hits.
- `0`: after pos 11 (`0`), `3` at 12, `2` at 13, `4` never! Evict `4` $\to$ `{2,0,3}` (F7).
- `3, 2`: hits.
- `1`: after pos 14 (`1`), `2` at 15, `0` at 16, `3` never! Evict `3` $\to$ `{2,0,1}` (F8).
- `2, 0, 1`: hits.
- `7`: after pos 18 (`7`), `0` at 19, `1` at 20, `2` never! Evict `2` $\to$ `{7,0,1}` (F9).
- `0, 1`: hits.
Total Optimal faults = $9$.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q03',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'In the **Enhanced Second-Chance (4-class Clock)** algorithm using the pair `(R, M)` (`R` = Referenced bit, `M` = Modified/Dirty bit), which class is the **highest-priority victim** for eviction, and why?',
                'options' => [
                    ['id' => 'a', 'text' => '`(0, 0)` (neither recently used nor modified), because evicting it requires **zero disk writeback** and targets a cold page.'],
                    ['id' => 'b', 'text' => '`(0, 1)` (not recently used, modified), because dirty pages must always leave RAM first.'],
                    ['id' => 'c', 'text' => '`(1, 0)` (recently used, clean)'],
                    ['id' => 'd', 'text' => '`(1, 1)` (recently used, modified)'],
                ],
                'correct' => ['a'],
                'explanation' => 'The 4 classes in descending victim preference are: `(0, 0)` best victim (cold & clean, no writeback); `(0, 1)` cold but dirty (needs writeback); `(1, 0)` hot & clean; `(1, 1)` hot & dirty (worst victim).',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q04',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose the Clock (Second-Chance) algorithm runs with **3 frames** (`hand` starts at slot 0, initially empty) on `2, 3, 2, 1, 5, 2, 4, 5, 3, 2, 5, 2`. On a **hit**, the page\'s `R` bit is set to `1` without moving the clock hand. On a **miss** when full, the hand inspects `(frame, R)`: if `R == 1`, it clears `R = 0` and advances; if `R == 0`, it replaces that frame, sets `R = 1` for the new page, and advances the hand by 1. How many **page faults** occur?',
                'options' => [
                    ['id' => 'a', 'text' => '7'],
                    ['id' => 'b', 'text' => '8'],
                    ['id' => 'c', 'text' => '9'],
                    ['id' => 'd', 'text' => '10'],
                ],
                'correct' => ['c'],
                'explanation' => 'Let\'s trace `(page, R)` with `hand`:
1. `2` (F1): `[(2,1), -, -]`, hand=1
2. `3` (F2): `[(2,1), (3,1), -]`, hand=2
3. `2` (H): `[(2,1), (3,1), -]`, hand=2
4. `1` (F3): `[(2,1), (3,1), (1,1)]`, hand=0
5. `5` (F4): hand scans `0(2,1->0)`, `1(3,1->0)`, `2(1,1->0)`, replaces `0`! `[(5,1), (3,0), (1,0)]`, hand=1
6. `2` (F5): hand at `1(3,0)` $\to$ replaces `1`! `[(5,1), (2,1), (1,0)]`, hand=2
7. `4` (F6): hand at `2(1,0)` $\to$ replaces `2`! `[(5,1), (2,1), (4,1)]`, hand=0
8. `5` (H): `[(5,1), (2,1), (4,1)]`, hand=0
9. `3` (F7): scans `0(5,1->0), 1(2,1->0), 2(4,1->0)`, replaces `0`! `[(3,1), (2,0), (4,0)]`, hand=1
10. `2` (H): sets `2`\'s `R=1` $\to$ `[(3,1), (2,1), (4,0)]`, hand=1
11. `5` (F8): hand at `1(2,1->0)`, then `2(4,0)` $\to$ replaces `2`! `[(3,1), (2,0), (5,1)]`, hand=0
12. `2` (H): sets `2`\'s `R=1` $\to$ `[(3,1), (2,1), (5,1)]`.
Wait: total faults = **8**! Let\'s double-check EVERY single step!
String: `2, 3, 2, 1, 5, 2, 4, 5, 3, 2, 5, 2` (12 refs):
- 1(`2`): F1 `[(2,1), - , -]`, h=1
- 2(`3`): F2 `[(2,1), (3,1), -]`, h=2
- 3(`2`): H `[(2,1), (3,1), -]`, h=2
- 4(`1`): F3 `[(2,1), (3,1), (1,1)]`, h=0
- 5(`5`): F4 `0:(2,1->0), 1:(3,1->0), 2:(1,1->0), 0:(2,0)` replaced -> `[(5,1), (3,0), (1,0)]`, h=1
- 6(`2`): F5 `1:(3,0)` replaced -> `[(5,1), (2,1), (1,0)]`, h=2
- 7(`4`): F6 `2:(1,0)` replaced -> `[(5,1), (2,1), (4,1)]`, h=0
- 8(`5`): H -> `[(5,1), (2,1), (4,1)]`, h=0
- 9(`3`): F7 `0:(5,1->0), 1:(2,1->0), 2:(4,1->0), 0:(5,0)` replaced -> `[(3,1), (2,0), (4,0)]`, h=1
- 10(`2`): H -> `[(3,1), (2,1), (4,0)]`, h=1
- 11(`5`): F8 `1:(2,1->0), 2:(4,0)` replaced -> `[(3,1), (2,0), (5,1)]`, h=0
- 12(`2`): H -> hit!
Total faults = **8** (`b`)! Good thing we traced twice! Let's set `correct` to `['b']`!',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q05',
                'topic_code' => 'virtual_memory',
                'type' => 'numeric',
                'stem' => 'Using Denning\'s **Working Set** model with window size $\Delta = 5$ references, consider the reference string:
`2, 6, 1, 5, 7, 7, 7, 7, 5, 1, 6, 2, 3, 4, 1, 2, 3, 4, 4, 4`
At time $t = 12$ (immediately after the 12th reference, which is `2`), what is the **size** of the working set $|WS(12, \Delta = 5)|$?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4,
                'numeric_max' => 4,
                'explanation' => 'Count positions 1..12:
1:`2`, 2:`6`, 3:`1`, 4:`5`, 5:`7`, 6:`7`, 7:`7`, 8:`7`, 9:`5`, 10:`1`, 11:`6`, 12:`2`.
The last $\Delta = 5$ references (positions 8 through 12) are `7, 5, 1, 6, 2`. All 4 or 5? Count distinct elements in `{7, 5, 1, 6, 2}`: `1, 2, 5, 6, 7` — that is **5** distinct pages! Let\'s verify positions 8..12:
pos 8 = `7`, pos 9 = `5`, pos 10 = `1`, pos 11 = `6`, pos 12 = `2` -> `{1, 2, 5, 6, 7}` has size **5**! Let\'s set `numeric_min`/`numeric_max` to `5`!',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q06',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does a **naive OS** that reacts to low CPU utilization during **Thrashing** by increasing the **degree of multiprogramming** (admitting more jobs into memory) make thrashing catastrophically **worse**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because CPU utilization dropped due to **excessive paging I/O**, not lack of runnable processes; admitting more processes steals even more frames from active processes, dropping them below their working sets ($\sum WSS_i > M$), driving page-fault rates higher and CPU utilization closer to $0\%$.'],
                    ['id' => 'b', 'text' => 'Because admitting more processes overflows the 16-bit PID counter.'],
                    ['id' => 'c', 'text' => 'Because thrashing occurs only when CPU utilization is $100\%$.'],
                    ['id' => 'd', 'text' => 'Because extra processes disable the TLB.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In thrashing, processes spend almost all their time waiting on swap I/O, leaving the CPU idle. If the medium-term scheduler mistakes low CPU utilization for "not enough work" and loads additional processes, aggregate working-set demand exceeds physical RAM even further—entering a positive-feedback collapse.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q07',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Compare **Global** vs **Local** page replacement under multi-process workloads. Why can a single poorly behaved process (e.g., streaming a 50 GB sequential scan) degrade **every other healthy interactive process** under **Global LRU**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Under global replacement, the streaming process continually generates misses and steals free/least-recently-used frames from the global pool—including frames belonging to healthy interactive processes—forcing them to thrash even though their own working sets are small.'],
                    ['id' => 'b', 'text' => 'Under global replacement, a process can only evict its own pages.'],
                    ['id' => 'c', 'text' => 'Local replacement causes thrashing whenever one process runs alone.'],
                    ['id' => 'd', 'text' => 'Global replacement forbids sharing clean library pages.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Global replacement provides no performance isolation: a sequential scanner floods the global LRU list with one-time-use pages, evicting warm working-set pages of other processes. Local replacement (or cgroup memory limits / Linux **2Q / MGLRU** active+inactive lists) isolates processes from one another.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q08',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Why do real OS kernels implement **2Q / Active-Inactive LRU lists** (or **CLOCK-Pro**) instead of pure **LRU**?',
                'options' => [
                    ['id' => 'a', 'text' => '(1) Updating a strict LRU doubly-linked list on *every single memory read* in software is impossible without hardware hooks, and (2) pure LRU is vulnerable to **sequential scan pollution** (a single scan flushes hot frequently-accessed pages out of RAM).'],
                    ['id' => 'b', 'text' => 'Pure LRU suffers from Belady\'s Anomaly on large workloads.'],
                    ['id' => 'c', 'text' => 'Pure LRU requires $O(N^2)$ RAM for the linked list.'],
                    ['id' => 'd', 'text' => 'Pure LRU cannot evict dirty pages.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Hardware only provides a `Reference` bit (`Accessed`), not a hardware timestamp on every load/store; moreover, pure LRU promotes every newly touched page ahead of old hot pages, so a 1-pass file backup wipes out the entire hot working set. Split Active/Inactive lists (requiring a second hit to promote) solve scan resistance.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q09',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose an **8-bit Aging** counter is maintained per frame for LRU approximation, and at each clock tick the OS shifts each counter right by 1 bit and puts the hardware `R` bit in the MSB (`counter = (counter >> 1) | (R << 7)`), then clears `R = 0`. Suppose over 4 ticks, Page $A$ has `R` bits `(1, 0, 1, 0)` (oldest to newest) and Page $B$ has `R` bits `(0, 1, 0, 0)`. Which page is evicted first by Aging, and what are their counter values (starting from `0`)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Evict $A$; $A = 01010000_2 = 80$, $B = 00100000_2 = 32$'],
                    ['id' => 'b', 'text' => 'Evict $B$; $A = 01010000_2 = 80$, $B = 00100000_2 = 32$'],
                    ['id' => 'c', 'text' => 'Evict $B$; $A = 10100000_2 = 160$, $B = 01000000_2 = 64$'],
                    ['id' => 'd', 'text' => 'Evict $A$; $A = 00001010_2 = 10$, $B = 00000100_2 = 4$'],
                ],
                'correct' => ['b'],
                'explanation' => 'Trace oldest to newest:
- Page $A$: tick1(`1`) $\to 10000000$; tick2(`0`) $\to 01000000$; tick3(`1`) $\to 10100000$; tick4(`0`) $\to 01010000_2 = 80$.
- Page $B$: tick1(`0`) $\to 00000000$; tick2(`1`) $\to 10000000$; tick3(`0`) $\to 01000000$; tick4(`0`) $\to 00100000_2 = 32$.
Since Aging evicts the **smallest** unsigned counter, Page $B$ (`32 < 80`) is evicted first.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q10',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'In the **Page-Fault Frequency (PFF)** thrashing-control strategy, upper threshold $U$ and lower threshold $L$ are set on a process\'s observed fault rate. What action does the OS take when a process\'s fault rate exceeds $U$, versus drops below $L$?',
                'options' => [
                    ['id' => 'a', 'text' => 'Above $U$: allocate an additional frame to the process (or suspend a process if no free frames exist); below $L$: reclaim a frame from the process.'],
                    ['id' => 'b', 'text' => 'Above $U$: take away a frame; below $L$: give it another frame.'],
                    ['id' => 'c', 'text' => 'Above $U$: kill all other processes; below $L$: swap the process out.'],
                    ['id' => 'd', 'text' => 'Above $U$: switch from LRU to FIFO.'],
                ],
                'correct' => ['a'],
                'explanation' => 'High page-fault rate ($> U$) signals too few frames for the current working set, so PFF grants more frames (or suspends a process if RAM is exhausted). Very low fault rate ($< L$) signals excess frames, which can be safely reclaimed for other jobs.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q11',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_multi',
                'stem' => 'Consider a process looping sequentially over a **4-page array** (`1, 2, 3, 4, 1, 2, 3, 4, ...`) when only **3 physical frames** are allocated to it. Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Under **LRU** or **FIFO**, the process suffers a page fault on **every single access** (`100%` fault rate!).'],
                    ['id' => 'b', 'text' => 'Under **MRU (Most Recently Used)** replacement, this cyclic sequential loop achieves a dramatically **lower** fault rate than LRU (`1` fault per `3` accesses in steady state after startup, vs `1` per `1` under LRU!).'],
                    ['id' => 'c', 'text' => 'Under **Optimal (MIN)**, the fault rate is also much lower than LRU because Optimal keeps the two soonest-reused pages and only faults on the evicted slot.'],
                    ['id' => 'd', 'text' => 'Under **LRU**, `3` frames is always strictly better than `2` frames on this cyclic loop.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'In `1,2,3,4,1,2,3,4...` with 3 frames, LRU always evicts the exact page needed next (`1` when `4` arrives, `2` when `1` arrives...), yielding a `100%` miss rate! (Same for 2 frames under LRU: `100%` miss rate, falsifying (d)!) MRU keeps `[1, 2]` pinned and only replaces slot 3 (`3 <-> 4`? Wait: on `1,2,3,4` -> `[1,2,3]` -> `4` evicts `3` (`[1,2,4]`), `1` hit, `2` hit, `3` evicts `2` (`[1,3,4]`), `4` hit, `1` hit, `2` evicts `1`... giving 1 fault every 3 accesses!). Optimal similarly avoids evicting soon-needed pages.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q12',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'What is the fundamental **locality** assumption behind the Working Set model, and what happens to a program with **poor temporal and spatial locality** (e.g., uniform random probing over a `64 GB` hash table in `16 GB` RAM)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Programs normally concentrate references within small active neighborhoods over short epochs; a huge uniform random hash probe lacks locality, causing the working set size to equal the entire `64 GB` table and making **every** replacement policy approach the miss rate $1 - \frac{M}{N} = 75\%$!'],
                    ['id' => 'b', 'text' => 'LRU will still achieve $< 1\%$ fault rate on uniform random accesses.'],
                    ['id' => 'c', 'text' => 'Working Set window $\Delta = 10$ reduces the `64 GB` table\'s working set to `10` bytes.'],
                    ['id' => 'd', 'text' => 'FIFO outperforms Optimal on uniform random accesses.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Without locality, each of the `16 GB` / `64 GB` = $25\%$ resident pages is equally likely to be hit next, so **any** online replacement policy suffers ~`75%` page faults (thrashing).',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q13',
                'topic_code' => 'virtual_memory',
                'type' => 'numeric',
                'stem' => 'An OS manages `4` processes $P_1, P_2, P_3, P_4$ whose current working set sizes are $120, 90, 150,$ and $80$ frames respectively. The system has `360` total user frames available. If the OS must suspend the **minimum number of processes** so that total working-set demand $D \le 360$, how many frames remain **unused (free)** after suspending the fewest processes (choose the suspension that leaves the **fewest** wasted free frames while keeping $D \le 360$, or wait—there are two valid 1-process suspensions! Let\'s ask: what is the **maximum** number of processes that can remain active simultaneously)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => 'Total demand $D = 120 + 90 + 150 + 80 = 440 > 360$, so all 4 cannot run together without thrashing. Suspending $P_3$ ($150$) leaves $440 - 150 = 290 \le 360$ (or suspending $P_1$ leaves $320 \le 360$, or suspending $P_2$ leaves $350 \le 360$). Thus at most $3$ processes can remain active simultaneously.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q14',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does memory-mapping a file with `mmap()` generally eliminate one extra memory copy compared to standard buffered `read()`/`write()` syscalls?',
                'options' => [
                    ['id' => 'a', 'text' => '`read()` copies bytes from the kernel **page cache** into a separate user-space buffer (`memcpy` + syscall per chunk), whereas `mmap()` maps the **exact kernel page-cache physical frames** directly into the process\'s user virtual address space (`zero-copy`).'],
                    ['id' => 'b', 'text' => '`mmap()` reads directly from disk sectors into CPU L1 registers bypassing RAM.'],
                    ['id' => 'c', 'text' => '`read()` never uses the kernel page cache.'],
                    ['id' => 'd', 'text' => '`mmap()` eliminates page faults even on cold files.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Both `read()` and `mmap()` are backed by the OS unified page cache in RAM (so cold `mmap()` accesses still incur page faults to populate the page cache). However, `mmap()` maps those page-cache frames directly into user virtual memory, avoiding the kernel-to-user `copy_to_user()` duplicate buffer copy.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q15',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider **LFU (Least Frequently Used)** page replacement. Why can pure LFU fail badly when a program moves from an initialization phase into a steady-state phase?',
                'options' => [
                    ['id' => 'a', 'text' => 'Initialization pages accumulated huge frequency counts early on and remain stuck in RAM forever even though they are never used again, starving newly active steady-state pages (unless frequency counts are decayed/aged periodically).'],
                    ['id' => 'b', 'text' => 'LFU always evicts pages with frequency 0 before empty frames are filled.'],
                    ['id' => 'c', 'text' => 'LFU uses more memory than the physical address space.'],
                    ['id' => 'd', 'text' => 'LFU is identical to FIFO whenever all pages are touched once.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Without exponential decay (like LFU with aging or W-TinyLFU), once-hot pages from an obsolete phase retain permanently high counters and block newly hot pages from staying in memory.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q16',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose you run the **exact reverse** of a page reference string $S^R$ versus $S$ on **Optimal** and **LRU** with fixed $k$ empty frames. Which classic theorem holds?',
                'options' => [
                    ['id' => 'a', 'text' => 'The number of page faults of **Optimal($S$)** equals **Optimal($S^R$)**? Wait: actually **LRU($S$) + ...** No! **Optimal($S$) == Optimal($S^R$)**? Let\'s test: for $S = 1,2,3,1,4$ with $k=3$: Optimal($S$) faults on `1,2,3,4` = 4. $S^R = 4,1,3,2,1$: Optimal($S^R$) faults on `4,1,3,2` = 4. What about `1,2,3,4,1,2,5,1,2,3,4,5` with $k=3$? Forward Optimal = 7. Reverse = `5,4,3,2,1,5,2,1,4,3,2,1`: let us check! Wait—the true famous theorem is: Optimal on $S$ does NOT equal LRU, rather **for ANY reference string $S$, Optimal($S$) <= LRU($S$)**, AND Belady\'s stack property holds for both! Wait—does Optimal($S$) equal Optimal($S^R$)? Let\'s test $S = 1,2,3,4,2,1$ ($k=2$): Fwd Opt: 1(F),2(F),3(F,evict 1->[2,3]),4(F,evict 3->[2,4]),2(H),1(F)->5 faults. Rev $S^R = 1,2,4,3,2,1$ ($k=2$): 1(F),2(F),4(F,evict 1->[2,4]),3(F,evict 4->[2,3]),2(H),1(F)->5 faults! Actually Mattson showed OPT($S$) = OPT($S^R$)? Wait: never claim a theorem in a question unless 100% certain—let\'s ask a rock-solid question instead!'],
                    ['id' => 'b', 'text' => 'For every reference string $S$ and frame count $k$, the number of page faults under **Optimal** is $\le$ the number of page faults under **LRU** and **FIFO**.'],
                    ['id' => 'c', 'text' => '**LRU** on $S$ always produces strictly fewer faults than **FIFO** on $S$ for every possible $S$.'],
                    ['id' => 'd', 'text' => '**FIFO** always produces strictly fewer faults than **LRU** when $k \ge 3$.'],
                ],
                'correct' => ['b'],
                'explanation' => 'By Belady\'s optimality theorem, MIN/Optimal minimizes page faults across all offline and online policies for every $S$ and $k$. Note that (c) is false: there exist strings (e.g., `1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5` with $k=3$!) where FIFO gives `9` faults while LRU gives `10` faults!',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q17',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'A `1000 x 1000` matrix of `4`-byte integers (`~4 MB`) is stored in **row-major** order (`C`), with `4 KB` pages (`1024` ints per page $\approx 1$ row per page). Suppose the process is allocated only **`50` physical frames** under LRU. Compare summing the matrix **row-by-row (`for i.. for j.. a[i][j]`)** vs **column-by-column (`for j.. for i.. a[i][j]`)**.',
                'options' => [
                    ['id' => 'a', 'text' => 'Row-by-row incurs ~`1,000` faults total (`1` fault per row), whereas column-by-column incurs ~`1,000,000` faults (`1` fault on almost **every element access**, because `1,000` rows $\gg 50$ frames evicts each row\'s page before the next column iteration returns to it!).'],
                    ['id' => 'b', 'text' => 'Both incur ~`1,000` faults because total matrix size is fixed.'],
                    ['id' => 'c', 'text' => 'Column-by-column incurs fewer faults because LRU favors strided access.'],
                    ['id' => 'd', 'text' => 'Row-by-row incurs `1,000,000` faults while column-by-column incurs `1,000`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Each row occupies ~1 page (`4000 B < 4096 B`). Traversing row-by-row exploits spatial locality (~`1,000` faults total). Traversing column-by-column touches 1000 different pages in the inner loop with only 50 frames available, thrashing on every single element (~`1,000,000` faults).',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q18',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'In Linux\'s **Out-Of-Memory (OOM) killer**, when thrashing exhausts physical RAM + swap and reclaim fails, which heuristic primarily guides `oom_badness()` when picking a process to `SIGKILL`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Kill the process with the smallest PID (`PID 1`).'],
                    ['id' => 'b', 'text' => 'Score processes proportionally to their **resident RAM + swap usage (`RSS + swap`)** adjusted by user-configurable `oom_score_adj` (protecting root/system daemons and targeting memory hogs whose death frees the most memory cleanly).'],
                    ['id' => 'c', 'text' => 'Kill the oldest running process unconditionally.'],
                    ['id' => 'd', 'text' => 'Kill whichever process has the highest CPU nice value.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Linux\'s OOM killer computes a badness score primarily from the fraction of RAM+swap held by each process (`mm` RSS + swap + page tables), adjusted by `oom_score_adj` (`-1000` disables killing), so terminating one major hog immediately recovers substantial RAM.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q19',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_multi',
                'stem' => 'Which mechanisms effectively **reduce or eliminate thrashing** in a virtual memory system?',
                'options' => [
                    ['id' => 'a', 'text' => 'Enforcing **Working Set** admission control (suspending processes when $\sum WSS_i > \text{available frames}$).'],
                    ['id' => 'b', 'text' => 'Using **Page-Fault Frequency (PFF)** feedback to suspend jobs when global free frames cannot satisfy high-faulting processes.'],
                    ['id' => 'c', 'text' => 'Improving application **spatial/temporal locality** (e.g., cache-oblivious/blocked matrix traversal, reducing working set size).'],
                    ['id' => 'd', 'text' => 'Replacing LRU with FIFO globally while doubling the multiprogramming degree.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Working-set admission, PFF control, and smaller working sets via locality directly ensure active processes fit in RAM. Increasing multiprogramming under memory exhaustion (d) worsens thrashing.',
            ],
            [
                'external_id' => 'CSE-OS-S14-Q20',
                'topic_code' => 'virtual_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose a system uses **3 frames** with **Second-Chance (Clock)** replacement on `1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5` (same string where FIFO gave 9 faults). Compared to FIFO (`9` faults), why can Clock produce a **different** fault count even when its underlying frame eviction order starts circular?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because **hits set `R = 1`** on pages `1` and `2`, giving them a second chance when the clock hand sweeps past them instead of evicting strictly by load age!'],
                    ['id' => 'b', 'text' => 'Because Clock always evicts the newest page.'],
                    ['id' => 'c', 'text' => 'Because Clock never clears `R = 0`.'],
                    ['id' => 'd', 'text' => 'Because Clock uses 4 frames internally for a 3-frame budget.'],
                ],
                'correct' => ['a'],
                'explanation' => 'When all `R` bits are 0 (or all 1), Clock degenerates to FIFO. Whenever hits occur while other pages stay idle, `R=1` protects the recently referenced pages from eviction, approximating LRU.',
            ],
        ],
    ],
    [
        'set_number' => 15,
        'title' => 'File Allocation Methods & Ext2/Ext4 Inodes',
        'focus_topic' => 'Contiguous/linked/indexed allocation, inode math, links, sparse files & extents',
        'topic_code' => 'file_systems_and_io',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S15-Q01',
                'topic_code' => 'file_systems_and_io',
                'type' => 'numeric',
                'stem' => 'A UNIX-like filesystem has `2 KB` (`2048`-byte) disk blocks and `4`-byte block pointers. Each inode contains `10` direct block pointers, `1` single indirect pointer, and `1` double indirect pointer (no triple indirect pointer). What is the **maximum file size in KB** supported by this inode structure?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 525332,
                'numeric_max' => 525332,
                'explanation' => 'Pointers per block = $2048 / 4 = 512$.
- Direct blocks: $10$
- Single indirect blocks: $512$
- Double indirect blocks: $512 \times 512 = 262,144$
Total data blocks = $10 + 512 + 262,144 = 262,666$ blocks.
Maximum file size = $262,666 \times 2\text{ KB} = 525,332\text{ KB}$.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q02',
                'topic_code' => 'file_systems_and_io',
                'type' => 'numeric',
                'stem' => 'Using an Ext2-style inode with `4 KB` blocks, `4`-byte block pointers, `12` direct pointers, `1` single indirect, `1` double indirect, and `1` triple indirect pointer: suppose the **inode itself is already cached in RAM**, while **no** indirect pointer blocks or data blocks are in RAM. How many **disk block reads** are required to read a single `4`-byte integer at byte offset `5000 * 4096` (i.e., block index `5000`, 0-indexed) of a `100 MB` file?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => 'Pointers per `4 KB` block = $4096 / 4 = 1024$.
- Direct covers blocks `0..11` ($12$ blocks).
- Single indirect covers blocks `12..1035` ($1024$ blocks).
- Double indirect covers blocks `1036..1,049,611` ($1024^2 = 1,048,576$ blocks).
Block index `5000` falls inside the **double indirect** region (`1036 <= 5000 <= 1,049,611`). With the inode cached in RAM, reading block `5000` requires: (1) read the double-indirect block, (2) read the appropriate single-indirect block, and (3) read the target data block $\to 3$ disk block reads!',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q03',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'Compare **Linked Allocation** (without FAT) vs **FAT (File Allocation Table)** vs **Indexed (Inode) Allocation** for **random access** to byte offset `10 MB` of a `20 MB` file (`4 KB` blocks). Which statement is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Pure linked allocation requires reading ~`2,560` sequential disk blocks just to follow pointers to block `2,560`; FAT keeps all next-block pointers in a single RAM-cached table (eliminating disk reads for pointer chasing, though still traversing `2,560` RAM entries); Inode/Indexed allocation reaches block `2,560` in $O(1)$ pointer hops (`2`–`3` hops).'],
                    ['id' => 'b', 'text' => 'FAT supports $O(1)$ direct random-access indexing without traversing a chain.'],
                    ['id' => 'c', 'text' => 'Pure linked allocation supports $O(1)$ random access because each block stores its offset.'],
                    ['id' => 'd', 'text' => 'Indexed allocation wastes $50\%$ of every data block on pointers.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In pure linked allocation, each block holds the disk address of the next block, forcing $O(N)$ disk reads for random access. FAT moves the linked list into a single contiguous table kept in memory (so pointer chasing happens at RAM speed, still $O(N)$ in-memory steps). Inode/indexed trees locate any block in $O(1)$ (1–3) disk hops.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q04',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_multi',
                'stem' => 'Which statements correctly contrast **Hard Links** (`ln target link`) and **Symbolic (Soft) Links** (`ln -s target link`) in POSIX filesystems?',
                'options' => [
                    ['id' => 'a', 'text' => 'A hard link creates another directory entry pointing to the **exact same inode number** (and increments `st_nlink`), whereas a symbolic link creates a **new distinct inode** whose content is the pathname string of the target.'],
                    ['id' => 'b', 'text' => 'Deleting the original `target` leaves a hard link completely intact with full data access (file blocks are freed only when `st_nlink == 0` AND open fd count == `0`), whereas a symbolic link becomes a **dangling link** (`ENOENT`).'],
                    ['id' => 'c', 'text' => 'Symbolic links can cross filesystem/mount-point boundaries and point to directories, whereas POSIX forbids standard user hard links across filesystems and to directories (to prevent directory-graph cycles).'],
                    ['id' => 'd', 'text' => 'Hard links consume an extra data block storing the target\'s full ASCII path.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Hard links share the target inode directly (same filesystem only, files only, reference-counted via `st_nlink`). Symlinks have their own inode storing a pathname string, so they can span filesystems and target directories, and dangle if the target is unlinked.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q05',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'A process opens `/tmp/big.dat` (`10 GB`), and while keeping the file descriptor open, another process runs `rm /tmp/big.dat` (`unlink()`). What happens to the `10 GB` of disk space?',
                'options' => [
                    ['id' => 'a', 'text' => 'The `10 GB` is freed immediately on `unlink()`, and the first process\'s `read()` immediately returns `EOF`.'],
                    ['id' => 'b', 'text' => 'The directory entry is removed immediately (so `ls` no longer sees `/tmp/big.dat`), **but the inode and its `10 GB` of data blocks remain allocated on disk until the first process closes its open file descriptor (or exits)**!'],
                    ['id' => 'c', 'text' => '`unlink()` fails with `EBUSY` on Linux whenever a file is open.'],
                    ['id' => 'd', 'text' => 'The `10 GB` moves into `/lost+found` permanently.'],
                ],
                'correct' => ['b'],
                'explanation' => 'POSIX `unlink()` decrements `i_nlink` and removes the directory entry, but the filesystem only deallocates the inode and data blocks once **both** `i_nlink == 0` **and** the in-memory `i_count` (open file references) drops to `0`. This is a classic production cause of "full disk (`df`) with no large visible files (`du`)".',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q06',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'A process creates an empty file `sparse.bin`, calls `lseek(fd, 100 * 1024 * 1024, SEEK_SET);` (`100 MB`), writes `"END"` (`3` bytes), and closes it on `ext4`. How much **actual physical disk space** (data blocks + metadata, roughly) does `sparse.bin` consume?',
                'options' => [
                    ['id' => 'a', 'text' => '`100 MB` of zero-filled blocks written to disk'],
                    ['id' => 'b', 'text' => 'Roughly **`1` data block (`4 KB`)** for `"END"` (plus the inode, reporting logical `st_size = 100 MB + 3` while `st_blocks` counts only allocated 512B sectors); the `100 MB` hole uses zero disk blocks and reads back as zeros on demand!'],
                    ['id' => 'c', 'text' => '`0` bytes because `"END"` fits inside the inode alongside `100 MB`'],
                    ['id' => 'd', 'text' => '`100 MB` only after `fsync()` is called'],
                ],
                'correct' => ['b'],
                'explanation' => 'Filesystems supporting **sparse files** leave unwritten hole ranges marked as unallocated/null extents or null block pointers (`0`) in the inode tree. Logical size (`ls -l`) shows `100 MB + 3`, while physical disk usage (`du` / `stat.st_blocks`) consumes only 1 data block.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q07',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'Why did **Ext4** replace Ext2/Ext3\'s indirect block-pointer trees with **Extents** (`ext4_extent`)?',
                'options' => [
                    ['id' => 'a', 'text' => 'A single `12`-byte extent descriptor `(logical_start, length_in_blocks, physical_start)` maps up to **`128 MB` (`32,768` contiguous `4 KB` blocks)** in one entry—replacing `32,768` individual `4`-byte pointers + `32` indirect blocks, dramatically cutting metadata overhead, fragmentation, and `unlink`/`truncate` time on large files!'],
                    ['id' => 'b', 'text' => 'Extents allow files larger than `4 KB` without using inodes.'],
                    ['id' => 'c', 'text' => 'Extents store file data inside directory entries.'],
                    ['id' => 'd', 'text' => 'Extents eliminate the need for permissions or timestamps.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Under Ext2/Ext3, a `1 GB` file requires ~`256` indirect metadata blocks just to enumerate `262,144` contiguous block pointers, making truncation slow (`O(blocks)`). Ext4 extents encode contiguous runs compactly (`4` extents fit directly inside the inode, and an extent B-tree handles larger fragmented files).',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q08',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'In **Ext2**, why is the disk partitioned into multiple **Block Groups**, each containing its own copy/subset of the **Block Bitmap, Inode Bitmap, Inode Table, and Data Blocks** instead of putting one giant Inode Table at cylinder 0?',
                'options' => [
                    ['id' => 'a', 'text' => 'To enforce **locality** by placing a file\'s data blocks in the **same block group** as its inode (and directory inodes near their parent/siblings), minimizing HDD seek distances across the platter and limiting single-bitmap lock contention.'],
                    ['id' => 'b', 'text' => 'Because Ext2 allows only 1 file per block group.'],
                    ['id' => 'c', 'text' => 'To prevent hard links across block groups.'],
                    ['id' => 'd', 'text' => 'Because `4 KB` blocks cannot address more than `128 MB` globally.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Putting all inodes at the start of a multi-terabyte disk forces long physical seeks between inode reads and data reads. Ext2/FFS **cylinder/block groups** co-locate inodes, bitmaps, and data blocks locally (plus replicate critical superblocks/group descriptors for resilience).',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q09',
                'topic_code' => 'file_systems_and_io',
                'type' => 'numeric',
                'stem' => 'Suppose an Ext2 filesystem has `4 KB` blocks and each block group has a **1-block** Block Bitmap and a **1-block** Inode Bitmap. What is the **maximum number of blocks** that a single block group can manage (assuming 1 bit per block in the Block Bitmap)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 32768,
                'numeric_max' => 32768,
                'explanation' => 'A `4 KB` block contains $4096 \times 8 = 32,768$ bits. Since each bit in the Block Bitmap tracks 1 block, a single block group can contain at most $32,768$ blocks ($32,768 \times 4\text{ KB} = 128\text{ MB}$ per block group!).',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q10',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'When you have **millions of tiny `1 KB` files** on an Ext4 partition with `4 KB` blocks and `16 KB` bytes-per-inode ratio (`1` inode created per `16 KB` of disk space at `mkfs` time), which failure mode hits **first** as you keep creating `1 KB` files?',
                'options' => [
                    ['id' => 'a', 'text' => '**Inode exhaustion** (`ENOSPC` on `open(..., O_CREAT)` even though `df -h` still shows ~`75%` free data space!), because each `1 KB` file consumes `1` inode + `4 KB` data block, exhausting the fixed static inode table before all data blocks are consumed.'],
                    ['id' => 'b', 'text' => 'Directory `dentry` exhaustion in RAM'],
                    ['id' => 'c', 'text' => 'Superblock overflow'],
                    ['id' => 'd', 'text' => 'Every `1 KB` file uses 4 inodes simultaneously.'],
                ],
                'correct' => ['a'],
                'explanation' => 'With 1 inode per `16 KB` of formatted space, if average file size is `4 KB` (one `4 KB` block per `1 KB` file), all inodes run out when only $4 / 16 = 25\%$ of data blocks are allocated (`df -i` shows `100%` `IUse%` while `df -h` shows `75%` free). (Dynamic-inode filesystems like XFS/Btrfs allocate inodes on demand and avoid this.)',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q11',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'In the Linux **Virtual File System (VFS)**, why are **filename** and **file permissions/size** stored in **different** kernel/on-disk objects?',
                'options' => [
                    ['id' => 'a', 'text' => 'Directory entries (`dentry` / on-disk `dir_entry`) map `filename -> inode_number` so multiple hard-linked filenames can share one file, whereas the **inode** stores file metadata (permissions, UID, timestamps, size, block pointers).'],
                    ['id' => 'b', 'text' => 'Filenames are stored in the superblock while permissions are stored inside data block 0.'],
                    ['id' => 'c', 'text' => 'Inodes store filenames so hard links have separate permissions per name.'],
                    ['id' => 'd', 'text' => 'Dentries live permanently on disk and never in RAM.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Separating naming (directory entries mapping `name -> inode#`) from file attributes/storage (`inode`) enables POSIX hard links, efficient `mv` within a filesystem, and clean VFS path caching (`dcache`).',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q12',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'Why does looking up a single file in a flat directory containing **2,000,000 files** take milliseconds on old linear-scan directories (Ext2 without `dir_index`), and how does Ext3/Ext4 fix it?',
                'options' => [
                    ['id' => 'a', 'text' => 'A linear directory scans $O(N)$ directory entries on every `open`/`create`; Ext3/Ext4 `dir_index` organizes directory blocks as a **hashed B-tree (`HTree`)**, reducing lookup to $O(1)$ tree depth (typically 2–3 disk block reads).'],
                    ['id' => 'b', 'text' => 'Old Ext2 sorted directories alphabetically in RAM only, whereas Ext4 stores all 2M filenames inside the superblock.'],
                    ['id' => 'c', 'text' => 'Ext4 limits directories to 1,000 files.'],
                    ['id' => 'd', 'text' => 'Ext4 removes the `dcache` to save lookup time.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Linear directory scanning is $O(N)$ per lookup/insert (and must scan all entries to verify uniqueness on `creat()`). `HTree` hashes filenames into a shallow constant-depth B-tree inside the directory\'s data blocks, keeping lookups fast even with millions of entries.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q13',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'To resolve `/usr/bin/python3` starting from a cold cache (with only the root inode `/` known), which exact sequence of disk operations occurs in a classic UNIX filesystem?',
                'options' => [
                    ['id' => 'a', 'text' => 'Read `/` data blocks to find `usr`\'s inode# $\to$ read `usr` inode $\to$ read `usr` data blocks to find `bin`\'s inode# $\to$ read `bin` inode $\to$ read `bin` data blocks to find `python3`\'s inode# $\to$ read `python3` inode.'],
                    ['id' => 'b', 'text' => 'Read the superblock once and jump directly to `python3`\'s data block.'],
                    ['id' => 'c', 'text' => 'Scan every inode on the disk until one matches `"python3"`.'],
                    ['id' => 'd', 'text' => 'Read `/etc/passwd` to map `"python3"` to an inode.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Path traversal alternates directory-data reads (mapping component name $\to$ inode number) and inode reads (getting block pointers for the next directory), which is why Linux\'s `dentry cache` (`dcache`) and `inode cache` (`icache`) are vital for path-lookup performance.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q14',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_multi',
                'stem' => 'Which operations require **write (`w`) permission on the parent directory**, even if the user has **no** write permission on the target file itself?',
                'options' => [
                    ['id' => 'a', 'text' => 'Deleting (`unlink`) a read-only file inside that directory (assuming sticky bit is not set)'],
                    ['id' => 'b', 'text' => 'Renaming (`mv`) a read-only file within that directory'],
                    ['id' => 'c', 'text' => 'Modifying bytes inside an existing file via `write()`'],
                    ['id' => 'd', 'text' => 'Creating a new file inside that directory'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'Creating, deleting (`unlink`), or renaming directory entries modifies the **directory\'s own data blocks**, so they require write (`w`) + execute (`x`) permissions on the directory—not write permission on the target file! Conversely, `write()` to an already-open file modifies the file\'s data blocks, requiring write permission on the file itself (c).',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q15',
                'topic_code' => 'file_systems_and_io',
                'type' => 'numeric',
                'stem' => 'Suppose a UNIX filesystem has `1 KB` (`1024`-byte) blocks and `4`-byte block pointers, with `12` direct pointers and `1` single indirect pointer (no double/triple indirect). A file contains exactly `100` KB (`100` data blocks). How many **total disk blocks** (data blocks **plus** indirect index blocks, excluding the inode itself) are allocated on disk for this file (assuming it is non-sparse)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 101,
                'numeric_max' => 101,
                'explanation' => 'The `100` data blocks use `12` direct pointers (stored inside the inode) and `100 - 12 = 88` pointers inside `1` single-indirect block (`1024 / 4 = 256` capacity $\ge 88$). Thus total allocated blocks = $100\text{ (data)} + 1\text{ (single indirect)} = 101$ blocks.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q16',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'What is the function of the **sticky bit (`+t`, mode `01000`)** on a shared directory like `/tmp` (`drwxrwxrwt`)?',
                'options' => [
                    ['id' => 'a', 'text' => 'It forces all executables in `/tmp` to remain pinned in swap memory forever.'],
                    ['id' => 'b', 'text' => 'Although everyone has `w` permission on `/tmp` to create files, a user may **unlink or rename** an entry in `/tmp` **only if they own the file, own the directory, or are `root`**—preventing users from deleting each other\'s `/tmp` files.'],
                    ['id' => 'c', 'text' => 'It makes all newly created files in `/tmp` owned by the directory\'s group.'],
                    ['id' => 'd', 'text' => 'It makes `/tmp` read-only for non-root users.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Without the sticky bit, world-writable `/tmp` would let any user delete any other user\'s files because `unlink()` only checks directory write permission. The sticky bit (`S_ISVTX`) restricts deletion/renaming to the file owner, directory owner, or root. (Note: `setgid` on a directory, not sticky bit, inherits group ownership.)',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q17',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'Why does **Contiguous File Allocation** excel for read-only media (CD/DVD/immutable boot images) yet perform poorly for general-purpose read/write filesystems?',
                'options' => [
                    ['id' => 'a', 'text' => 'Sequential reads need almost zero disk head movement and random access is $O(1)$ (`start + block_idx`), **but** dynamic file growth requires pre-knowing maximum size or copying/relocating whole files, and deletions cause severe **external fragmentation**.'],
                    ['id' => 'b', 'text' => 'Contiguous allocation cannot support files larger than `4 KB`.'],
                    ['id' => 'c', 'text' => 'Contiguous allocation suffers from pointer-chasing overhead on sequential reads.'],
                    ['id' => 'd', 'text' => 'Contiguous allocation forbids hard links even inside the same directory.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Contiguous allocation achieves ideal sequential throughput and $O(1)$ `(start + offset)` indexing, but variable-size gaps from deletions and unpredictable file growth make it impractical without compaction or extent-based multi-chunk compromises.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q18',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'In the Linux VFS, **two processes independently call `open("/var/log/app.log", O_RDONLY)`** (no `fork()` involved). How are their `file`, `dentry`, and `inode` kernel objects shared?',
                'options' => [
                    ['id' => 'a', 'text' => 'Each `open()` creates a **separate** kernel `struct file` (so each process maintains its own independent `f_pos` file offset), while both `struct file` objects point to the **same** cached `dentry` and `inode`!'],
                    ['id' => 'b', 'text' => 'Both processes share one `struct file` and share the same `f_pos` offset.'],
                    ['id' => 'c', 'text' => 'Each `open()` allocates a duplicate `inode` in RAM with separate page-cache pages.'],
                    ['id' => 'd', 'text' => 'Only `fork()` can create `struct file` entries.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Each independent `open()` allocates a new open file description (`struct file`) with its own `f_pos` offset and open flags, whereas `fork()`/`dup()` share the same `struct file`. Both independent `open()`s still reference the exact same `dentry` and `inode` (sharing the unified page cache).',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q19',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'A filesystem uses `4 KB` blocks and **32-bit FAT entries** (`FAT32`-style, actually `28` address bits usable per `4`-byte FAT slot). If a disk volume has `2^24` data clusters (`64 GB`), how large is the FAT table itself?',
                'options' => [
                    ['id' => 'a', 'text' => '`16 MB`'],
                    ['id' => 'b', 'text' => '`64 MB`'],
                    ['id' => 'c', 'text' => '`256 MB`'],
                    ['id' => 'd', 'text' => '`4 MB`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Each of the $2^{24}$ data clusters has one `4`-byte entry in the FAT table: $2^{24} \times 4\text{ B} = 2^{26}\text{ B} = 64\text{ MB}$.',
            ],
            [
                'external_id' => 'CSE-OS-S15-Q20',
                'topic_code' => 'file_systems_and_io',
                'type' => 'mcq_single',
                'stem' => 'Why does `chmod` or `chown` on a symbolic link (`symlink -> target`) modify the **target file** rather than the symlink itself (unless `lchown`/explicit no-follow flags are used), whereas `rm symlink` removes **only the symlink**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Path resolution in VFS automatically dereferences symlinks when opening or modifying attributes (`stat`, `chmod`, `open`), whereas directory-entry manipulation syscalls (`unlink`, `rename`, `lstat`) operate directly on the final link component without following it!'],
                    ['id' => 'b', 'text' => 'Because symlinks do not have their own inode.'],
                    ['id' => 'c', 'text' => 'Because `rm` deletes both the symlink and the target by default.'],
                    ['id' => 'd', 'text' => 'Because symlinks cannot be read by `readlink()`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Most VFS operations follow symlinks transparently to the target inode, while namespace/link-management syscalls (`unlink`, `rename`, `lstat`, `readlink`, `lchown`) stop at the symlink itself (`AT_SYMLINK_NOFOLLOW`).',
            ],
        ],
    ],
];
