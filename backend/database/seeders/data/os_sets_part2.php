<?php

return [
    [
        'set_number' => 6,
        'title' => 'Mutex, Monitors, Peterson & CAS Atomics',
        'focus_topic' => 'Memory fences, TAS/CAS/LL-SC, ABA problem & Mesa/Hoare monitors',
        'topic_code' => 'synchronisation_and_deadlocks',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S06-Q01',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Peterson\'s 2-process mutual exclusion algorithm (`flag[i] = true; turn = j; while (flag[j] && turn == j);`) is proven correct under Sequential Consistency, yet it **fails** on modern x86-64 (TSO) and ARM64 CPUs without memory barriers. Why?',
                'options' => [
                    ['id' => 'a', 'text' => 'Boolean writes are non-atomic on 64-bit processors.'],
                    ['id' => 'b', 'text' => 'Store-load reordering via per-core **store buffers** allows core 0\'s store to `flag[0]` (and `turn`) to sit buffered locally while core 0 speculatively loads stale `flag[1] == false` from its cache, letting both cores enter the CS simultaneously.'],
                    ['id' => 'c', 'text' => 'Cache coherence protocols (MESI) do not propagate `bool` variables across cores.'],
                    ['id' => 'd', 'text' => 'The `turn` variable overflows after two iterations.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Under Total Store Order (x86) and weaker ARM/POWER memory models, a core buffers stores in its local store buffer while forwarding later loads to different addresses ahead of older buffered stores. Without an `MFENCE`/`DMB` between `turn = j` and reading `flag[j]`, both cores can observe the other\'s `flag` as `false` and violate Mutual Exclusion.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q02',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Compare a naive **Test-And-Set (`TAS`)** spinlock (`while (TAS(&lock));`) against a **Test-and-Test-and-Set (`TTAS`)** spinlock (`while (lock == 1 || TAS(&lock));`) on a multi-core CPU with a write-invalidate MESI cache coherence protocol. Why does `TTAS` scale dramatically better while the lock is held?',
                'options' => [
                    ['id' => 'a', 'text' => '`TTAS` puts waiting threads to sleep in the kernel immediately.'],
                    ['id' => 'b', 'text' => 'In `TAS`, every spinner repeatedly executes an atomic write-invalidate transaction (`RFO`), thrashing the cache line across all cores; in `TTAS`, spinners read locally from their shared `S`-state cache line with zero interconnect traffic until the holder writes `lock = 0`.'],
                    ['id' => 'c', 'text' => '`TTAS` guarantees strict FIFO bounded waiting among all spinning cores.'],
                    ['id' => 'd', 'text' => '`TTAS` eliminates the thundering-herd burst of `TAS` calls when the holder unlocks.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Every `TAS` instruction is a read-modify-write that forces cache line ownership (`M` state), invalidating all other cores\' copies and saturating the coherence interconnect even while the lock stays `1`. `TTAS` spins on a local read-only copy (`S` state) until the lock is released (though note it still has a thundering-herd invalidation spike at release and no FIFO guarantee, which ticket/MCS locks solve).',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q03',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider a lock-free stack using **Compare-And-Swap (`CAS(&top, expected_node, expected_node->next)`)** in `pop()`:\n1. Thread $T_1$ reads `top = A` and `A->next = B`, then is preempted right before `CAS(&top, A, B)`.\n2. Thread $T_2$ pops `A`, pops `B`, frees `B`, reuses `A` (re-allocating node `A` at the same address and pushing `A` back with `A->next = C`).\n3. $T_1$ resumes and executes `CAS(&top, A, B)`.\n\nWhat failure occurs?',
                'options' => [
                    ['id' => 'a', 'text' => '`CAS` fails harmlessly and $T_1$ retries cleanly.'],
                    ['id' => 'b', 'text' => 'The **ABA problem**: `CAS` sees `top == A` and succeeds, silently corrupting `top` to point to the freed node `B` (and losing `C`).'],
                    ['id' => 'c', 'text' => 'Deadlock occurs inside the `CAS` hardware instruction.'],
                    ['id' => 'd', 'text' => 'Mutual exclusion fails on the `free(B)` call only.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Pointer-only `CAS` checks value equality (`top == A`), not whether `top` changed from `A` to `B` and back to `A` in between. Thus $T_1$\'s `CAS` succeeds and swings `top` to dangling pointer `B`. Standard fixes include tagged/versioned pointers (double-width `CAS` with a monotonic counter), hazard pointers, or LL/SC.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q04',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why does hardware **Load-Linked / Store-Conditional (`LL/SC`)** (as on ARM/RISC-V/MIPS) naturally avoid the **ABA problem** without needing a separate version tag?',
                'options' => [
                    ['id' => 'a', 'text' => '`LL` locks the entire RAM bus until `SC` completes.'],
                    ['id' => 'b', 'text' => '`SC` succeeds **only if** no other core (or context switch/exception on the local core) has written to the reservation granule since `LL` executed—even if the written value restored the original bit pattern.'],
                    ['id' => 'c', 'text' => '`SC` compares both the value and a 128-bit cryptographic hash of the heap.'],
                    ['id' => 'd', 'text' => '`LL/SC` disables interrupts automatically between `LL` and `SC`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Unlike `CAS`, which inspects only the final value, `LL/SC` tracks coherence invalidations/writes to the monitored cache line (reservation set). Any intervening modification to `top` clears the reservation, causing `SC` to fail even if `top` returns to `A`.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q05',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a **Mesa-style monitor** (such as Java `synchronized`/`wait()` or POSIX `pthread_cond_wait()`), why must a waiting thread always check the condition in a **`while` loop** (`while (!cond) wait(cv, m);`) instead of an **`if` statement** (`if (!cond) wait(cv, m);`)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because under Mesa semantics, `signal(cv)` only moves a waiter to the Ready queue without immediately transferring the monitor lock; another thread can acquire the lock first and falsify `cond` before the awakened waiter runs (and OSes also permit spurious wakeups).'],
                    ['id' => 'b', 'text' => 'Because `wait(cv, m)` does not release mutex `m` unless placed in a `while` loop.'],
                    ['id' => 'c', 'text' => 'Because Hoare monitors require `while` loops while Mesa monitors do not.'],
                    ['id' => 'd', 'text' => 'Because `signal(cv)` broadcasts to all threads and resets `cond` to false.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In Mesa monitors ("signal and continue"), the signaling thread retains the monitor lock until it exits, and the awakened waiter must re-compete for the lock on the entry queue. By the time it re-acquires the lock, another thread may have consumed the condition (plus POSIX allows spurious wakeups), so `while (!cond)` is mandatory.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q06',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Contrast **Hoare monitor semantics** ("signal and wait") with **Mesa monitor semantics** ("signal and continue"). Which statement accurately describes Hoare semantics?',
                'options' => [
                    ['id' => 'a', 'text' => 'The signaler immediately suspends (yielding the monitor lock directly to the awakened waiter), so the waiter runs immediately with the signaled invariant guaranteed intact (`if (!cond)` suffices).'],
                    ['id' => 'b', 'text' => 'The signaler continues executing inside the monitor until it returns, while the waiter goes to the OS ready queue.'],
                    ['id' => 'c', 'text' => 'Condition variables maintain a persistent integer counter like counting semaphores.'],
                    ['id' => 'd', 'text' => 'No mutex is needed in a Hoare monitor.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In Hoare\'s original monitor definition, `c.signal()` immediately transfers execution and exclusive monitor ownership to the waiting thread (pushing the signaler onto an urgent queue). Because no thread can intervene before the waiter runs, the condition holds upon wakeup, making `if` safe—at the cost of two extra context switches per signal.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q07',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following synchronization primitives guarantee **FIFO Bounded Waiting** (preventing starvation under heavy multi-core contention)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Ticket spinlock implemented with atomic `fetch_and_add`'],
                    ['id' => 'b', 'text' => 'MCS queue spinlock (per-waiter local spin node)'],
                    ['id' => 'c', 'text' => 'Naive `test_and_set` spinlock'],
                    ['id' => 'd', 'text' => 'CAS-loop spinlock without backoff or queue'],
                ],
                'correct' => ['a', 'b'],
                'explanation' => 'A ticket spinlock assigns each arriver a strictly increasing ticket via `fetch_and_add` and serves `now_serving` in FIFO order, guaranteeing bounded waiting. An MCS lock links waiters into an explicit FIFO queue where each core spins on its own local cache line. Naive TAS and CAS spinlocks allow arbitrary overtaking and starvation.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q08',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A developer writes a consumer-producer pair using a mutex `m` and condition variable `cv`, but omits locking `m` around the producer\'s update and signal:
```c
// Consumer:                 // Producer (BUGGY):
pthread_mutex_lock(&m);      ready = 1;
while (!ready)               pthread_cond_signal(&cv);
    pthread_cond_wait(&cv, &m);
pthread_mutex_unlock(&m);
```
What classic concurrency failure can occur?',
                'options' => [
                    ['id' => 'a', 'text' => '**Lost wakeup**: Consumer checks `!ready` (true), gets preempted right before `pthread_cond_wait(&cv, &m)` sleeps; Producer sets `ready = 1` and calls `pthread_cond_signal(&cv)` into an empty wait queue; Consumer then enters `pthread_cond_wait` and sleeps forever.'],
                    ['id' => 'b', 'text' => 'Consumer wakes up twice for a single signal.'],
                    ['id' => 'c', 'text' => '`pthread_cond_signal(&cv)` blocks until Consumer unlocks `m`.'],
                    ['id' => 'd', 'text' => 'Mutex `m` is permanently corrupted by `ready = 1`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Unlike semaphores, condition variables have no memory of past signals. Because the producer mutated `ready` and signaled `cv` without holding `m`, the producer can interleave between the consumer\'s `while (!ready)` test and the atomic unlock+sleep inside `pthread_cond_wait()`, causing the wakeup signal to be lost permanently.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q09',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A **Ticket Spinlock** uses `next_ticket` (initialized to `0`) and `now_serving` (initialized to `0`). Suppose 8 cores contend simultaneously: Cores 0–7 execute `my_ticket = fetch_and_add(&next_ticket, 1)` and receive tickets `0` through `7` in some order, and each holder spends `15 µs` in the critical section (plus `0 µs` release overhead). If Core 3 received ticket `5`, how many **µs** does Core 3 wait after `my_ticket` is obtained (at $t = 0$) until it enters the critical section?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 75,
                'numeric_max' => 75,
                'explanation' => 'Ticket `0` enters immediately at $t=0$ and finishes at $15\ \mu\text{s}$; tickets `1, 2, 3, 4` must each run for $15\ \mu\text{s}$ before `now_serving` reaches `5`. Thus Core 3 (ticket `5`) waits $5 \times 15 = 75\ \mu\text{s}$.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q10',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider implementing `fetch_and_add(int *ptr, int delta)` using a **CAS loop** (`do { old = *ptr; } while (!CAS(ptr, old, old + delta));`). Is this implementation **lock-free** and **wait-free**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both lock-free and wait-free'],
                    ['id' => 'b', 'text' => '**Lock-free** (at least one thread makes progress in finite steps), but **NOT wait-free** (an individual thread can starve indefinitely if other threads continually win the `CAS` and change `*ptr`).'],
                    ['id' => 'c', 'text' => 'Wait-free, but not lock-free'],
                    ['id' => 'd', 'text' => 'Neither lock-free nor wait-free because a thread holding the cache line could be preempted'],
                ],
                'correct' => ['b'],
                'explanation' => 'A `CAS` failure for thread $T_1$ only happens when *another* thread successfully modified `*ptr`, meaning global system progress occurred—so the loop is **lock-free**. However, $T_1$ has no upper bound on retries if other threads keep succeeding, so it is **not wait-free** (unlike a hardware `LOCK XADD` instruction).',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q11',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why does a monitor\'s **condition variable** NOT have an integer counter like a semaphore, and what happens if `signal(cv)` is called when zero threads are waiting on `cv`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Condition variables are stateless wakeup mechanisms tied to an explicit boolean/state predicate protected by the monitor\'s mutex; a `signal(cv)` with no waiters is a no-op (not remembered for future `wait` calls).'],
                    ['id' => 'b', 'text' => 'Condition variables store `-1` when signaled with no waiters and cause the next `wait()` to return `EINVAL`.'],
                    ['id' => 'c', 'text' => 'Condition variables buffer up to `PIPE_BUF` signals before dropping them.'],
                    ['id' => 'd', 'text' => '`signal(cv)` blocks until a thread calls `wait(cv)`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Unlike semaphores (which accumulate permits in a counter), a condition variable only represents a queue of threads waiting for a state predicate protected by the monitor mutex to change. Signaling an empty CV does nothing.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q12',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'What is the advantage of an **MCS (Mellor-Crummey & Scott) queue lock** over a **Ticket spinlock** on a 64-core NUMA server?',
                'options' => [
                    ['id' => 'a', 'text' => 'In a Ticket spinlock, all 64 waiting cores still poll the single shared `now_serving` cache line (causing 64 invalidations every time `now_serving++` executes), whereas in an MCS lock each waiting core spins on its own **private queue node** in local cache, creating $O(1)$ remote cache invalidations per unlock.'],
                    ['id' => 'b', 'text' => 'MCS locks require zero atomic instructions on acquisition.'],
                    ['id' => 'c', 'text' => 'Ticket locks cannot guarantee FIFO order, whereas MCS locks can.'],
                    ['id' => 'd', 'text' => 'MCS locks automatically yield to the OS scheduler when contended.'],
                ],
                'correct' => ['a'],
                'explanation' => 'While a Ticket spinlock prevents starvation via FIFO tickets, every unlock writes to `now_serving`, invalidating that shared line across all spinning cores ($O(N)$ interconnect messages). MCS eliminates this shared-line broadcast by having each waiter spin on a flag inside its own per-thread `qnode`, so unlock updates only the successor\'s node ($O(1)$ coherence traffic).',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q13',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Which flaw affects a **recursive (re-entrant) mutex** if used blindly with `pthread_cond_wait(&cv, &recursive_mutex)`?',
                'options' => [
                    ['id' => 'a', 'text' => 'If a thread locked the recursive mutex twice before calling `pthread_cond_wait`, `cond_wait` only decrements the recursion count by 1 (leaving the lock still held by the sleeping thread!), causing guaranteed deadlock with any signaler trying to acquire the mutex.'],
                    ['id' => 'b', 'text' => 'Recursive mutexes cannot be locked by multiple functions on the same stack.'],
                    ['id' => 'c', 'text' => 'Recursive mutexes disable priority inheritance.'],
                    ['id' => 'd', 'text' => 'Recursive mutexes automatically convert `cond_wait` into `cond_broadcast`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'POSIX explicitly warns against pairing recursive mutexes with condition variables: `pthread_cond_wait()` typically unlocks only one lock level (or behaves undefinedly), leaving the sleeping thread still owning the mutex so no producer/signaler can ever enter the critical section to satisfy the predicate.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q14',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Using an atomic `test_and_set(bool *target)` primitive and a shared `bool waiting[n]` array (`n = 6` processes), a bounded-waiting mutual exclusion algorithm unlocks the CS by scanning `j = (i + 1) % n` cyclically until it finds a waiting process `j` with `waiting[j] == true` and sets `waiting[j] = false` (passing the lock directly without clearing `lock`). In the **worst case**, after process $P_0$ sets `waiting[0] = true` and requests entry, how many **other** processes can enter the CS before $P_0$ is granted entry?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 5,
                'numeric_max' => 5,
                'explanation' => 'In the classic Silberschatz bounded-waiting `test_and_set` protocol, the exiting process scans cyclically $(i+1) \bmod n, (i+2) \bmod n, \dots$ and hands entry to the first `waiting[j] == true` it encounters. Thus each waiting process can be passed over at most once by every other process in the cycle, giving a strict upper bound of $n - 1 = 6 - 1 = 5$ other CS entries.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q15',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Suppose two threads share `int x = 0, y = 0;` and execute on a CPU with relaxed memory ordering (where independent loads/stores may reorder unless ordered by acquire-release or sequentially consistent atomics):\n- Thread 1: `x = 1; r1 = y;`\n- Thread 2: `y = 1; r2 = x;`\n\nWhich outcomes `(r1, r2)` are **possible** if `x` and `y` are plain non-atomic variables (or `memory_order_relaxed` atomics)?',
                'options' => [
                    ['id' => 'a', 'text' => '`(0, 1)`'],
                    ['id' => 'b', 'text' => '`(1, 0)`'],
                    ['id' => 'c', 'text' => '`(1, 1)`'],
                    ['id' => 'd', 'text' => '`(0, 0)`'],
                ],
                'correct' => ['a', 'b', 'c', 'd'],
                'explanation' => 'Under sequential consistency, `(0, 1)`, `(1, 0)`, and `(1, 1)` are possible, while `(0, 0)` is impossible. However, with store-load reordering (even on x86 TSO) or `memory_order_relaxed`, each thread\'s load can execute ahead of its own store, making `(0, 0)` completely legal as well!',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q16',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'What is the key behavioral difference between a **mutex** and a **binary semaphore** regarding **ownership**?',
                'options' => [
                    ['id' => 'a', 'text' => 'A mutex has strict thread ownership (only the thread that locked it may unlock it, enabling Priority Inheritance), whereas a binary semaphore has no ownership (any thread/ISR can call `signal(S)` to release a thread waiting on `wait(S)`).'],
                    ['id' => 'b', 'text' => 'A binary semaphore enforces ownership in hardware, whereas a mutex does not.'],
                    ['id' => 'c', 'text' => 'A mutex can be initialized to `5`, whereas a binary semaphore can only be `0` or `1`.'],
                    ['id' => 'd', 'text' => 'Binary semaphores cannot be used across threads of the same process.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Mutex ownership means the kernel/library knows *which* thread holds the lock—essential for priority inheritance (`PIP`) and error-checking (`EPERM` on foreign unlock). Semaphores are signaling counters without ownership: e.g., an interrupt handler or producer thread routinely calls `signal()` on a semaphore waited on by a consumer.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q17',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider a spinlock loop that calls `sched_yield()` on each failed attempt (`while (TAS(&lock)) sched_yield();`) on a single-core system with **strict static real-time priorities** (`SCHED_FIFO`). Suppose high-priority thread $H$ tries to acquire `lock` currently held by low-priority thread $L$. What happens?',
                'options' => [
                    ['id' => 'a', 'text' => '$H$ yields cleanly to $L$, $L$ unlocks, and $H$ proceeds.'],
                    ['id' => 'b', 'text' => '**Livelock / Deadlock**: `sched_yield()` only yields among threads of equal or higher priority; since $H$ is the highest-priority runnable thread, the scheduler immediately re-dispatches $H$ in an infinite loop, starving $L$ forever.'],
                    ['id' => 'c', 'text' => '`sched_yield()` elevates $L$\'s priority to match $H$.'],
                    ['id' => 'd', 'text' => 'The kernel terminates $H$ with `SIGXCPU`.'],
                ],
                'correct' => ['b'],
                'explanation' => '`sched_yield()` places the calling thread at the end of its *own* priority queue. Because $H$ still has strictly higher static priority than $L$, the real-time scheduler selects $H$ again immediately, preventing $L$ from ever running to release `lock`.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q18',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In implementing a **Read-Write Lock (`rwlock`)** using a **single-word atomic integer** (e.g., `state`: `0` = unlocked, `>0` = reader count, `-1` = writer holding lock), why can a naive `CAS` reader acquisition starve writers forever?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because as long as `state >= 0`, incoming readers increment `state` via `CAS` even if a writer is already waiting, keeping `state > 0` continuously while overlapping readers arrive.'],
                    ['id' => 'b', 'text' => 'Because `CAS` cannot decrement an integer atomically.'],
                    ['id' => 'c', 'text' => 'Because writers must acquire `state` once per reader.'],
                    ['id' => 'd', 'text' => 'Because `state = -1` overflows to `+1` on 64-bit CPUs.'],
                ],
                'correct' => ['a'],
                'explanation' => 'If readers only check `state >= 0` without checking a `writer_waiting` bit/flag, overlapping read sections keep `state > 0` permanently and starve waiting writers. Production `rwlock`s reserve a bit (e.g., `WRITER_WAITING`) to block new readers once a writer queues.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q19',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Two processes $P_0$ and $P_1$ use Peterson\'s algorithm on a sequentially consistent machine (`flag[0]=flag[1]=false; turn=0;`). Suppose both enter `enter_cs(i)` concurrently: $P_0$ sets `flag[0]=true`, $P_1$ sets `flag[1]=true`, $P_0$ sets `turn=1`, $P_1$ sets `turn=0`. At this exact instant, how many processes can pass the `while (flag[1-i] && turn == 1-i);` spin loop?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 1,
                'numeric_max' => 1,
                'explanation' => 'The final write to `turn` was `turn = 0` by $P_1$. Therefore:
- For $P_0$ ($i=0, 1-i=1$): `flag[1] == true`, `turn == 0 != 1`, so the loop condition is `false` $\implies$ **$P_0$ enters**!
- For $P_1$ ($i=1, 1-i=0$): `flag[0] == true` AND `turn == 0`, so $P_1$ spins until $P_0$ exits and clears `flag[0] = false`.
Exactly $1$ process passes.',
            ],
            [
                'external_id' => 'CSE-OS-S06-Q20',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'What is a **Sequence Lock (`seqlock`)** in the Linux kernel, and what crucial constraint does it impose on **readers**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Writers increment a sequence counter (odd = write in progress, even = idle) without blocking on readers; readers read the counter before and after reading the data and **retry** if the counter was odd or changed—so readers must never dereference pointers that a writer might free or mutate into invalid memory during a torn read.'],
                    ['id' => 'b', 'text' => 'Readers acquire an exclusive spinlock while writers proceed lock-free.'],
                    ['id' => 'c', 'text' => 'It is identical to a readers-preference `rwlock` except using semaphores.'],
                    ['id' => 'd', 'text' => 'Readers sleep on a wait queue whenever the sequence number is even.'],
                ],
                'correct' => ['a'],
                'explanation' => 'A `seqlock` prioritizes writers (like kernel `jiffies_64`/timekeeping updates): writers never wait for readers. Readers execute an optimistic lockless read bounded by sequence-number checks (retrying on odd or mismatched sequence numbers). Because a reader may see transiently inconsistent bytes before detecting the mismatch and retrying, `seqlock`-protected data must be flat value structs (no pointers that could be freed/corrupted mid-read).',
            ],
        ],
    ],
    [
        'set_number' => 7,
        'title' => 'Classic Sync Problems, Readers-Writers & Barriers',
        'focus_topic' => 'Bounded buffer, RW fairness, Dining Philosophers, barriers & RCU',
        'topic_code' => 'synchronisation_and_deadlocks',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S07-Q01',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the classic **Bounded-Buffer Producer-Consumer** problem using semaphores `mutex = 1`, `empty = N`, `full = 0`, what happens if a producer swaps its `wait` calls to:
```c
wait(mutex);
wait(empty);
/* insert item */
signal(mutex);
signal(full);
```
while the consumer still executes `wait(full); wait(mutex); ... signal(mutex); signal(empty);`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Buffer overflow occurs when `full == N`.'],
                    ['id' => 'b', 'text' => '**Deadlock**: if the buffer becomes full (`empty == 0`), a producer acquires `mutex` and then blocks on `wait(empty)`, preventing any consumer from ever acquiring `mutex` to remove an item and call `signal(empty)`.'],
                    ['id' => 'c', 'text' => 'Mutual exclusion fails on the buffer indices.'],
                    ['id' => 'd', 'text' => 'No bug occurs as long as `signal` order stays the same.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Always acquire the resource-counting semaphore (`empty` or `full`) **before** acquiring the mutual-exclusion semaphore (`mutex`). Holding `mutex` while blocking on `wait(empty)` when the buffer is full creates a classic Hold-and-Wait deadlock with every consumer waiting on `wait(mutex)`.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q02',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **First Readers-Writers Problem** (readers-preference, using `rw_mutex = 1`, `mutex = 1`, `read_count = 0`):
```c
// Reader:
wait(mutex);
read_count++;
if (read_count == 1) wait(rw_mutex);
signal(mutex);
/* read */
wait(mutex);
read_count--;
if (read_count == 0) signal(rw_mutex);
signal(mutex);
```
What is the major liveness flaw of this solution?',
                'options' => [
                    ['id' => 'a', 'text' => 'Two writers can enter concurrently when `read_count == 0`.'],
                    ['id' => 'b', 'text' => '**Writer starvation**: if a continuous stream of overlapping readers arrives so `read_count` never drops back to `0`, a waiting writer blocked on `wait(rw_mutex)` will starve indefinitely.'],
                    ['id' => 'c', 'text' => 'Deadlock occurs immediately when two readers arrive simultaneously.'],
                    ['id' => 'd', 'text' => 'Readers cannot read concurrently.'],
                ],
                'correct' => ['b'],
                'explanation' => 'In the First Readers-Writers solution, only the *first* reader acquires `rw_mutex` and only the *last* reader releases it. As long as at least one reader is active, newly arriving readers enter without touching `rw_mutex`, allowing them to cut ahead of a waiting writer forever.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q03',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'How does adding a single **turnstile** semaphore (`turnstile = 1`) cleanly solve **both** reader starvation and writer starvation in the **Third (Fair) Readers-Writers** solution?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both readers and writers must pass `wait(turnstile); signal(turnstile);` (readers only pass through at entry, whereas a writer holds `turnstile` across its entire write or acquires it before `wait(rw_mutex)` and releases it after), blocking new readers behind a queued writer until the writer gets its turn.'],
                    ['id' => 'b', 'text' => 'Readers hold `turnstile` for the entire duration of reading, serializing all readers.'],
                    ['id' => 'c', 'text' => 'Writers skip `turnstile` and preempt active readers mid-read.'],
                    ['id' => 'd', 'text' => '`turnstile` replaces `mutex` around `read_count`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'A writer executes `wait(turnstile); wait(rw_mutex); ... signal(turnstile); signal(rw_mutex);`, while each reader executes `wait(turnstile); signal(turnstile);` before updating `read_count`. When no writer is queued, readers pass the turnstile immediately and run concurrently. Once a writer arrives and grabs `turnstile` (then waits on `rw_mutex` for current readers to finish), subsequent readers queue behind the writer on `turnstile`, guaranteeing FIFO fairness.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q04',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'For $N = 5$ **Dining Philosophers** ($P_0 \dots P_4$) sitting at a round table with chopsticks `chop[0..4]`, which modifications **provably prevent deadlock**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Allow at most $N - 1 = 4$ philosophers to sit at the table simultaneously (via a counting semaphore `footman = 4`).'],
                    ['id' => 'b', 'text' => 'Require every philosopher to pick up their **lower-numbered** chopstick first, then their **higher-numbered** chopstick ($P_4$ picks `chop[0]` then `chop[4]`).'],
                    ['id' => 'c', 'text' => 'Make even-indexed philosophers pick left-then-right and odd-indexed philosophers pick right-then-left.'],
                    ['id' => 'd', 'text' => 'Require every philosopher to pick up their left chopstick first and wait indefinitely for their right chopstick whenever all 5 are hungry.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Options (a) breaks Hold-and-Wait / ensures by the Pigeonhole Principle that at least one of 4 seated philosophers gets 2 chopsticks; (b) and (c) impose a global acyclic ordering on chopstick acquisition, breaking Circular Wait. Option (d) is the classic unmitigated Dining Philosophers setup that deadlocks when all 5 grab their left chopstick simultaneously.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q05',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why does a **naive** reusable $N$-thread barrier fail if implemented with only a single `turnstile` semaphore (initialized to `0`) and shared `count = 0` (`mutex = 1`)?
```c
wait(mutex);
count++;
if (count == N) { signal(turnstile); } // wakes 1, each wakes next
signal(mutex);
wait(turnstile);
signal(turnstile);
```
What goes wrong when the threads loop back and enter the **second** iteration of this barrier?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because `count` was never reset to `0`, and `turnstile` remains at `1` after the $N$-th thread executes `signal(turnstile)` at exit—allowing fast threads to race through the second barrier alone before slower threads leave the first!'],
                    ['id' => 'b', 'text' => 'It deadlocks on the very first iteration because `turnstile` is `0`.'],
                    ['id' => 'c', 'text' => '`count == N` can never become true because of `mutex`.'],
                    ['id' => 'd', 'text' => 'Two threads can never pass `wait(turnstile)` on the first iteration.'],
                ],
                'correct' => ['a'],
                'explanation' => 'After all $N$ threads pass `wait(turnstile); signal(turnstile);` in round 1, `turnstile` is left at value `1` (loaded). If the $N$-th thread resets `count = 0`, a fast thread can loop around to round 2 and pass the already-open `turnstile` without waiting for stragglers. A **two-phase (two-turnstile) barrier** solves this cleanly by locking `turnstile2` on entry and `turnstile1` on exit.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q06',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'In a **two-phase reusable barrier** for $N = 6$ threads using `mutex = 1`, `turnstile1 = 0`, and `turnstile2 = 1`:
- Phase 1: `wait(mutex); count++; if (count == N) { wait(turnstile2); signal(turnstile1); } signal(mutex); wait(turnstile1); signal(turnstile1);`
- Phase 2: `wait(mutex); count--; if (count == 0) { wait(turnstile1); signal(turnstile2); } signal(mutex); wait(turnstile2); signal(turnstile2);`

Suppose all 6 threads complete Phase 1 and Phase 2 of Round 1 cleanly. At the instant all 6 threads finish Phase 2, what is the integer value of `turnstile1 + turnstile2`?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 1,
                'numeric_max' => 1,
                'explanation' => 'At the end of Phase 1, `turnstile1` is `1` and `turnstile2` is `0`. During Phase 2, the last ($6$-th) thread to decrement `count` to `0` executes `wait(turnstile1)` (`1 -> 0`) and `signal(turnstile2)` (`0 -> 1`). Then all 6 threads pass `wait(turnstile2); signal(turnstile2);`, leaving `turnstile1 = 0` and `turnstile2 = 1`. Thus `turnstile1 + turnstile2 = 0 + 1 = 1`.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q07',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **Sleeping Barber Problem** (1 barber, $K$ waiting-room chairs, `customers = 0`, `barber = 0`, `mutex = 1`, `waiting = 0`), an arriving customer executes `wait(mutex); if (waiting < K) { waiting++; signal(customers); signal(mutex); wait(barber); ... } else { signal(mutex); }`. Why must the customer acquire `mutex` before evaluating `if (waiting < K)`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because `signal(customers)` automatically decrements `waiting` unless `mutex` is locked.'],
                    ['id' => 'b', 'text' => 'Without `mutex` protecting the check-then-increment `if (waiting < K) waiting++`, two simultaneous customers could both observe `waiting == K - 1` and both enter, exceeding the $K$ waiting chairs (TOCTOU race condition).'],
                    ['id' => 'c', 'text' => 'Because `barber` is a binary semaphore that must never reach `2`.'],
                    ['id' => 'd', 'text' => 'Because the barber sleeps forever unless `K` customers arrive simultaneously.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Reading `waiting < K` and incrementing `waiting++` is a classic check-then-act critical section. Without `mutex`, $K+1$ or more customers could pass the `waiting < K` guard concurrently before any of them updates `waiting`.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q08',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **H2O Molecule Barrier** problem, multiple Hydrogen (`H`) threads and Oxygen (`O`) threads arrive asynchronously, and must bond in groups of exactly `2 H + 1 O` before any of the 3 leaves `bond()`. Using a mutex `m` and two semaphores `h_queue = 0, o_queue = 0` plus counters `hydrogen = 0, oxygen = 0`: when an `O` thread arrives and sees `hydrogen >= 2`, it decrements `hydrogen -= 2`, signals `h_queue` twice, and does NOT increment `oxygen` (proceeding directly to `bond()`). What must an `H` thread do upon arrival if after `hydrogen++` it sees `hydrogen >= 2` and `oxygen >= 1`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Wait for a second `O` thread before waking anyone.'],
                    ['id' => 'b', 'text' => 'Decrement `hydrogen -= 2` and `oxygen -= 1`, signal `h_queue` twice and `o_queue` once, release `m`, then wait on `h_queue` (or pass directly if it only signals once for its partner) and wait on the 3-thread barrier before exiting.'],
                    ['id' => 'c', 'text' => 'Signal `o_queue` twice and exit without bonding.'],
                    ['id' => 'd', 'text' => 'Release `m` first and then inspect `oxygen` outside the lock.'],
                ],
                'correct' => ['b'],
                'explanation' => 'When an arriving `H` brings `hydrogen` to `2` while `oxygen >= 1`, a complete H2O triple is ready! Under `mutex m`, it claims `hydrogen -= 2; oxygen -= 1`, releases two `H` permits (`signal(h_queue)` twice) and one `O` permit (`signal(o_queue)` once), unlocks `m`, passes `wait(h_queue)`, calls `bond()`, and synchronizes on a 3-thread barrier so the next molecule\'s threads cannot mix with the current one.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q09',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **Cigarette Smokers Problem** (Parnas), an agent holds infinite tobacco (`T`), paper (`P`), and matches (`M`), wakes up, and signals **two** of three semaphores (`tobacco`, `paper`, `match`) at random. Why is it impossible to solve this cleanly with only the three smokers directly calling `wait(tobacco); wait(paper);` etc. without helper "pusher" threads (assuming the agent code cannot be modified)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because if the agent puts `T` and `P` on the table (`signal(tobacco); signal(paper)`), the tobacco-holder smoker (who needs `P + M`) might grab `P` first (`wait(paper)`), leaving `T` unconsumed and blocking the match-holder smoker who needed `T + P` — causing **deadlock**.'],
                    ['id' => 'b', 'text' => 'Because `signal()` cannot wake two different threads.'],
                    ['id' => 'c', 'text' => 'Because smokers cannot share an `agent_sem` semaphore.'],
                    ['id' => 'd', 'text' => 'Because three binary semaphores require 4 CPUs.'],
                ],
                'correct' => ['a'],
                'explanation' => 'A smoker cannot atomically wait on *both* missing ingredients simultaneously when the agent signals two separate ingredient semaphores. Grabbing one ingredient greedily deadlocks the smoker who actually owns the third ingredient. Pusher threads solve this by safely recording ingredient availability flags under a mutex and waking only the exact matching smoker.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q10',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why does **Read-Copy-Update (RCU)** in the Linux kernel achieve **zero-overhead, wait-free** reads for read-mostly linked lists compared to a traditional `rwlock`?',
                'options' => [
                    ['id' => 'a', 'text' => 'RCU readers execute **no atomic writes or locks** (only `rcu_read_lock()` disabling preemption locally); writers publish a new copy via an atomic pointer swap, then wait for a **grace period** (`synchronize_rcu()`) until every CPU passes a quiescent state before freeing the old version.'],
                    ['id' => 'b', 'text' => 'RCU blocks writers forever until zero readers exist in the system.'],
                    ['id' => 'c', 'text' => 'RCU duplicates the entire kernel address space per reader.'],
                    ['id' => 'd', 'text' => 'RCU uses hardware transactional memory exclusively.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Even an uncontended `rwlock` forces every reader to perform atomic increments/decrements on a shared cache line, causing massive cache coherence ping-pong across cores. RCU readers perform zero shared writes (`rcu_read_lock()` simply disables kernel preemption), while writers use publish-subscribe pointer updates and defer reclamation until after all pre-existing RCU read-side critical sections complete (a grace period).',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q11',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A circular bounded buffer of capacity `8` slots is shared by 2 producers and 2 consumers using semaphores `mutex = 1`, `empty = 8`, `full = 0`. Initially `in = 0, out = 0`. After `19` successful `produce()` operations and `14` successful `consume()` operations have completed (and no thread is currently in the critical section), what is the value of `empty + full`?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 8,
                'numeric_max' => 8,
                'explanation' => 'Every `produce` does `wait(empty)` (`empty--`) and `signal(full)` (`full++`), while every `consume` does `wait(full)` (`full--`) and `signal(empty)` (`empty++`). Thus `empty + full` is a strict invariant equal to the buffer capacity `8` (`empty = 8 - 19 + 14 = 3`, `full = 0 + 19 - 14 = 5`, sum `3 + 5 = 8`).',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q12',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose in a **Single-Producer / Single-Consumer (SPSC)** ring buffer of size $N$, we eliminate all locks and semaphores by having only the Producer write `head` and only the Consumer write `tail` (with `head == tail` meaning empty, `(head + 1) % N == tail` meaning full). On a weakly ordered CPU (ARM64), what subtle bug occurs if `head` is updated with a plain store instead of a **release store** (and read by the Consumer without an **acquire load**)?',
                'options' => [
                    ['id' => 'a', 'text' => 'The Consumer may observe the updated `head` index **before** the Producer\'s data write into `buffer[old_head]` is visible in the Consumer\'s cache, reading stale/garbage slot contents.'],
                    ['id' => 'b', 'text' => '`head` and `tail` will overflow simultaneously.'],
                    ['id' => 'c', 'text' => 'The ring buffer becomes twice as small.'],
                    ['id' => 'd', 'text' => 'Deadlock occurs immediately when `head == 0`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Lock-free SPSC queues rely on message-passing ordering: Producer writes `buffer[head] = item`, then publishes `head = (head + 1) % N` with `store_release`. Consumer reads `head` with `load_acquire` before reading `buffer[tail]`. Without release/acquire ordering, the CPU or compiler may reorder the `head` update ahead of `buffer[head] = item`, causing the consumer to read uninitialized data.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q13',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider the **Chandy-Misra** solution to the Dining Philosophers problem using dirty/clean forks on an undirected contention graph. How does it guarantee **starvation freedom** (unlike naive odd-even chopstick ordering under asymmetric speeds)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Forks start dirty and become clean when handed over upon request; a philosopher only keeps a fork when asked if it is **clean** (meaning they have not eaten with it yet), and always yields a **dirty** fork—forming an acyclic precedence DAG where every hungry philosopher eventually holds clean forks and eats.'],
                    ['id' => 'b', 'text' => 'It uses a centralized server that kills fast philosophers.'],
                    ['id' => 'c', 'text' => 'It forbids adjacent philosophers from ever requesting forks in the same second.'],
                    ['id' => 'd', 'text' => 'It replaces forks with shared read-only memory.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In Chandy-Misra, directing fork arrows from clean-holder/requester ensures the dependency graph is always a DAG (acyclic, hence deadlock-free). Because a philosopher turns all used forks dirty after eating and must yield dirty forks to hungry neighbors, any node at a sink eventually obtains all forks and eats—making it both deadlock-free and starvation-free.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q14',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following statements about **Barriers** in parallel computing are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'A **sense-reversing centralized barrier** allows safe reuse across iterations using a single shared counter and a thread-local boolean `local_sense` (toggled per barrier call) without needing two turnstiles.'],
                    ['id' => 'b', 'text' => 'On a 1024-core system, a naive centralized spinning barrier suffers severe memory-contention scaling bottlenecks compared to a **combining-tree** or **dissemination barrier**.'],
                    ['id' => 'c', 'text' => 'In a barrier of $N$ threads, the $(N-1)$-th arriving thread can safely proceed past the barrier before the $N$-th thread arrives as long as it uses `CAS`.'],
                    ['id' => 'd', 'text' => 'A **dissemination barrier** for $N$ threads completes in $\lceil \log_2 N \rceil$ synchronization rounds with point-to-point flags and no shared counter contention.'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'A sense-reversing barrier flips a global `sense` flag when the last thread arrives, while each thread spins on `sense != local_sense`, safely separating consecutive epochs. Centralized counters contend on one cache line across 1024 cores, whereas combining-tree and Hensgen-Finkel-Manber dissemination barriers scale logarithmically ($\lceil \log_2 N \rceil$ rounds). Statement (c) violates the fundamental definition of a barrier.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q15',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **Second Readers-Writers Problem** (writers-preference), a writer $W_1$ arrives while reader $R_1$ is reading, and then writer $W_2$ and reader $R_2$ arrive. Which order of execution occurs once $R_1$ finishes?',
                'options' => [
                    ['id' => 'a', 'text' => '$R_2$ reads concurrently with $R_1$ before $W_1$ writes.'],
                    ['id' => 'b', 'text' => 'Both $W_1$ and $W_2$ complete their writes (serially) **before** $R_2$ is allowed to enter and read.'],
                    ['id' => 'c', 'text' => '$W_1$ writes, then $R_2$ reads, then $W_2$ writes.'],
                    ['id' => 'd', 'text' => '$W_1$ preempts $R_1$ immediately mid-read.'],
                ],
                'correct' => ['b'],
                'explanation' => 'In the writers-preference solution, once any writer is waiting (`write_count > 0`), new incoming readers (`R2`) are blocked on `read_try` until **all** waiting writers (`W1` and `W2`) have finished (`write_count == 0`). Thus continuous writers can starve readers in the Second problem.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q16',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A system implements a **Producer-Consumer** queue with **1 producer** and **3 consumers**, using `mutex = 1`, `empty = 5`, `full = 0`. Suppose the producer produces items at `100 items/sec`, while each consumer takes `10 ms` of CPU/I/O work *outside* the critical section to process an item after popping it. At steady state, which semaphore will ever have threads **blocked** on it?',
                'options' => [
                    ['id' => 'a', 'text' => '`empty` (producer blocks because consumers are too slow)'],
                    ['id' => 'b', 'text' => '`full` (consumers frequently block waiting for the producer, because 3 consumers can consume up to `300 items/sec` while the producer only supplies `100 items/sec`)'],
                    ['id' => 'c', 'text' => 'Both `empty` and `full` stay permanently at `0`.'],
                    ['id' => 'd', 'text' => 'Neither `empty` nor `full` can ever drop to `0`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Three consumers each taking `10 ms` per item have an aggregate consumption capacity of $3 \times (1 / 0.010) = 300\text{ items/sec}$, exceeding the producer\'s `100 items/sec` rate. Thus the buffer drains quickly (`full` hits `0`) and consumers spend time waiting on `wait(full)`.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q17',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Consider a **Unisex Bathroom** synchronization problem where up to `3` people of the same gender can occupy the bathroom simultaneously, and empty transitions allow the opposite gender in. Suppose `5` women (`W1..W5`) and `2` men (`M1, M2`) arrive in the exact order: `W1, W2, M1, W3, W4, M2, W5`. If the protocol enforces **no starvation** via a FIFO turnstile (people must enter in arrival-compatible batches without letting later women jump ahead of waiting `M1`), what is the **minimum number of bathroom batches** required to serve all 7 people?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 5,
                'numeric_max' => 5,
                'explanation' => 'Trace strictly in FIFO turnstile order with capacity `3` per batch:
1. Batch 1 (Women): `W1, W2` enter and use the bathroom (`M1` arrives next and must wait; `W3` arrives behind `M1` and is blocked at the turnstile so `W3` cannot starve `M1`).
2. Batch 2 (Men): `M1` enters alone (next in queue is `W3`, so `M2` cannot jump ahead of `W3`).
3. Batch 3 (Women): `W3, W4` enter together (next in queue is `M2`, blocking `W5`).
4. Batch 4 (Men): `M2` enters alone.
5. Batch 5 (Women): `W5` enters.
Thus a minimum of $5$ batches is required.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q18',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **Dining Savages** problem, $M$ savages eat from a pot holding at most $C$ servings (`servings` initialized to `0`). When a savage finds `servings == 0`, it wakes the cook (`signal(empty_pot)`), waits on `full_pot`, and the cook refills the pot to $C$ and signals `full_pot`. Why must the savage who woke the cook **keep holding `mutex`** while waiting on `wait(full_pot)`?',
                'options' => [
                    ['id' => 'a', 'text' => 'To prevent other hungry savages from also seeing `servings == 0`, waking the cook multiple times unnecessarily, or stealing the freshly refilled servings before the waking savage eats (causing starvation of the waking savage).'],
                    ['id' => 'b', 'text' => 'Because the cook needs the savage\'s `mutex` to cook the stew.'],
                    ['id' => 'c', 'text' => 'To let multiple cooks refill the pot concurrently.'],
                    ['id' => 'd', 'text' => 'Because `wait(full_pot)` is illegal unless `mutex == 0`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Note that the cook never acquires `mutex`—the cook only waits on `empty_pot`, sets `servings = C`, and signals `full_pot`. Therefore the savage holding `mutex` across `signal(empty_pot); wait(full_pot);` cannot deadlock with the cook, and cleanly excludes all other savages from racing on `servings == 0` or overtaking it.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q19',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why does a **spinlock** inside a **Readers-Writers** lock (`rwlock_t`) hurt scalability on a 64-core machine even when 100% of operations are reads?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because acquiring and releasing a read lock still performs atomic RMW updates (`LOCK XADD` / `CAS`) to the shared reader-count word, forcing that single cache line to bounce in Modified state between all 64 cores at high frequency.'],
                    ['id' => 'b', 'text' => 'Because `rwlock_t` disables L1 caches on all cores during reads.'],
                    ['id' => 'c', 'text' => 'Because `rwlock_t` forces readers to wait for a timer tick before exiting.'],
                    ['id' => 'd', 'text' => 'Because `rwlock_t` allows only one reader at a time on x86-64.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Even though readers do not logically block each other, a centralized reader counter requires every `read_lock()` and `read_unlock()` to write to memory, causing cache-line ping-pong across cores. Per-CPU reader-writer locks (`percpu_rwsem`) or RCU eliminate this by keeping read counters per-core or read-only.',
            ],
            [
                'external_id' => 'CSE-OS-S07-Q20',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose 4 threads enter a **1-time barrier** implemented with a single counting semaphore `barrier = 0`, `mutex = 1`, and `count = 0`:
```c
wait(mutex);
count++;
signal(mutex);
if (count == 4) signal(barrier);
wait(barrier);
signal(barrier);
```
What subtle race condition exists here?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because `if (count == 4)` is checked **outside** `mutex`, if Thread 3 increments `count` to 3, gets preempted before `if (count == 4)`, and Thread 4 increments `count` to 4, then **both** Thread 3 and Thread 4 observe `count == 4` and call `signal(barrier)`, leaving `barrier` over-incremented (or worse, a 5th thread could pass prematurely).'],
                    ['id' => 'b', 'text' => 'Deadlock occurs if Thread 1 checks `count == 4` inside `mutex`.'],
                    ['id' => 'c', 'text' => 'Thread 4 blocks forever on `wait(barrier)`.'],
                    ['id' => 'd', 'text' => '`count` can become `5`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Moving `if (count == 4)` outside `mutex` creates a classic race: multiple threads can observe `count == 4` concurrently and each fire `signal(barrier)`, corrupting the semaphore count. `if (count == 4)` must be evaluated inside `mutex` (before `signal(mutex)`).',
            ],
        ],
    ],
    [
        'set_number' => 8,
        'title' => 'Deadlocks & Banker\'s Algorithm',
        'focus_topic' => 'Coffman conditions, resource bounds, safe sequences & Banker matrices',
        'topic_code' => 'synchronisation_and_deadlocks',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S08-Q01',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A system has 4 processes $P_1, P_2, P_3, P_4$ sharing identical units of a single non-preemptible resource $R$. Their maximum resource requirements are $3, 5, 6,$ and $8$ units respectively. What is the **minimum** total number of units of $R$ that guarantees the system is **deadlock-free** regardless of allocation order?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 19,
                'numeric_max' => 19,
                'explanation' => 'The worst-case deadlock-prone state occurs when every process holds one unit less than its maximum need: $(3 - 1) + (5 - 1) + (6 - 1) + (8 - 1) = 2 + 4 + 5 + 7 = 18$ units, with $0$ units available. Adding $1$ more unit ($18 + 1 = 19$) guarantees at least one process can reach its maximum, finish, and release all its units.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q02',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Consider 4 processes $P_0, P_1, P_2, P_3$ and 3 resource types $(A, B, C)$ with total instances $A = 8, B = 5, C = x$:
- **Allocation**: $P_0(1,1,1)$, $P_1(2,0,1)$, $P_2(1,2,0)$, $P_3(1,1,1)$
- **Max**: $P_0(3,2,3)$, $P_1(4,1,2)$, $P_2(2,3,2)$, $P_3(3,2,4)$

What is the **minimum** integer value of $x$ (total instances of resource $C$) for which the current state is **safe**?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4,
                'numeric_max' => 4,
                'explanation' => 'Allocated totals are $(5, 4, 3)$, so $\text{Available} = (3, 1, x - 3)$. Computing $\text{Need} = \text{Max} - \text{Alloc}$:
- $P_0(2,1,2)$, $P_1(2,1,1)$, $P_2(1,1,2)$, $P_3(2,1,3)$.
If $x = 3$, $\text{Available} = (3,1,0)$, and no process has $C$-need $0$, so it is unsafe. For $x = 4$, $\text{Available} = (3,1,1)$:
1. $P_1$ needs $(2,1,1) \le (3,1,1)$ $\to$ finishes, $\text{Work} = (5,1,2)$.
2. $P_0$ needs $(2,1,2) \le (5,1,2)$ $\to$ finishes, $\text{Work} = (6,2,3)$.
3. $P_2$ needs $(1,1,2) \le (6,2,3)$ $\to$ finishes, $\text{Work} = (7,4,3)$.
4. $P_3$ needs $(2,1,3) \le (7,4,3)$ $\to$ finishes.
Hence $x = 4$ is the minimum for a safe state.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q03',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider the following snapshot in Banker\'s Algorithm for 5 processes ($P_0..P_4$) and 3 resource types ($A, B, C$):
- **Allocation**: $P_0(0,1,0)$, $P_1(2,0,0)$, $P_2(3,0,2)$, $P_3(2,1,1)$, $P_4(0,0,2)$
- **Max**: $P_0(7,5,3)$, $P_1(3,2,2)$, $P_2(9,0,2)$, $P_3(2,2,2)$, $P_4(4,3,3)$
- **Available**: $(3, 3, 2)$

Now suppose $P_1$ requests $(1, 0, 2)$, and immediately afterward (before $P_1$ finishes) $P_0$ requests $(0, 2, 0)$. How should Banker\'s Algorithm handle these two requests?',
                'options' => [
                    ['id' => 'a', 'text' => 'Grant $P_1$\'s request, and also grant $P_0$\'s request.'],
                    ['id' => 'b', 'text' => 'Grant $P_1$\'s request (state remains safe), then **deny/block** $P_0$\'s request (granting it would leave an unsafe state).'],
                    ['id' => 'c', 'text' => 'Deny $P_1$\'s request immediately because $P_1$\'s Max exceeds Available.'],
                    ['id' => 'd', 'text' => 'Deny $P_1$\'s request, then grant $P_0$\'s request.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Initial $\text{Need}$: $P_0(7,4,3), P_1(1,2,2), P_2(6,0,0), P_3(0,1,1), P_4(4,3,1)$.
1. $P_1$ requests $(1,0,2) \le \text{Need}_1(1,2,2)$ and $\le \text{Avail}(3,3,2)$. Tentatively $\text{Avail} = (2,3,0)$, $\text{Need}_1 = (0,2,0)$. Now $P_1$ runs $\to \text{Work} = (5,3,2)$, then $P_3 \to (7,4,3)$, then $P_0, P_2, P_4$ all finish! Safe $\implies$ **Grant $P_1$**.
2. Next $P_0$ requests $(0,2,0) \le (2,3,0)$. Tentatively $\text{Avail} = (2,1,0)$. Checking all needs: $P_0(7,2,3)$, $P_1(0,2,0)$, $P_2(6,0,0)$, $P_3(0,1,1)$, $P_4(4,3,1)$ — none is $\le (2,1,0)$! Unsafe $\implies$ **Deny/block $P_0$**.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q04',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Which statement correctly characterizes the relationship between **unsafe states** and **deadlocked states** in Banker\'s Algorithm?',
                'options' => [
                    ['id' => 'a', 'text' => 'Every unsafe state is already deadlocked or inevitably ends in deadlock.'],
                    ['id' => 'b', 'text' => 'Every deadlocked state is unsafe, whereas an unsafe state is not necessarily deadlocked—it merely lacks a guaranteed safe sequence if all processes request their remaining maximum needs simultaneously.'],
                    ['id' => 'c', 'text' => 'A safe state can transition into deadlock if processes release resources early.'],
                    ['id' => 'd', 'text' => 'Unsafe and deadlocked states are identical sets.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Safe $\subset$ Deadlock-free, while Deadlocked $\subset$ Unsafe. An unsafe state means the OS cannot *guarantee* avoiding deadlock against worst-case future requests, though if processes happen to request less than their declared `Max` or release early, execution may still complete without deadlocking.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q05',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Consider the four Coffman conditions for deadlock: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'All four conditions must hold **simultaneously** for a deadlock to occur; breaking any single one prevents deadlock.'],
                    ['id' => 'b', 'text' => 'Requiring all processes to acquire locks in strictly increasing global numeric ID order (`lock_id(A) < lock_id(B)`) breaks the **Circular Wait** condition.'],
                    ['id' => 'c', 'text' => 'Requiring a process to request all needed resources upfront (atomic all-or-nothing) or release all held resources before requesting new ones breaks **Hold and Wait**.'],
                    ['id' => 'd', 'text' => 'Breaking **Mutual Exclusion** is always feasible for mutex locks protecting shared mutable data structures.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'The 4 Coffman conditions are jointly necessary (and sufficient for single-instance resources) for deadlock. Global lock ordering prevents cycles (Circular Wait), and all-at-once acquisition or release-before-request breaks Hold and Wait. Statement (d) is false: many resources (write locks, printers, mutexes) are intrinsically non-shareable.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q06',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A system has `6` identical units of a resource $R$ and $n$ identical processes, each requiring at most `2` units of $R$ to complete. What is the **maximum** number of processes $n$ for which the system is guaranteed to remain **deadlock-free**?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 5,
                'numeric_max' => 5,
                'explanation' => 'Each process needs at most $m = 2$ units, so deadlock-freedom requires $n(m - 1) + 1 \le R \implies n(2 - 1) + 1 \le 6 \implies n + 1 \le 6 \implies n \le 5$. (With $n = 6$, all 6 processes could each hold $1$ unit and wait forever for a 2nd unit.)',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q07',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why is **Banker\'s Algorithm** rarely used directly by general-purpose operating systems (like Linux or Windows) for memory or file-lock allocation?',
                'options' => [
                    ['id' => 'a', 'text' => 'Banker\'s Algorithm only works for 2 processes.'],
                    ['id' => 'b', 'text' => 'Processes rarely know their exact maximum resource needs (`Max`) in advance, the number of processes and resource types changes dynamically, and running an $O(m \cdot n^2)$ safety check on every allocation is too expensive.'],
                    ['id' => 'c', 'text' => 'Banker\'s Algorithm cannot handle multiple resource types.'],
                    ['id' => 'd', 'text' => 'Banker\'s Algorithm allows deadlocks to occur and only detects them afterward.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Banker\'s Algorithm requires fixed $n$ processes, fixed $m$ resource totals, a priori `Max` claims from every process, and $O(m n^2)$ checks per request—assumptions impractical for dynamic general-purpose workloads (which instead prefer lock ordering, timeouts, or the ostrich/OOM-killer approaches).',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q08',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose $n = 3$ processes share $R$ instances of resource type $X$, and each process has maximum need $4$ units. Currently, $P_1$ holds $2$, $P_2$ holds $3$, and $P_3$ holds $2$ units, and `1` unit is free ($R = 8$). Is this state **safe**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Yes, `P2 -> P1 -> P3` is a valid safe sequence.'],
                    ['id' => 'b', 'text' => 'No, it is unsafe because `Available = 1` is insufficient for all three processes to finish.'],
                    ['id' => 'c', 'text' => 'No, because total allocated + free $< 12$.'],
                    ['id' => 'd', 'text' => 'Yes, `P1 -> P2 -> P3` is a valid safe sequence.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Needs are $P_1: 2$, $P_2: 1$, $P_3: 2$. With `Available = 1`: only $P_2$ (`Need = 1 <= 1`) can finish! $P_2$ releases $3$ units $\to$ `Work = 1 + 3 = 4`. Then $P_1$ (`Need = 2 <= 4`) and $P_3$ (`Need = 2 <= 4`) both finish! Thus `P2 -> P1 -> P3` is safe (`a`), whereas `P1 -> P2 -> P3` fails at step 1.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q09',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'What distinguishes **Livelock** from **Deadlock** and **Starvation**?',
                'options' => [
                    ['id' => 'a', 'text' => 'In livelock, processes are **not blocked**—they actively execute state changes (e.g., repeatedly acquiring lock A, failing `trylock(B)`, releasing A, and retrying in lockstep) yet make zero forward progress.'],
                    ['id' => 'b', 'text' => 'In livelock, all involved threads are in the Blocked state waiting on OS semaphores.'],
                    ['id' => 'c', 'text' => 'Livelock happens only when CPU utilization is $0\%$.'],
                    ['id' => 'd', 'text' => 'Deadlock consumes $100\%$ CPU, whereas livelock consumes $0\%$ CPU.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In deadlock, involved threads are blocked indefinitely (`0%` CPU). In livelock, threads remain Runnable/Running (often burning `100%` CPU) while perpetually reacting to each other\'s state changes (like two polite people stepping side-to-side in a hallway) without advancing useful work. Randomized exponential backoff breaks livelock.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q10',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Consider a system with 3 processes $P_0, P_1, P_2$ and 2 resource types $(A, B)$:
- **Allocation**: $P_0(1,0)$, $P_1(0,2)$, $P_2(2,1)$
- **Max**: $P_0(3,2)$, $P_1(2,3)$, $P_2(3,2)$
- **Available**: $(1, 1)$

How many **distinct** valid safe sequences exist for this exact state?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 2,
                'numeric_max' => 2,
                'explanation' => 'Compute Needs: $P_0(2,2)$, $P_1(2,1)$, $P_2(1,1)$. Initial `Available = (1, 1)`.
- Neither $P_0(2,2)$ nor $P_1(2,1)$ fits in `(1, 1)`; ONLY $P_2(1,1) \le (1,1)$ can run first!
- After $P_2$ finishes, `Work = (1,1) + (2,1) = (3,2)`.
- Now both $P_0(2,2) \le (3,2)$ and $P_1(2,1) \le (3,2)$ can run in either order (`P0` then `P1`, or `P1` then `P0`).
Thus there are exactly $2$ distinct safe sequences: $\langle P_2, P_0, P_1 \rangle$ and $\langle P_2, P_1, P_0 \rangle$.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q11',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the **Linux kernel**, `lockdep` (runtime lock dependency validator) catches potential deadlocks **before** an actual deadlock ever happens in production. How?',
                'options' => [
                    ['id' => 'a', 'text' => 'It executes Banker\'s Algorithm on every `kmalloc()`.'],
                    ['id' => 'b', 'text' => 'It builds a dynamic directed graph of lock-class acquisition edges ($L_1 \to L_2$ whenever $L_2$ is acquired while holding $L_1$) and flags any new edge that introduces a cycle or IRQ-context lock inversion, even if the two threads never collided simultaneously.'],
                    ['id' => 'c', 'text' => 'It kills any thread that holds a spinlock longer than `1 ms`.'],
                    ['id' => 'd', 'text' => 'It enforces that all spinlocks have identical addresses.'],
                ],
                'correct' => ['b'],
                'explanation' => '`lockdep` tracks lock-order dependencies across lock classes rather than waiting for an actual runtime collision. If Thread 1 ever did `A -> B` and later Thread 2 does `B -> A` (even non-overlapping in time), `lockdep` immediately detects the cycle in the lock-class graph and reports a potential AB-BA deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q12',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A deadlock avoidance policy checks safety before granting a request. Suppose a state has `Available = (0, 0, 0)`, and process $P_1$ holds `(1, 1, 1)` with `Need = (0, 0, 0)` (it has already acquired everything it will ever need and is finishing). Is this state **safe**?',
                'options' => [
                    ['id' => 'a', 'text' => 'No, because `Available = (0, 0, 0)`.'],
                    ['id' => 'b', 'text' => 'Yes, provided the remaining processes can complete sequentially using the `(1, 1, 1)` (plus cascaded releases) freed once $P_1$ terminates.'],
                    ['id' => 'c', 'text' => 'No, `Available = (0, 0, 0)` always implies immediate deadlock.'],
                    ['id' => 'd', 'text' => 'Safe only if all other processes also have `Need = (0, 0, 0)`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Having `Available = (0,0,0)` does not make a state deadlocked or unsafe if at least one active process ($P_1$) has `Need = (0,0,0)`! $P_1$ requires zero additional resources to finish, so it will terminate and release `(1,1,1)` into `Work`, potentially enabling a complete safe sequence.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q13',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a system with $m$ resource types and $n$ processes, what is the worst-case time complexity of **one execution** of Banker\'s Safety Algorithm?',
                'options' => [
                    ['id' => 'a', 'text' => '$O(m \cdot n)$'],
                    ['id' => 'b', 'text' => '$O(m \cdot n^2)$'],
                    ['id' => 'c', 'text' => '$O(n! \cdot m)$'],
                    ['id' => 'd', 'text' => '$O(m^2 \cdot n)$'],
                ],
                'correct' => ['b'],
                'explanation' => 'To construct a safe sequence of length $n$, each of the up to $n$ passes scans up to $n$ unfinished processes, comparing two length-$m$ vectors (`Need[i] <= Work`) and updating `Work` in $O(m)$ time, giving $O(m \cdot n^2)$ total time.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q14',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Consider a system with 3 resource types $A, B, C$ and 4 processes $P_0..P_3$. Suppose $P_2$ submits a request vector $\text{Req}_2$. Which conditions must pass **before** running the Banker\'s safety check on the tentative post-grant state?',
                'options' => [
                    ['id' => 'a', 'text' => '$\text{Req}_2 \le \text{Need}_2$ (otherwise $P_2$ exceeded its declared maximum claim, an error)'],
                    ['id' => 'b', 'text' => '$\text{Req}_2 \le \text{Available}$ (otherwise resources are currently unavailable, so $P_2$ must wait)'],
                    ['id' => 'c', 'text' => '$\text{Req}_2 \le \text{Allocation}_2$'],
                    ['id' => 'd', 'text' => '$\text{Available} - \text{Req}_2 > (0, 0, 0)$ strictly in every component'],
                ],
                'correct' => ['a', 'b'],
                'explanation' => 'Banker\'s Resource-Request algorithm first verifies $\text{Req}_i \le \text{Need}_i$ (error if exceeded) and $\text{Req}_i \le \text{Available}$ (wait if not enough free units). $\text{Available} - \text{Req}_i$ is allowed to be zero in any or all components as long as the resulting state passes the safety test.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q15',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Two threads need to acquire two mutexes `m1` and `m2` in arbitrary dynamic order (e.g., transferring money between accounts `from` and `to` where both `transfer(A, B)` and `transfer(B, A)` run concurrently). Which technique prevents deadlock without a global lock?',
                'options' => [
                    ['id' => 'a', 'text' => 'Acquire the mutex with the **smaller memory address / account ID** first (canonical lock ordering), or use `std::lock(m1, m2)` / backoff-on-`trylock`.'],
                    ['id' => 'b', 'text' => 'Acquire `from` first and `to` second, then swap them before unlocking.'],
                    ['id' => 'c', 'text' => 'Make `m1` and `m2` recursive mutexes.'],
                    ['id' => 'd', 'text' => 'Use `pthread_mutex_trylock` without ever releasing `from` on failure.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Sorting the two locks by a unique total order (account ID or mutex pointer address) ensures `transfer(A, B)` and `transfer(B, A)` both lock `min(A, B)` before `max(A, B)`, eliminating circular wait cleanly.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q16',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose a **virtual memory / swap** manager breaks the **No Preemption** Coffman condition for CPU/memory resources, yet **cannot** break No Preemption for a **tape drive or mutex lock**. Why?',
                'options' => [
                    ['id' => 'a', 'text' => 'CPU registers and RAM pages can be cleanly saved and restored later (`save/restore` state is idempotent), whereas preempting a mutex mid-critical-section or a physical tape mid-write leaves shared invariants or external media in a corrupted partial state.'],
                    ['id' => 'b', 'text' => 'Mutexes are stored in ROM and cannot be overwritten.'],
                    ['id' => 'c', 'text' => 'CPUs never experience interrupts while holding RAM pages.'],
                    ['id' => 'd', 'text' => 'Preempting RAM pages breaks Mutual Exclusion automatically.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Preemption is practical only for resources whose state can be cleanly checkpointed and restored later (CPU state, physical memory frames via paging). Preempting a mutex mid-mutation breaks data structure invariants.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q17',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A system has `R` identical units of a resource shared among `4` processes, each needing a maximum of `k` units. If `R = 21` and the system is guaranteed deadlock-free, what is the **maximum** possible integer value of `k`?',
                'options' => [
                    ['id' => 'a', 'text' => '5'],
                    ['id' => 'b', 'text' => '6'],
                    ['id' => 'c', 'text' => '7'],
                    ['id' => 'd', 'text' => '8'],
                ],
                'correct' => ['b'],
                'explanation' => 'Deadlock-freedom requires $4(k - 1) + 1 \le 21 \implies 4(k - 1) \le 20 \implies k - 1 \le 5 \implies k \le 6$. By the Pigeonhole Principle, with $k = 6$ and $R = 21$, if all 4 processes hold $\le 5$ units each, total held is $\le 20 < 21$, guaranteeing at least one process reaches $6$ and completes. With $k = 7$, allocations $(6, 6, 6, 3)$ use all $21$ units while every process waits for more, causing deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q18',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a distributed transaction system using **Wait-Die** (non-preemptive timestamp-based deadlock prevention, where older = smaller timestamp): when transaction $T_i$ requests a lock held by $T_j$, what happens?',
                'options' => [
                    ['id' => 'a', 'text' => 'If $T_i$ is **older** than $T_j$ ($\text{TS}(T_i) < \text{TS}(T_j)$), $T_i$ **waits**; if $T_i$ is **younger**, $T_i$ **dies** (aborts and restarts with its original timestamp).'],
                    ['id' => 'b', 'text' => 'If $T_i$ is older, $T_i$ aborts $T_j$; if younger, $T_i$ waits.'],
                    ['id' => 'c', 'text' => 'Both $T_i$ and $T_j$ abort and get new timestamps.'],
                    ['id' => 'd', 'text' => 'Younger transactions always preempt older transactions.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In **Wait-Die**, edges only point from older to younger ($\text{TS}(T_i) < \text{TS}(T_j)$), making cycles impossible. Younger requesters abort ("die") and retain their original timestamp on restart so they eventually become oldest and never starve. (Option (b) describes **Wound-Wait**.)',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q19',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Compare **Wound-Wait** and **Wait-Die** deadlock prevention protocols. Which statement is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Wound-Wait is **preemptive** (older transaction wounds/aborts younger holder, and younger requester waits on older holder), which typically causes **fewer aborts/restarts** than Wait-Die because an aborted younger transaction doesn\'t keep dying repeatedly on the same lock while older holds it.'],
                    ['id' => 'b', 'text' => 'Wait-Die is preemptive and Wound-Wait is non-preemptive.'],
                    ['id' => 'c', 'text' => 'Neither protocol prevents starvation even if timestamps are preserved on restart.'],
                    ['id' => 'd', 'text' => 'Wound-Wait allows cycles of length 2 between equal-age transactions.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In Wait-Die, a younger transaction $T_{\text{new}}$ killed by older $T_{\text{old}}$ often restarts immediately and collides again with $T_{\text{old}}$ before $T_{\text{old}}$ finishes, dying repeatedly. In Wound-Wait, $T_{\text{new}}$ waits politely on $T_{\text{old}}$, avoiding repeated wasted restarts.',
            ],
            [
                'external_id' => 'CSE-OS-S08-Q20',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose Banker\'s Algorithm determines that a state is **safe** with safe sequence $\langle P_2, P_0, P_1 \rangle$. Does this mean the OS **must** literally pause $P_0$ and $P_1$ and execute the processes strictly in the order $P_2$, then $P_0$, then $P_1$?',
                'options' => [
                    ['id' => 'a', 'text' => 'Yes, Banker\'s Algorithm acts as the CPU scheduler and forbids $P_0$ from running before $P_2$ exits.'],
                    ['id' => 'b', 'text' => 'No; the safe sequence is simply an **existence proof** that the OS *could* fulfill all worst-case future requests without deadlock. All processes run concurrently, and Banker\'s only delays individual future *resource requests* that would leave the system unsafe.'],
                    ['id' => 'c', 'text' => 'Yes, because $P_0$ must relinquish all held resources to $P_2$ before running.'],
                    ['id' => 'd', 'text' => 'No, unless $P_1$ has higher priority than $P_2$.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A safe sequence does not dictate CPU scheduling order! It proves that at least one deadlock-free completion schedule exists from the current allocation state. Processes still run freely in parallel, and only specific future resource requests that fail the safety check are blocked temporarily.',
            ],
        ],
    ],
    [
        'set_number' => 9,
        'title' => 'Resource Allocation Graphs & Recovery',
        'focus_topic' => 'Single/multi-instance RAG cycles, WFG reduction & deadlock recovery',
        'topic_code' => 'synchronisation_and_deadlocks',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S09-Q01',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider a **Resource Allocation Graph (RAG)** with processes $P_1, P_2, P_3, P_4$ and resources $R_1, R_2$ where $R_1$ has **1 instance** and $R_2$ has **2 instances**:
- Assignment edges ($R \to P$): $R_1 \to P_2$, $R_2 \to P_1$, $R_2 \to P_4$
- Request edges ($P \to R$): $P_1 \to R_1$, $P_2 \to R_2$, $P_3 \to R_1$ (while $P_4$ has **no** outgoing request edges)

Note there is a cycle $P_1 \to R_1 \to P_2 \to R_2 \to P_1$. Is this system **deadlocked**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Yes, because any cycle in a RAG implies deadlock.'],
                    ['id' => 'b', 'text' => '**No**, because $P_4$ has no outgoing request edges; $P_4$ can finish and release its instance of $R_2$, which satisfies $P_2$, which then releases $R_1$ for $P_1$ and $P_3$.'],
                    ['id' => 'c', 'text' => 'Yes, for $P_1$ and $P_2$ only, while $P_3$ and $P_4$ complete.'],
                    ['id' => 'd', 'text' => 'No, because $R_1$ has only 1 instance and $P_3$ is not in the cycle.'],
                ],
                'correct' => ['b'],
                'explanation' => 'With multi-instance resources ($R_2$ has 2 instances), a cycle is a **necessary** condition for deadlock, NOT sufficient! Because $P_4$ holds an instance of $R_2$ and needs nothing else, RAG reduction removes $P_4$, freeing $R_2$ to satisfy $P_2 \to R_2$, breaking the cycle and allowing all processes to complete.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q02',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a RAG where **every** resource type has **exactly 1 instance**, what is the relationship between cycles in the graph and deadlock?',
                'options' => [
                    ['id' => 'a', 'text' => 'A cycle is neither necessary nor sufficient for deadlock.'],
                    ['id' => 'b', 'text' => 'A cycle is **both necessary and sufficient** for deadlock.'],
                    ['id' => 'c', 'text' => 'A cycle is necessary, but not sufficient.'],
                    ['id' => 'd', 'text' => 'A cycle is sufficient only if the graph is strongly connected.'],
                ],
                'correct' => ['b'],
                'explanation' => 'When every resource has only 1 instance, collapsing resource nodes yields a Wait-For Graph (WFG). Every process in a directed cycle waits for the next process holding the unique instance of that resource, so no process on the cycle can ever finish—making a cycle both necessary and sufficient for deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q03',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Consider a **Wait-For Graph (WFG)** constructed for single-instance resources with $n$ processes ($V = \{P_1 \dots P_n\}$). Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'An edge $P_i \to P_j$ exists in the WFG iff $P_i$ is waiting for a resource currently held by $P_j$.'],
                    ['id' => 'b', 'text' => 'Detecting deadlock in a WFG reduces to finding a directed cycle, which takes $O(V + E) = O(n^2)$ time via DFS.'],
                    ['id' => 'c', 'text' => 'A WFG preserves all exact multi-instance resource counts without loss of information.'],
                    ['id' => 'd', 'text' => 'A process $P_k$ not on any cycle, but with a directed path $P_k \to \dots \to P_c$ into a cycle, is also blocked indefinitely (though not itself part of the minimal circular-wait cycle).'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'A WFG collapses resource nodes (`Pi -> R -> Pj` becomes `Pi -> Pj`) and is valid only for single-instance resources (making (c) false). Cycle detection via DFS takes $O(V + E) = O(n^2)$. Any process whose wait chain leads into a cycle is also permanently stuck.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q04',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Consider a **single-instance** RAG with 6 processes $P_1 \dots P_6$ and 6 resources $R_1 \dots R_6$:
- Assignments: $R_1 \to P_1$, $R_2 \to P_2$, $R_3 \to P_3$, $R_4 \to P_4$, $R_5 \to P_5$, $R_6 \to P_6$
- Requests: $P_1 \to R_2$, $P_2 \to R_3$, $P_3 \to R_1$, $P_4 \to R_2$, $P_5 \to R_6$, $P_6 \to R_5$

How many processes are **permanently unable to finish** (either in a deadlock cycle or blocked waiting on one)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 6,
                'numeric_max' => 6,
                'explanation' => 'Wait-For Graph edges:
- Cycle 1: $P_1 \to P_2 \to P_3 \to P_1$ (3 processes deadlocked).
- $P_4 \to P_2$ waits on $P_2$, which is stuck in Cycle 1, so $P_4$ also blocks forever!
- Cycle 2: $P_5 \to P_6 \to P_5$ (2 processes deadlocked).
All $6$ processes are permanently unable to finish!',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q05',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'In the same single-instance system ($P_1 \dots P_6$, Cycle 1: $P_1 \to P_2 \to P_3 \to P_1$, $P_4 \to P_2$, and Cycle 2: $P_5 \leftrightarrow P_6$), what is the **minimum number of processes** that must be aborted/terminated to break **all** deadlocks so every remaining process can complete?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 2,
                'numeric_max' => 2,
                'explanation' => 'There are two vertex-disjoint directed cycles: $\{P_1, P_2, P_3\}$ and $\{P_5, P_6\}$. Aborting one process from Cycle 1 (say $P_2$, which breaks Cycle 1 and unblocks $P_4, P_1, P_3$) and one process from Cycle 2 (say $P_5$, which unblocks $P_6$) breaks all cycles. Thus a minimum of $2$ terminations suffices.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q06',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a **multi-instance** deadlock detection algorithm (matrix-based, similar to Banker\'s safety check, except using current **`Request`** matrix instead of `Max - Allocation`), what initial `Work` vector is used, and how are processes with `Allocation[i] == 0` handled?',
                'options' => [
                    ['id' => 'a', 'text' => '`Work = Available`; any process with `Allocation[i] == 0` is marked `Finish[i] = true` initially because a process holding zero resources cannot keep others waiting.'],
                    ['id' => 'b', 'text' => '`Work = Max`; all processes start with `Finish[i] = false`.'],
                    ['id' => 'c', 'text' => '`Work = 0`; only processes with `Request[i] == 0` are marked `Finish[i] = true`.'],
                    ['id' => 'd', 'text' => '`Work = Available`; processes with `Allocation[i] != 0` are immediately marked `Finish[i] = true`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In the multi-instance deadlock detection algorithm, `Work = Available`. For every $i$, if $\text{Allocation}_i \ne 0$ then $\text{Finish}[i] = \text{false}$, otherwise $\text{Finish}[i] = \text{true}$ (a process holding zero resources cannot block anyone). Then the algorithm iteratively finds $i$ with $\text{Finish}[i] == \text{false}$ and $\text{Request}_i \le \text{Work}$, adds $\text{Allocation}_i$ to `Work`, and sets $\text{Finish}[i] = \text{true}$. Any remaining `false` entries are deadlocked.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q07',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'When recovering from deadlock via **resource preemption and rollback**, why is choosing the victim strictly by **"minimum resources held / youngest process"** dangerous if used without a counter?',
                'options' => [
                    ['id' => 'a', 'text' => 'It causes **starvation**: the same youngest/lowest-cost process can repeatedly be chosen as the victim every time a deadlock occurs, never finishing. Including **number of rollbacks** in the victim cost function prevents starvation.'],
                    ['id' => 'b', 'text' => 'Preempting the youngest process always breaks fewer cycles.'],
                    ['id' => 'c', 'text' => 'Rollbacks always corrupt the OS kernel stack.'],
                    ['id' => 'd', 'text' => 'Minimum-resource victims cannot release locks cleanly.'],
                ],
                'correct' => ['a'],
                'explanation' => 'If victim selection depends only on static attributes (priority, runtime, resources held), the same hapless process may be repeatedly rolled back and restarted whenever contention recurs—starving forever. Including `rollback_count` in the victim penalty guarantees eventual completion.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q08',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a **Resource Allocation Graph** with $R_1$ (2 instances), $R_2$ (1 instance), $R_3$ (2 instances):
- Assignments: $R_1 \to P_1$, $R_1 \to P_2$, $R_2 \to P_3$, $R_3 \to P_1$, $R_3 \to P_4$
- Requests: $P_1 \to R_2$, $P_2 \to R_3$, $P_3 \to R_1$, $P_4$ has no requests.

Can this graph be **completely reduced** (all edges removed by RAG reduction), and if so, in what order do processes finish?',
                'options' => [
                    ['id' => 'a', 'text' => 'Cannot be reduced; $P_1, P_2, P_3$ are deadlocked.'],
                    ['id' => 'b', 'text' => 'Yes, completely reducible: $P_4 \to P_2 \to P_3 \to P_1$.'],
                    ['id' => 'c', 'text' => 'Yes, completely reducible: $P_1 \to P_3 \to P_2 \to P_4$.'],
                    ['id' => 'd', 'text' => 'Only $P_4$ reduces; $P_1, P_2, P_3$ remain deadlocked.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Trace RAG reduction:
1. $P_4$ has 0 requests $\to$ reduce $P_4$, releasing $1$ instance of $R_3$.
2. Now $P_2 \to R_3$ is satisfied $\to$ reduce $P_2$, releasing $1$ instance of $R_1$.
3. Now $P_3 \to R_1$ is satisfied $\to$ reduce $P_3$, releasing $R_2$.
4. Now $P_1 \to R_2$ is satisfied $\to$ reduce $P_1$.
Every process reduces in order $P_4 \to P_2 \to P_3 \to P_1$!',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q09',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A system runs deadlock detection **periodically** (every 10 seconds) rather than on every failed resource request. What is the subtle diagnostic consequence if multiple unrelated deadlocks accumulate during a 10-second window?',
                'options' => [
                    ['id' => 'a', 'text' => 'The detection algorithm can still identify the set of deadlocked processes accurately, **but** it may no longer know which specific process or request *caused* the original deadlock (making optimal rollback harder) and CPU utilization drops during the detection lag.'],
                    ['id' => 'b', 'text' => 'Periodic detection cannot find cycles of length $> 2$.'],
                    ['id' => 'c', 'text' => 'Deadlocked processes automatically recover after 10 seconds.'],
                    ['id' => 'd', 'text' => 'Periodic detection turns single-instance RAGs into NP-complete problems.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Invoking detection on every block adds overhead, whereas running it periodically lowers overhead at the cost of delayed recovery (processes sit idle until the next tick) and loss of causal history regarding which specific request triggered the cycle when multiple cycles form.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q10',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a **Knot** criterion for deadlock in a **Request-Only / OR-Wait** model (where a process waiting on $\{R_a, R_b\}$ unblocks as soon as **any one** of its requested resources becomes available—unlike standard AND-Wait): what graph structure is necessary and sufficient for deadlock in a single-instance graph?',
                'options' => [
                    ['id' => 'a', 'text' => 'A simple directed cycle'],
                    ['id' => 'b', 'text' => 'A **knot** (a non-empty subset $K$ of nodes such that every node reachable from any node in $K$ is also in $K$, and no node in $K$ can finish)'],
                    ['id' => 'c', 'text' => 'A topological sort'],
                    ['id' => 'd', 'text' => 'An undirected spanning tree'],
                ],
                'correct' => ['b'],
                'explanation' => 'Under **AND-Wait** (need ALL requested resources), a cycle is necessary and sufficient (single-instance). Under **OR-Wait** (unblock if ANY outgoing edge completes), a cycle is NOT sufficient because a process on a cycle might have an alternate outgoing edge to an unblocked process! Instead, a **knot** (every reachable vertex remains trapped inside the blocked subgraph) is necessary and sufficient for OR-Wait deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q11',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why is **checkpoint-restart (partial rollback)** often preferable to **total process termination** during deadlock recovery, yet difficult to implement in general OS kernels?',
                'options' => [
                    ['id' => 'a', 'text' => 'Partial rollback only undoes work back to the last safe state before acquiring the contested resource, saving computation, **but** requires the OS/application to maintain transactional undo logs or deterministic state checkpoints across I/O, network sockets, and memory.'],
                    ['id' => 'b', 'text' => 'Partial rollback takes $O(1)$ time with zero extra memory.'],
                    ['id' => 'c', 'text' => 'Total termination cannot free file locks.'],
                    ['id' => 'd', 'text' => 'Checkpoints automatically prevent all future deadlocks.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Rollback is standard in **DBMS** (where WAL undo logs naturally revert uncommitted transactions to break lock deadlocks), whereas general OS processes perform irreversible external side effects (network packets, terminal writes, pipes) that cannot be trivially rolled back without heavy checkpointing.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q12',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'Consider a system with 5 processes $P_0..P_4$ and 3 resource types $(A, B, C)$:
- **Allocation**: $P_0(0,1,0)$, $P_1(2,0,0)$, $P_2(3,0,3)$, $P_3(2,1,1)$, $P_4(0,0,2)$
- **Request**: $P_0(0,0,0)$, $P_1(2,0,2)$, $P_2(0,0,0)$, $P_3(1,0,0)$, $P_4(0,0,2)$
- **Available**: $(0, 0, 0)$

How many processes are **deadlocked** in this exact snapshot?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 0,
                'numeric_max' => 0,
                'explanation' => 'Run the deadlock detection algorithm with `Work = (0,0,0)`:
1. $P_0$ has `Request = (0,0,0) <= (0,0,0)` $\to$ finishes, `Work = (0,1,0)`.
2. $P_2$ has `Request = (0,0,0) <= (0,1,0)` $\to$ finishes, `Work = (3,1,3)`.
3. Now $P_1$ `(2,0,2) <= (3,1,3)` finishes $\to$ `Work = (5,1,3)`.
4. $P_3$ `(1,0,0) <= (5,1,3)` finishes $\to$ `Work = (7,2,4)`.
5. $P_4$ `(0,0,2) <= (7,2,4)` finishes.
All 5 processes finish, so $0$ processes are deadlocked.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q13',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In the classic Silberschatz deadlock-detection snapshot (`Alloc`: $P_0(0,1,0), P_1(2,0,0), P_2(3,0,3), P_3(2,1,1), P_4(0,0,2)$; `Available = (0,0,0)`), suppose $P_2$ changes its request from `(0,0,0)` to `(0,0,1)` while `Req` for $P_0(0,0,0), P_1(2,0,2), P_3(1,0,0), P_4(0,0,2)$ remains unchanged. Which exact set of processes is now **deadlocked**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Only $\{P_2\}$'],
                    ['id' => 'b', 'text' => '$\{P_1, P_2, P_3, P_4\}$'],
                    ['id' => 'c', 'text' => '$\{P_0, P_1, P_2, P_3, P_4\}$'],
                    ['id' => 'd', 'text' => 'Only $\{P_1, P_4\}$'],
                ],
                'correct' => ['b'],
                'explanation' => 'With `Work = (0,0,0)`, only $P_0$ (`Request = (0,0,0)`) can finish, bringing `Work` to `(0,1,0)`. None of $P_1(2,0,2), P_2(0,0,1), P_3(1,0,0), P_4(0,0,2)$ is $\le (0,1,0)$, so all four $\{P_1, P_2, P_3, P_4\}$ are deadlocked.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q14',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose an application deadlocks on two **file locks** (`flock`/`fcntl` byte-range locks) in Linux: Process $A$ holds lock on `file1` and calls blocking `F_SETLKW` on `file2`, while Process $B$ holds `file2` and calls blocking `F_SETLKW` on `file1`. How does the Linux kernel respond for `fcntl` POSIX locks?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both processes always hang forever with zero error return.'],
                    ['id' => 'b', 'text' => 'The kernel performs WFG cycle detection for `fcntl(F_SETLKW)` and fails one of the requests immediately with `-1` and `errno = EDEADLK`.'],
                    ['id' => 'c', 'text' => 'The kernel sends `SIGKILL` to Process $B$.'],
                    ['id' => 'd', 'text' => 'The kernel merges `file1` and `file2` locks automatically.'],
                ],
                'correct' => ['b'],
                'explanation' => 'For POSIX advisory locks (`fcntl(..., F_SETLKW, ...)`), the Linux VFS walks the blocking lock graph (`posix_locks_deadlock`) before sleeping; if adding the wait edge creates a cycle, `fcntl()` immediately aborts the call and returns `EDEADLK` instead of sleeping forever (whereas `flock()` does not perform deadlock detection).',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q15',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following are valid techniques to **ignore or handle deadlocks** in real-world production systems?',
                'options' => [
                    ['id' => 'a', 'text' => '**Ostrich Algorithm**: Ignore rare deadlocks altogether when prevention/avoidance overhead outweighs the cost of rare manual restarts (used by UNIX/Windows for many kernel tables/user apps).'],
                    ['id' => 'b', 'text' => '**Wait-For Graph cycle detection + victim abort** (used by InnoDB/PostgreSQL for row-level locks).'],
                    ['id' => 'c', 'text' => '**Lock-acquisition timeouts** (`pthread_mutex_timedlock` / lock-wait timeout) to break waits heuristically.'],
                    ['id' => 'd', 'text' => 'Converting all kernel mutexes into non-blocking `NOP`s.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Real systems choose pragmatically among the Ostrich Algorithm (for rare/expensive-to-prevent deadlocks), WFG cycle detection + transaction rollback (DBMS), and lock-wait timeouts. Ignoring mutual exclusion (`NOP`s) breaks correctness.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q16',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider a **Distributed Deadlock Detection** system using **edge-chasing (probe messages)** (Chandy-Misra-Haas) across nodes $N_1, N_2, N_3$. How does a probe `(initiator, sender, receiver)` detect a global cycle without a central coordinator?',
                'options' => [
                    ['id' => 'a', 'text' => 'When process $P_i$ starts waiting on remote $P_j$, $P_i$ sends probe `(i, i, j)`. Each blocked recipient forwards `(i, cur, next)` along its outgoing wait edges; if the probe ever returns to **`initiator == receiver`** ($i$), a distributed cycle involving $P_i$ is proven!'],
                    ['id' => 'b', 'text' => 'Every node broadcasts its entire RAM image every `10 ms`.'],
                    ['id' => 'c', 'text' => 'A probe increments a TTL counter until it exceeds the number of processes.'],
                    ['id' => 'd', 'text' => 'Edge-chasing detects only local single-node deadlocks.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Chandy-Misra-Haas sends lightweight 3-integer probe messages `(initiator, sender, receiver)` along remote wait-for edges. If `initiator` receives back a probe bearing its own ID as `initiator`, a closed wait-for cycle exists without false deadlocks from clock skew or stale global snapshots.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q17',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why can **naive central-coordinator snapshot** deadlock detection in a distributed system report **false (phantom) deadlocks**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because asynchronous message delays can cause the coordinator to combine an *old* wait edge $P_1 \to P_2$ (which $P_1$ already released) with a *new* wait edge $P_2 \to P_1$ from a later instant, fabricating a cycle that never existed simultaneously!'],
                    ['id' => 'b', 'text' => 'Because distributed systems cannot have cycles of odd length.'],
                    ['id' => 'c', 'text' => 'Because TCP drops probe packets silently without retransmission.'],
                    ['id' => 'd', 'text' => 'Because processes cannot release locks across network partitions.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Without a globally consistent snapshot (e.g., Chandy-Lamport markers or Lamport timestamps), merging asynchronous local WFG updates at different wall-clock times can stitch together non-overlapping wait edges into a phantom cycle, aborting healthy transactions needlessly.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q18',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A kernel subsystem locks a **tree** of directory inodes during `rename("/a/b/c", "/a/d/e")`. Why can locking parent before child (`top-down`) still deadlock if two `rename()` calls run concurrently, unless an extra lock or address-order rule is used?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because `rename()` must lock **both** source parent `/a/b` and destination parent `/a/d` (or ancestor/descendant across branches): Thread 1 locking `/a/b` then `/a/d` while Thread 2 locks `/a/d` then `/a/b` creates an AB-BA cycle!'],
                    ['id' => 'b', 'text' => 'Because tree edges always form cycles in Linux VFS.'],
                    ['id' => 'c', 'text' => 'Because `rename()` requires locking every inode in the entire filesystem.'],
                    ['id' => 'd', 'text' => 'Because child inodes have smaller inode numbers than parent inodes.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Locking strictly top-down prevents parent-child deadlocks, **except** cross-branch operations like `rename()` lock two distinct subtrees/directories (`src_dir` and `dst_dir`). Linux VFS solves this using a per-filesystem `s_vfs_rename_mutex` (plus ancestor-first locking when one is an ancestor of the other).',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q19',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In a RAG where **resource $R$ has 3 instances**, two processes $P_1, P_2$ hold 1 instance each and 1 instance is free (`Available = 1`). Suppose $P_1$ requests 2 more instances of $R$ (`Req = 2`) and $P_2$ requests 1 more instance of $R$ (`Req = 1`). Which statement is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both $P_1$ and $P_2$ are deadlocked because $P_1$ needs 2 and only 1 is free.'],
                    ['id' => 'b', 'text' => 'The system is **not deadlocked**: $P_2$ can receive the 1 free instance (`Req = 1 <= 1`), finish, and release its 2 instances so $P_1$ can acquire its needed 2 instances.'],
                    ['id' => 'c', 'text' => 'Deadlock occurs immediately unless $P_1$ releases its 1 held instance first.'],
                    ['id' => 'd', 'text' => 'Only $P_1$ is deadlocked while $P_2$ completes.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Since 1 instance is free, $P_2$ (`Req = 1`) can be granted its request, complete, and release 2 instances ($1$ original + $1$ granted), leaving 2 free instances for $P_1$ (`Req = 2`). Hence neither is deadlocked.',
            ],
            [
                'external_id' => 'CSE-OS-S09-Q20',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'When recovering from deadlock by **process termination**, suppose you abort processes **one at a time** (re-running the deadlock detection algorithm after each abort) versus **aborting all deadlocked processes at once**. What is the primary tradeoff?',
                'options' => [
                    ['id' => 'a', 'text' => 'One-at-a-time termination saves unnecessary work loss by preserving surviving processes once the cycle breaks, at the cost of running the $O(m \cdot n^2)$ detection check after each termination.'],
                    ['id' => 'b', 'text' => 'Aborting all at once takes longer to free resources than one-at-a-time.'],
                    ['id' => 'c', 'text' => 'One-at-a-time termination can fail to break a cycle if the graph is single-instance.'],
                    ['id' => 'd', 'text' => 'Aborting all at once only works for preemptible resources.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Aborting all deadlocked processes simultaneously is simple and immediate, but destroys substantial completed computation for processes that would have unblocked as soon as a single victim died. One-at-a-time termination minimizes wasted work at the expense of repeated detection passes.',
            ],
        ],
    ],
    [
        'set_number' => 10,
        'title' => 'Contiguous Memory, Fragmentation & Buddy Allocator',
        'focus_topic' => 'First/Best/Worst-fit, 50% rule, compaction, buddy & slab allocators',
        'topic_code' => 'memory_management',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S10-Q01',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A variable-partition contiguous memory system has five free holes in address order: `100 KB, 500 KB, 200 KB, 300 KB, 600 KB`. Four processes request memory in sequence: `212 KB, 417 KB, 112 KB, 426 KB`. Using the **Best-Fit** allocation strategy, what is the **total free memory remaining** (in KB) after all four requests are processed?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 533,
                'numeric_max' => 533,
                'explanation' => 'Under Best-Fit:
- `212 KB` $\to$ placed in `300 KB` hole (leaves `88 KB`).
- `417 KB` $\to$ placed in `500 KB` hole (leaves `83 KB`).
- `112 KB` $\to$ placed in `200 KB` hole (leaves `88 KB`).
- `426 KB` $\to$ placed in `600 KB` hole (leaves `174 KB`).
All 4 fit! Remaining holes: `100 + 83 + 88 + 88 + 174 = 533 KB` (consistent with $1700 - (212+417+112+426) = 533\text{ KB}$).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q02',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'For the exact same initial free holes (`100 KB, 500 KB, 200 KB, 300 KB, 600 KB`) and sequential requests (`212 KB, 417 KB, 112 KB, 426 KB`), which allocation algorithms **fail** to satisfy the final `426 KB` request?',
                'options' => [
                    ['id' => 'a', 'text' => 'First-Fit only'],
                    ['id' => 'b', 'text' => 'Worst-Fit only'],
                    ['id' => 'c', 'text' => 'Both **First-Fit** and **Worst-Fit**'],
                    ['id' => 'd', 'text' => 'Best-Fit and Worst-Fit'],
                ],
                'correct' => ['c'],
                'explanation' => '- **First-Fit**: `212 -> 500 (288)`, `417 -> 600 (183)`, `112 -> 288 (176)`. Remaining holes: `100, 176, 200, 300, 183` $\implies$ `426` cannot fit!
- **Worst-Fit**: `212 -> 600 (388)`, `417 -> 500 (83)`, `112 -> 388 (276)`. Remaining holes: `100, 83, 200, 300, 276` $\implies$ `426` cannot fit!
Only **Best-Fit** satisfies all 4 requests.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q03',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'A **Buddy System** allocator manages `1024 KB` of memory `[0, 1024)`. The following requests arrive in order:\n1. Allocate `A` (`70 KB`)\n2. Allocate `B` (`35 KB`)\n3. Allocate `C` (`80 KB`)\n\nHow many KB of **internal fragmentation** exist across all three allocated blocks `A, B, C` combined?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 135,
                'numeric_max' => 135,
                'explanation' => 'Buddy allocations round each request up to the smallest power of 2:
- `A`: `70 KB` $\to$ `128 KB` block (internal frag = $128 - 70 = 58\text{ KB}$).
- `B`: `35 KB` $\to$ `64 KB` block (internal frag = $64 - 35 = 29\text{ KB}$).
- `C`: `80 KB` $\to$ `128 KB` block (internal frag = $128 - 80 = 48\text{ KB}$).
Total internal fragmentation = $58 + 29 + 48 = 135\text{ KB}$.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q04',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Continuing the Buddy System trace on `1024 KB` (`[0, 1024)`):\n1. `A = 70 KB` gets `[0, 128)`.\n2. `B = 35 KB` gets `[128, 192)` (splitting `[128, 256)` into `[128, 192)` and `[192, 256)`).\n3. `C = 80 KB` gets `[256, 384)` (splitting `[256, 512)` into `[256, 384)` and `[384, 512)`).\n4. Now `A` is freed, and then `B` is freed.\n\nImmediately after `B` is freed, what is the **largest** contiguous free block (other than `[512, 1024)`) created by coalescing?',
                'options' => [
                    ['id' => 'a', 'text' => '`128 KB` at `[0, 128)` and `128 KB` at `[128, 256)` remain separate.'],
                    ['id' => 'b', 'text' => '`256 KB` at `[0, 256)` (`B` coalesces with `[192, 256)` to form `[128, 256)`, which then coalesces with its buddy `[0, 128)` to form `[0, 256)`).'],
                    ['id' => 'c', 'text' => '`512 KB` at `[0, 512)`'],
                    ['id' => 'd', 'text' => '`384 KB` at `[0, 384)`'],
                ],
                'correct' => ['b'],
                'explanation' => 'When `A` (`[0, 128)`) is freed, its buddy `[128, 256)` is still partially occupied by `B`, so no merge occurs yet. When `B` (`[128, 192)`) is freed, it merges with its free buddy `[192, 256)` into `[128, 256)`, which immediately merges with its free buddy `[0, 128)` to form a `256 KB` block `[0, 256)`. (`[256, 512)` cannot merge yet because `C` still holds `[256, 384)`.)',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q05',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In a Buddy System allocator with base address `0`, a free block of size `256 KB` starts at byte offset `524,288` (`512 KB`). What is the starting byte offset of its unique **buddy** block?',
                'options' => [
                    ['id' => 'a', 'text' => '`262,144` (`256 KB`)'],
                    ['id' => 'b', 'text' => '`786,432` (`768 KB`)'],
                    ['id' => 'c', 'text' => '`1,048,576` (`1024 KB`)'],
                    ['id' => 'd', 'text' => '`655,360` (`640 KB`)'],
                ],
                'correct' => ['b'],
                'explanation' => 'For a power-of-2 block of size $S = 2^k$ starting at aligned address $A$, its buddy\'s starting address is $A \oplus S$. Here $A = 512\text{ KB} = 524,288$ and $S = 256\text{ KB} = 262,144$, so $524,288 \oplus 262,144 = 524,288 + 262,144 = 786,432$ (`768 KB`). Notice `256 KB` and `512 KB` are NOT buddies because `[256, 512)` and `[512, 768)` belong to different `512 KB` halves!',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q06',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'According to Knuth\'s **50-percent rule** for variable-partition dynamic memory allocation under First-Fit at statistical equilibrium, if there are $N$ allocated blocks in memory, approximately how many free holes exist?',
                'options' => [
                    ['id' => 'a', 'text' => '$0.25 N$'],
                    ['id' => 'b', 'text' => '$0.5 N$ (so about $1/3$ of total blocks in memory are free holes)'],
                    ['id' => 'c', 'text' => '$N$'],
                    ['id' => 'd', 'text' => '$2 N$'],
                ],
                'correct' => ['b'],
                'explanation' => 'Knuth proved that when allocations and deallocations reach steady state (and exact-size matches are rare), half of deallocations merge with one neighbor, leaving the number of holes $H \approx \frac{1}{2} N$ (so total segments = $N + 0.5N = 1.5N$, meaning holes are $0.5N / 1.5N = 1/3$ of segments).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q07',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why does the **Linux Slab / SLUB allocator** layer on top of the Buddy Page Allocator instead of having kernel subsystems (`task_struct`, `inode`, `dentry`) allocate directly from the Buddy Allocator?',
                'options' => [
                    ['id' => 'a', 'text' => 'Buddy allocation works in power-of-2 page multiples ($\ge 4\text{ KB}$), causing massive **internal fragmentation** for small fixed-size kernel structs (e.g., 192-byte `dentry`), whereas Slab packs many same-type objects into a page-backed cache with zero per-object internal waste and keeps object constructors/destructors pre-initialized.'],
                    ['id' => 'b', 'text' => 'The Buddy Allocator cannot allocate physically contiguous pages.'],
                    ['id' => 'c', 'text' => 'The Slab allocator stores objects in swap space rather than RAM.'],
                    ['id' => 'd', 'text' => 'Slab objects bypass virtual memory completely using segmented addressing.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Allocating a 192-byte `dentry` via a 4 KB page-based buddy allocator would waste $>95\%$ of memory on internal fragmentation. The Slab/SLUB allocator obtains whole pages from the buddy allocator, carves them into exact-sized caches for frequent kernel objects, eliminates internal fragmentation, and caches initialized object states (plus per-CPU lockless fast paths in SLUB).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q08',
                'topic_code' => 'memory_management',
                'type' => 'mcq_multi',
                'stem' => 'Compare **Internal Fragmentation** and **External Fragmentation**. Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Pure variable-partition contiguous allocation (exact-size carving, no rounding) suffers from **external fragmentation**, whereas fixed-partition or power-of-2 Buddy allocation suffers from **internal fragmentation** (plus Buddy also has limited external fragmentation across non-buddy blocks).'],
                    ['id' => 'b', 'text' => 'Compaction eliminates **external fragmentation** in contiguous memory systems, provided process addresses are dynamically relocatable at execution time (via base/limit registers).'],
                    ['id' => 'c', 'text' => 'Pure paging (without huge pages) eliminates **external fragmentation** completely in physical RAM, leaving only internal fragmentation in the last page of each segment.'],
                    ['id' => 'd', 'text' => 'Best-Fit always produces strictly less external fragmentation than First-Fit across all workloads.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Statement (d) is a common misconception: Best-Fit often leaves behind tiny, unusable sliver holes, making external fragmentation *worse* on many real workloads than First-Fit (which leaves larger remaining chunks near the tail). Statements (a), (b), and (c) are completely accurate.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q09',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'A dynamic relocation system uses a **relocation (base) register** $R = 14000$ and a **limit register** $L = 3200$. If the CPU generates a logical address `3200`, what happens?',
                'options' => [
                    ['id' => 'a', 'text' => 'Physical address `17200` is accessed safely.'],
                    ['id' => 'b', 'text' => 'A hardware **addressing error trap** (segmentation fault) occurs because valid logical addresses for limit $L$ are strictly $0 \le \text{addr} < L$ (`< 3200`).'],
                    ['id' => 'c', 'text' => 'The hardware wraps `3200` around to physical address `14000`.'],
                    ['id' => 'd', 'text' => 'Physical address `3200` is accessed directly.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A limit register of $L = 3200$ specifies a region of $3200$ bytes spanning logical offsets `0` through `3199`. Accessing logical address `3200` fails the hardware check `logical_addr < limit` and raises an OS trap.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q10',
                'topic_code' => 'memory_management',
                'type' => 'numeric',
                'stem' => 'Suppose `256 MB` of physical memory `[0, 256)` is managed by contiguous allocation and currently holds 4 allocated partitions at intervals:
- $P_1$: `[0, 30)` (`30 MB`)
- $P_2$: `[30, 70)` (`40 MB`)
- $P_3$: `[100, 150)` (`50 MB`)
- $P_4$: `[200, 220)` (`20 MB`)

What is the **minimum** number of MB of memory that must be **copied** during compaction to coalesce all free space into a single contiguous hole (leaving all allocated partitions contiguous anywhere in RAM)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 70,
                'numeric_max' => 70,
                'explanation' => 'Total allocated memory is $30 + 40 + 50 + 20 = 140\text{ MB}$. Any compaction into a single contiguous `140 MB` region can keep at most one already-contiguous group of partitions stationary. The largest already-contiguous group is $P_1 + P_2$ at `[0, 70)` (`70 MB`), whereas $P_3$ is `50 MB` and $P_4$ is `20 MB`. Sliding $P_3$ to `[70, 120)` and $P_4$ to `[120, 140)` leaves `[140, 256)` free and copies only $50 + 20 = 70\text{ MB}$.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q11',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why does **Next-Fit** (which continues searching from the position of the *last* allocation rather than restarting at address `0`) often suffer **worse** performance near the start of memory than **First-Fit**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Next-Fit distributes allocations uniformly across memory, **breaking up the large contiguous hole** that typically accumulates at the high-address end under First-Fit, which can prevent a large subsequent request from fitting.'],
                    ['id' => 'b', 'text' => 'Next-Fit has $O(n^2)$ search time per allocation whereas First-Fit is $O(1)$.'],
                    ['id' => 'c', 'text' => 'Next-Fit cannot coalesce adjacent free holes on `free()`.'],
                    ['id' => 'd', 'text' => 'Next-Fit ignores holes smaller than `4 KB`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'First-Fit naturally packs smaller allocations near the low-address end, leaving large free blocks near the high-address end intact. Next-Fit sweeps cyclically across the entire arena, fragmenting large holes everywhere.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q12',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why is **compile-time** or **load-time** address binding incompatible with **memory compaction**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Compile-time and load-time binding embed literal physical addresses inside the process\'s instructions and pointers; moving the process to a different physical base address after startup breaks all embedded addresses unless **execution-time (dynamic)** hardware relocation is used.'],
                    ['id' => 'b', 'text' => 'Compile-time binding creates read-only data segments that cannot be copied.'],
                    ['id' => 'c', 'text' => 'Load-time binding only works on SSDs, not RAM.'],
                    ['id' => 'd', 'text' => 'Compaction deletes the symbol table generated at compile time.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Dynamic compaction slides running processes to new physical addresses at runtime. Only execution-time address binding (base/limit registers or paging MMU) translates logical addresses dynamically on every memory reference, letting the OS relocate a process simply by updating its base register or page table.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q13',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In a user-space heap allocator (`dlmalloc`/`glibc malloc`) using **boundary tags** (storing block size and an `in_use` bit in both a header and a footer of every chunk), why does a footer allow **$O(1)$ coalescing** on `free(p)`?',
                'options' => [
                    ['id' => 'a', 'text' => 'To merge with the **physically preceding** block in memory without traversing the free list from the head, `free(p)` reads the footer located immediately before `p`\'s header (`p - sizeof(footer)`) to inspect its status and jump directly to its start address (`p - prev_size`).'],
                    ['id' => 'b', 'text' => 'The footer stores a cryptographic checksum of the payload.'],
                    ['id' => 'c', 'text' => 'The footer eliminates internal fragmentation in `malloc(1)`.'],
                    ['id' => 'd', 'text' => 'The footer allows `free(p)` to skip updating the next block\'s header.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Finding the *next* physical neighbor only requires `p + size(p)`. Finding the *previous* physical neighbor in $O(1)$ requires knowing the previous block\'s size, which is why Knuth introduced boundary-tag footers at the end of free blocks (`glibc` even optimizes away the footer for *allocated* blocks via a `PREV_INUSE` bit in the next block\'s header!).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q14',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'What is the **worst-case** percentage of wasted space due to **internal fragmentation** inside a single Buddy System allocation (excluding tiny metadata headers)?',
                'options' => [
                    ['id' => 'a', 'text' => 'At most $25\%$'],
                    ['id' => 'b', 'text' => 'Approaching **$50\%$** (e.g., requesting $2^k + 1$ bytes allocates $2^{k+1}$ bytes, wasting $\frac{2^k - 1}{2^{k+1}} \to 50\%$)'],
                    ['id' => 'c', 'text' => 'Approaching $75\%$'],
                    ['id' => 'd', 'text' => 'At most $12.5\%$'],
                ],
                'correct' => ['b'],
                'explanation' => 'A request of size $2^k + 1$ forces rounding up to $2^{k+1}$, leaving $2^k - 1$ bytes unused inside the allocated block—nearly $50\%$ internal fragmentation.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q15',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Suppose a system uses **pure segmentation** (without paging), where a segment table maps `(segment_id, offset)` via `(base, limit)`. A process has 3 segments: Code (`base=1000, limit=400`), Data (`base=2000, limit=800`), Stack (`base=5000, limit=500`). What physical address corresponds to logical address `(segment=1, offset=750)` (0-indexed segments)?',
                'options' => [
                    ['id' => 'a', 'text' => '`2750`'],
                    ['id' => 'b', 'text' => '`1750`'],
                    ['id' => 'c', 'text' => 'Segmentation fault trap'],
                    ['id' => 'd', 'text' => '`5750`'],
                ],
                'correct' => ['a'],
                'explanation' => 'Segment `1` is Data (`base = 2000, limit = 800`). Since `offset = 750 < 800`, it is valid and translates to physical address `2000 + 750 = 2750`.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q16',
                'topic_code' => 'memory_management',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following statements about **pure segmentation** vs **pure paging** are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Pure segmentation aligns directly with the programmer\'s logical modules (code, heap, stack, shared library) and supports per-segment `R/W/X` protection and sharing naturally, whereas pure paging splits memory into fixed hardware-sized frames oblivious to logical boundaries.'],
                    ['id' => 'b', 'text' => 'Pure segmentation suffers from **external fragmentation**, whereas pure paging eliminates external fragmentation in physical RAM.'],
                    ['id' => 'c', 'text' => 'In pure segmentation, growing a segment dynamically may require relocating the entire segment if adjacent physical memory is occupied.'],
                    ['id' => 'd', 'text' => 'Pure segmentation requires zero segment-table memory lookup on memory accesses.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Segmentation models variable-sized logical regions (easy sharing/protection, external fragmentation, costly growth/relocation), whereas paging fixes frame size (no external fragmentation, small internal fragmentation). Statement (d) is false: segmentation requires checking the segment table (cached in segment descriptor registers or memory).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q17',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'Why does Linux\'s **Buddy Page Allocator** maintain free lists for `MAX_ORDER = 11` (orders $0$ through $10$, i.e., $1$ page up to $1024$ contiguous pages = $4\text{ MB}$ on $4\text{ KB}$ pages), and why can an allocation of `order = 10` fail even when `1 GB` of free memory exists in `order = 0`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because scattered single free pages that are not aligned, adjacent **buddies** cannot coalesce into a contiguous `4 MB` block—an example of external fragmentation across page frames!'],
                    ['id' => 'b', 'text' => 'Because `order = 0` pages belong exclusively to user space and cannot enter the kernel.'],
                    ['id' => 'c', 'text' => 'Because `order = 10` requires 1024 CPUs to allocate.'],
                    ['id' => 'd', 'text' => 'Because the Buddy Allocator never coalesces freed pages.'],
                ],
                'correct' => ['a'],
                'explanation' => 'If every second 4 KB page frame in a 1 GB region is pinned by unmovable kernel slabs, zero adjacent buddy pairs exist—so `order = 10` (contiguous 4 MB) fails despite 50% free RAM. Linux mitigates this with **mobility grouping** (`MIGRATE_UNMOVABLE`, `MIGRATE_MOVABLE`, `MIGRATE_RECLAIMABLE`) and `vmalloc()` (non-contiguous virtual mapping).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q18',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'In Linux kernel memory allocation, what is the key difference between **`kmalloc()`** and **`vmalloc()`**?',
                'options' => [
                    ['id' => 'a', 'text' => '`kmalloc()` guarantees **physically contiguous** (and virtually contiguous) pages suitable for DMA, whereas `vmalloc()` stitches together **physically scattered** page frames into a **virtually contiguous** kernel address range via kernel page tables.'],
                    ['id' => 'b', 'text' => '`vmalloc()` guarantees physical contiguity while `kmalloc()` does not.'],
                    ['id' => 'c', 'text' => '`kmalloc()` swaps objects to disk automatically, whereas `vmalloc()` locks them in L3 cache.'],
                    ['id' => 'd', 'text' => '`vmalloc()` can be called safely from hard interrupt handlers without restriction.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Hardware DMA engines without an IOMMU require physically contiguous buffers (`kmalloc` / `dma_alloc_coherent`). For large kernel buffers where only virtual contiguity is needed (e.g., loading kernel modules), `vmalloc()` succeeds even under heavy physical fragmentation by mapping arbitrary frames via kernel page tables (and cannot sleep-safely run inside hard IRQ context).',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q19',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'What is **"slab coloring"** in Bonwick\'s original Solaris Slab Allocator?',
                'options' => [
                    ['id' => 'a', 'text' => 'Adding small varying offsets (colors) at the start of different slabs of the same object cache so identical field offsets (e.g., lock words at offset 0 of every `inode`) map to **different CPU hardware cache sets** instead of thrashing the same cache line!'],
                    ['id' => 'b', 'text' => 'Assigning NUMA node IDs to pages based on process priority.'],
                    ['id' => 'c', 'text' => 'Tagging freed objects with `0xDEADBEEF` to detect use-after-free.'],
                    ['id' => 'd', 'text' => 'Separating read-only and read-write pages across page-table levels.'],
                ],
                'correct' => ['a'],
                'explanation' => 'If every page-aligned slab starts its first object at offset `0`, then the hot fields at offset `+0` of every first object across hundreds of slabs collide on the exact same direct-mapped or low-associativity L1/L2 cache sets. Slab coloring uses leftover slack bytes at the end of a slab as a staggered leading offset to spread objects evenly across CPU cache sets.',
            ],
            [
                'external_id' => 'CSE-OS-S10-Q20',
                'topic_code' => 'memory_management',
                'type' => 'mcq_single',
                'stem' => 'A variable-partition allocator maintains a free list sorted by **address**. When a process frees a block `[addr, addr + size)`, how many existing entries in the free list are checked for coalescing, and what are the four possible outcomes for the total number of free-list nodes?',
                'options' => [
                    ['id' => 'a', 'text' => 'Only the immediate predecessor and immediate successor on the address-sorted list are checked: total free nodes increases by `1` (no neighbors free), stays unchanged (merges with 1 neighbor), or decreases by `1` (bridges and merges with **both** neighbors).'],
                    ['id' => 'b', 'text' => 'All nodes in the free list must be scanned; total nodes always decreases by `1`.'],
                    ['id' => 'c', 'text' => 'Only the successor is checked; total nodes can decrease by at most `0`.'],
                    ['id' => 'd', 'text' => 'Only Best-Fit allocators can coalesce adjacent free holes.'],
                ],
                'correct' => ['a'],
                'explanation' => 'With an address-ordered free list (or boundary tags), freeing a block checks only its left and right physical neighbors: merging with neither adds 1 hole (`+1`), merging with left or right keeps count unchanged (`0`), and merging with both left and right unites two holes plus the freed block into one (`-1`).',
            ],
        ],
    ],
];
