<?php

return [
    [
        'set_number' => 1,
        'title' => 'Process States, PCB & fork-exec Trees',
        'focus_topic' => 'State transitions, fork/exec semantics, zombies, orphans & COW',
        'topic_code' => 'processes_and_threads',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S01-Q01',
                'topic_code' => 'processes_and_threads',
                'type' => 'numeric',
                'stem' => 'Consider the following C program executed on a POSIX-compliant OS where all `fork()` calls succeed:
```c
int main() {
    for (int i = 0; i < 3; i++) {
        if (fork() == 0) {
            fork();
        }
    }
    return 0;
}
```
How many **new** child processes are created in total during the execution of this program (excluding the initial process)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 26,
                'numeric_max' => 26,
                'explanation' => 'At the start of iteration $i$, let there be $N_i$ active processes ($N_0 = 1$). Each of the $N_i$ processes calls `fork()`, spawning $N_i$ children that receive `0` and enter the `if` body to call `fork()` once more, spawning another $N_i$ grandchildren. Neither parents, children, nor grandchildren `break`, so all $3N_i$ processes proceed to iteration $i+1$. Thus $N_3 = 3^3 = 27$ total processes exist at termination, meaning $27 - 1 = 26$ new processes were created.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q02',
                'topic_code' => 'processes_and_threads',
                'type' => 'numeric',
                'stem' => 'Assuming all `fork()` calls succeed, how many total processes (including the original parent) exist after executing:
```c
if (fork() && (fork() || fork())) {
    fork();
}
```',
                'options' => null,
                'correct' => null,
                'numeric_min' => 6,
                'numeric_max' => 6,
                'explanation' => 'Let $P_0$ be the initial process. The first `fork()` creates $C_1$: $C_1$ receives `0`, short-circuits `&&` to false, skips the body, and exits. $P_0$ gets a nonzero PID and evaluates `(fork() || fork())`. Its second `fork()` creates $C_2$: $P_0$ gets nonzero, short-circuits `||` to true without calling the third `fork()`, enters the body, and spawns $C_4$. Meanwhile $C_2$ gets `0` from the second `fork()` and must evaluate the third `fork()`, spawning $C_3$. $C_2$ gets nonzero, enters the body, and spawns $C_5$, while $C_3$ gets `0` and skips the body. Thus $P_0, C_1, C_2, C_3, C_4, C_5$ exist: $6$ processes in total.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q03',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'In a 7-state process model (New, Ready, Running, Blocked, Ready-Suspended, Blocked-Suspended, Terminated), which transition can occur **without** any explicit scheduler dispatch or disk swap-in/swap-out operation?',
                'options' => [
                    ['id' => 'a', 'text' => 'Blocked-Suspended $\to$ Ready-Suspended'],
                    ['id' => 'b', 'text' => 'Blocked-Suspended $\to$ Running'],
                    ['id' => 'c', 'text' => 'Ready-Suspended $\to$ Running'],
                    ['id' => 'd', 'text' => 'Running $\to$ Ready-Suspended via I/O wait'],
                ],
                'correct' => ['a'],
                'explanation' => 'When the event or I/O operation that a swapped-out process was waiting for completes (e.g., an interrupt wakes the wait queue entry), the kernel updates its state in its PCB from Blocked-Suspended to Ready-Suspended while its memory image remains swapped out on secondary storage. Transitioning to Running requires swapping the process back into main memory (Ready-Suspended $\to$ Ready) and then being dispatched.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q04',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_multi',
                'stem' => 'Consider a process $P$ calling `fork()` followed immediately by `execve()` in the child $C$ on a modern UNIX/Linux kernel using Copy-on-Write (COW). Which of the following statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Before `execve()`, the kernel marks writable private pages in both $P$ and $C$ as read-only in their page tables so a write triggers a page-fault COW copy.'],
                    ['id' => 'b', 'text' => 'If $P$ writes to its heap after `fork()` and before `C` calls `execve()`, $C$ sees the unmodified pre-`fork()` heap value.'],
                    ['id' => 'c', 'text' => 'Calling `execve()` preserves $C$\'s open file descriptors that do not have `FD_CLOEXEC` set, as well as $C$\'s PID.'],
                    ['id' => 'd', 'text' => '`execve()` preserves the child\'s virtual memory mappings from $P$ and only replaces the text segment.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Under COW `fork()`, parent and child initially share physical frames marked read-only; any write causes a protection fault that allocates a private physical frame, keeping address spaces isolated so $C$ never sees $P$\'s post-`fork` private heap writes. `execve()` replaces the entire user-space address space (text, data, heap, stack) with the new executable image—falsifying (d)—while preserving the PID and open file descriptors without `FD_CLOEXEC`.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q05',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Consider the following C snippet using fully buffered `stdout`:
```c
int main() {
    setvbuf(stdout, NULL, _IOFBF, 1024);
    printf("A");
    fork();
    printf("B");
    return 0;
}
```
Assuming `fork()` succeeds and neither process crashes, what is printed to the output stream?',
                'options' => [
                    ['id' => 'a', 'text' => '`ABB`'],
                    ['id' => 'b', 'text' => '`ABAB` (or interleaved equivalent with two `A`s and two `B`s)'],
                    ['id' => 'c', 'text' => '`AAB`'],
                    ['id' => 'd', 'text' => '`AB`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Because `stdout` is explicitly set to full buffering (`_IOFBF`), `"A"` stays in the user-space stdio buffer and is not flushed via `write(2)` before `fork()`. `fork()` duplicates the entire user-space memory including the buffered `"A"`. Both parent and child subsequently append `"B"` to their own buffers and flush `"AB"` at normal `return` from `main()`, yielding `"ABAB"` (two `A`s and two `B`s).',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q06',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Why does a zombie process still occupy an entry in the kernel\'s process table even after releasing all of its user-space memory, open file descriptors, and address space?',
                'options' => [
                    ['id' => 'a', 'text' => 'To hold its exit status and resource usage statistics until its parent reaps it via `wait()`/`waitpid()`.'],
                    ['id' => 'b', 'text' => 'Because its kernel thread continues executing background I/O flush operations until `SIGKILL` is delivered.'],
                    ['id' => 'c', 'text' => 'To allow the child to be restarted in-place if the parent calls `execve()`.'],
                    ['id' => 'd', 'text' => 'Because page tables can only be deallocated by the parent process in user mode.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Upon `exit()`, the kernel frees the process\'s virtual memory (`mm_struct`), open files, and other heavy resources, but retains the minimal task/process-table entry containing the PID, exit code, and CPU usage statistics so the parent can retrieve them via `wait()` or `waitpid()`. Only after reaping (or reparenting to `init`/subreaper and reaping there) is the slot released.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q07',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A daemon process creates a child, and the parent exits immediately **before** the child finishes. Which statement accurately describes the child\'s fate on POSIX/Linux systems?',
                'options' => [
                    ['id' => 'a', 'text' => 'The child is immediately terminated with `SIGHUP` by the kernel.'],
                    ['id' => 'b', 'text' => 'The child becomes an orphan, is reparented to `init` (PID 1) or the nearest child subreaper, and when it later exits, its new parent reaps it so it does not stay a zombie permanently.'],
                    ['id' => 'c', 'text' => 'The child becomes a permanent zombie as soon as the parent calls `exit()`.'],
                    ['id' => 'd', 'text' => 'The child\'s PID changes to match PID 1\'s process group and its open file descriptors are closed.'],
                ],
                'correct' => ['b'],
                'explanation' => 'When a parent exits while children are still running, the children are reparented to PID 1 (`init`/`systemd`) or a designated `PR_SET_CHILD_SUBREAPER`. The child continues running normally (its PID and FDs do not change), and when it eventually exits, the new parent calls `wait()` to prevent a permanent zombie.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q08',
                'topic_code' => 'processes_and_threads',
                'type' => 'numeric',
                'stem' => 'Consider the following C program where all `fork()` calls succeed and `wait(NULL)` blocks until one child terminates:
```c
int main() {
    int x = 1;
    if (fork() == 0) {
        x += 2;
        if (fork() == 0) {
            x += 4;
            printf("%d ", x);
            exit(0);
        }
        wait(NULL);
        printf("%d ", x);
        exit(0);
    }
    wait(NULL);
    printf("%d\n", x);
    return 0;
}
```
What is the sum of the three integers printed to `stdout`?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 11,
                'numeric_max' => 11,
                'explanation' => 'Parent $P$ starts with `x = 1` and forks child $C_1$. $P$ waits for $C_1$. $C_1$ increments its own `x` to `1 + 2 = 3` and forks grandchild $C_2$, then waits for $C_2$. $C_2$ increments its own `x` to `3 + 4 = 7`, prints `7`, and exits. $C_1$ wakes up with its untouched `x = 3`, prints `3`, and exits. $P$ wakes up with its untouched `x = 1` and prints `1`. The printed numbers are `7`, `3`, `1`, whose sum is $7 + 3 + 1 = 11$.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q09',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'What happens if a child created via `vfork()` returns from the function that called `vfork()` (instead of calling `_exit()` or `execve()`) while the parent is suspended?',
                'options' => [
                    ['id' => 'a', 'text' => 'The kernel automatically performs a COW copy of the stack frame so both parent and child run safely.'],
                    ['id' => 'b', 'text' => 'Undefined behavior occurs, typically corrupting the shared stack frame and causing the parent to crash upon resumption.'],
                    ['id' => 'c', 'text' => 'The parent receives `ECHILD` from `vfork()` and aborts cleanly.'],
                    ['id' => 'd', 'text' => '`vfork()` blocks the child until the parent calls `wait()`, preventing stack corruption.'],
                ],
                'correct' => ['b'],
                'explanation' => '`vfork()` suspends the parent and lets the child execute directly on the **parent\'s** address space and stack without copying page tables. If the child modifies stack variables or returns from the calling function, it overwrites the stack frame and saved return address that the parent will use once resumed, resulting in severe undefined behavior.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q10',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A process $P$ calls `fork()` to spawn child $C$. Before $C$ exits, $P$ closes all file descriptors except `0, 1, 2` and executes `signal(SIGCHLD, SIG_IGN);` (POSIX.1-2001 behavior). When $C$ terminates, what happens?',
                'options' => [
                    ['id' => 'a', 'text' => '$C$ remains a zombie until $P$ calls `waitpid(-1, NULL, WNOHANG)`.'],
                    ['id' => 'b', 'text' => 'The kernel automatically reaps $C$ without creating a zombie, and if $P$ later calls `wait()`, it returns `-1` with `errno = ECHILD` once no unwaited children remain.'],
                    ['id' => 'c', 'text' => '$C$ is reparented to PID 1 immediately upon `signal(SIGCHLD, SIG_IGN)`.'],
                    ['id' => 'd', 'text' => 'The kernel sends `SIGKILL` to $P$ because ignoring `SIGCHLD` violates POSIX job control.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Under POSIX.1-2001 (and modern Linux/BSD), explicitly setting `SIGCHLD` disposition to `SIG_IGN` (or setting `SA_NOCLDWAIT`) instructs the kernel not to transform terminating children into zombies; they are discarded immediately, and `wait()` fails with `ECHILD` when no unwaited children exist.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q11',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Which of the following is stored in a process\'s **kernel-mode** stack rather than its user-mode stack or global text segment?',
                'options' => [
                    ['id' => 'a', 'text' => 'Arguments passed to `main(int argc, char **argv)`'],
                    ['id' => 'b', 'text' => 'The saved user-mode CPU register context (`pt_regs` / trap frame) pushed upon a system call or hardware interrupt'],
                    ['id' => 'c', 'text' => 'Dynamically allocated objects from `malloc()`'],
                    ['id' => 'd', 'text' => 'Environment variables (`environ`)'],
                ],
                'correct' => ['b'],
                'explanation' => 'Each process/kernel-thread has a dedicated per-task kernel stack. When a trap, system call, or interrupt switches the CPU from user mode to kernel mode, the hardware and kernel entry stub switch to this kernel stack and push the user-mode register state (`RIP`, `RSP`, `RFLAGS`, general-purpose registers) plus kernel call frames. `argc/argv`, `environ`, and `malloc()` live in user-space virtual memory.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q12',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_multi',
                'stem' => 'Consider a process $P$ calling `fork()` to create $C$. Immediately after `fork()` returns (and before any `execve()`), which properties are **identical** between $P$ and $C$?',
                'options' => [
                    ['id' => 'a', 'text' => 'Virtual addresses of global variables and stack locals'],
                    ['id' => 'b', 'text' => 'Open file description offsets (current read/write cursor of inherited file descriptors)'],
                    ['id' => 'c', 'text' => 'Return value of `getpid()`'],
                    ['id' => 'd', 'text' => 'Pending signal mask (`sigpending`) inherited from before `fork()`'],
                ],
                'correct' => ['a', 'b'],
                'explanation' => 'After `fork()`, $C$ inherits an identical virtual address layout (same virtual addresses for globals and stack locals, though mapped via private/COW pages) and shares the kernel open file descriptions (hence sharing file offsets) with $P$. However, `getpid()` returns distinct PIDs, and by POSIX semantics the child\'s pending signal set is cleared to empty after `fork()`.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q13',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A process $P$ opens a file `log.txt` with `O_WRONLY | O_CREAT | O_TRUNC`, writes `"HEAD"`, and then calls `fork()`. The parent writes `"PAR"` and the child writes `"CHD"` without calling `lseek()`. Assuming atomic `write()` calls, what can `log.txt` contain?',
                'options' => [
                    ['id' => 'a', 'text' => 'Either `HEADPAR` or `HEADCHD` because child overwrites parent\'s offset 4'],
                    ['id' => 'b', 'text' => 'Either `HEADPARCHD` or `HEADCHDPAR` because both descriptors reference the same kernel open file description and shared file offset'],
                    ['id' => 'c', 'text' => '`PARHEADCHD` because `fork()` resets the parent\'s offset to 0'],
                    ['id' => 'd', 'text' => 'Always `HEADPARCHD` because the parent always runs first after `fork()`'],
                ],
                'correct' => ['b'],
                'explanation' => '`fork()` duplicates the file descriptor table entries so that both parent and child descriptors point to the **same** open file description (`struct file` in Linux). Thus, the current file offset (`f_pos = 4` after `"HEAD"`) is shared; whichever process runs `write()` first advances the shared offset from 4 to 7, and the other writes starting at offset 7. Scheduling order after `fork()` is non-deterministic.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q14',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A shell runs a pipeline `cmd1 | cmd2` in the background (`cmd1 | cmd2 &`). If the user subsequently types `Ctrl+C` in the terminal, why are `cmd1` and `cmd2` NOT terminated by `SIGINT`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Background processes automatically block `SIGINT` via `sigprocmask()` inside `fork()`.'],
                    ['id' => 'b', 'text' => 'The terminal driver delivers `SIGINT` only to the terminal\'s **foreground process group**, whereas the shell placed `cmd1` and `cmd2` into a separate background process group.'],
                    ['id' => 'c', 'text' => '`SIGINT` can only be delivered to processes in the Running state, and background jobs are Suspended.'],
                    ['id' => 'd', 'text' => 'Pipes intercept `SIGINT` and convert it into `SIGPIPE`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'POSIX job control associates a controlling terminal with a single foreground process group ID (`tcsetpgrp`). Pressing `Ctrl+C` causes the tty line discipline to send `SIGINT` exclusively to processes belonging to that foreground process group. Background pipelines live in their own process group.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q15',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A process calls `execl("/bin/ls", "ls", "-l", NULL)` and the binary `/bin/ls` does not exist. What happens next?',
                'options' => [
                    ['id' => 'a', 'text' => 'The calling process terminates immediately with exit code 127.'],
                    ['id' => 'b', 'text' => '`execl()` returns `-1` to the calling process with `errno` set to `ENOENT`, and the original process image continues executing the line after `execl()`.'],
                    ['id' => 'c', 'text' => 'The kernel replaces the address space with a stub process that raises `SIGSEGV`.'],
                    ['id' => 'd', 'text' => 'A zombie process is created and `wait()` returns `-1`.'],
                ],
                'correct' => ['b'],
                'explanation' => '`exec*` family calls only return if an error occurs (such as `ENOENT` or `EACCES`), in which case the kernel has not torn down the caller\'s address space yet, returns `-1`, sets `errno`, and execution resumes in the original program.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q16',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Why can a **medium-term scheduler** transition a process from Ready to Ready-Suspended, whereas the **short-term scheduler** never performs this transition?',
                'options' => [
                    ['id' => 'a', 'text' => 'The short-term scheduler only runs in user mode and lacks permission to touch page tables.'],
                    ['id' => 'b', 'text' => 'The medium-term scheduler manages the degree of multiprogramming by swapping processes out to disk when memory pressure is high, while the short-term scheduler only selects which in-memory Ready process gets the CPU next.'],
                    ['id' => 'c', 'text' => 'The short-term scheduler only operates on `New` processes before PCB allocation.'],
                    ['id' => 'd', 'text' => 'Swapping out a process destroys its PCB, which only the long-term scheduler can recreate.'],
                ],
                'correct' => ['b'],
                'explanation' => 'The short-term (CPU) scheduler runs very frequently (milliseconds) to pick the next Ready process for CPU dispatch. The medium-term scheduler (swapper) adjusts the resident set of active processes by swapping processes out to backing store (`Suspended`) to relieve memory contention or adjust the job mix.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q17',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'In a parent process, a `SIGCHLD` handler calls `wait(NULL)` once per invocation. If 5 children exit at nearly the same instant while `SIGCHLD` is already pending or masked inside the handler, what bug occurs?',
                'options' => [
                    ['id' => 'a', 'text' => 'All 5 children are killed again with `SIGCHLD`.'],
                    ['id' => 'b', 'text' => 'Standard `SIGCHLD` signals are coalesced (not queued), so the handler may run fewer than 5 times and leave unreaped zombie children unless it loops with `waitpid(-1, &status, WNOHANG)`.'],
                    ['id' => 'c', 'text' => '`wait(NULL)` causes a deadlock because `SIGCHLD` cannot be caught during `wait()`.'],
                    ['id' => 'd', 'text' => 'The kernel delivers `SIGCHLD` once per zombie every second until `wait()` returns `-1`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Standard UNIX signals (1–31) are tracked via a per-process pending bitmask rather than a FIFO queue. Multiple `SIGCHLD` deliveries while `SIGCHLD` is masked collapse into a single pending bit. A single `wait(NULL)` per handler call therefore misses extra terminated children; the standard fix is `while (waitpid(-1, &st, WNOHANG) > 0) {}`.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q18',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A program calls `fork()` in a parent that holds `200 MB` of anonymous writable pages (`150 MB` clean/zeroed or untouched since demand-allocation, `50 MB` actively dirtied). Immediately after `fork()`, before either process writes anything, approximately how much **additional** physical RAM is consumed for the child\'s user pages?',
                'options' => [
                    ['id' => 'a', 'text' => '`200 MB` for an eager full copy of all virtual pages'],
                    ['id' => 'b', 'text' => '`50 MB` for the dirty pages only'],
                    ['id' => 'c', 'text' => 'Close to `0 MB` for user data pages (only the kernel `task_struct`, `mm_struct`, and duplicated page tables are allocated)'],
                    ['id' => 'd', 'text' => '`150 MB` because clean pages cannot be shared across processes'],
                ],
                'correct' => ['c'],
                'explanation' => 'With Copy-on-Write `fork()`, existing resident physical frames are shared between parent and child with read-only PTE permissions, and untouched demand-zero pages have no physical frames at all. Only the kernel descriptors (`task_struct`, `mm_struct`, `vm_area_struct`s) and the child\'s page-table pages consume new physical memory initially.',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q19',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_multi',
                'stem' => 'Suppose parent $P$ spawns child $C$ via `fork()`, and $C$ terminates by executing `exit(42)`. When $P$ calls `waitpid(C, &status, 0)`, which expressions evaluate to TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => '`WIFEXITED(status)` is nonzero'],
                    ['id' => 'b', 'text' => '`WEXITSTATUS(status) == 42`'],
                    ['id' => 'c', 'text' => '`status == 42` on little-endian Linux x86-64'],
                    ['id' => 'd', 'text' => '`WIFSIGNALED(status)` is zero'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'The `status` integer filled by `waitpid` packs termination flags and exit codes into distinct bitfields (on Linux, the exit code occupies bits 8–15, so `exit(42)` produces `status == 42 << 8 == 10752`, not `42`). Therefore `WIFEXITED(status)` is true, `WEXITSTATUS(status)` extracts `42`, and `WIFSIGNALED(status)` is false (`0`).',
            ],
            [
                'external_id' => 'CSE-OS-S01-Q20',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Consider a tree of processes formed by executing `fork(); fork(); fork();` sequentially in `main()` without any `if` statements. What is the maximum depth of the process tree (counting the initial process as depth 0) and the number of leaf processes?',
                'options' => [
                    ['id' => 'a', 'text' => 'Depth 3 and 4 leaves'],
                    ['id' => 'b', 'text' => 'Depth 3 and 8 total processes, of which 4 are leaves (those with 0 children)'],
                    ['id' => 'c', 'text' => 'Depth 2 and 7 leaves'],
                    ['id' => 'd', 'text' => 'Depth 3 and 1 leaf'],
                ],
                'correct' => ['b'],
                'explanation' => 'Three sequential `fork()` calls produce $2^3 = 8$ total processes. The initial process $P_0$ creates 3 children (depth 1): one at `fork` #1, one at #2, one at #3. Only the child created at `fork` #1 goes on to execute `fork` #2 and `fork` #3, reaching depth 3 (its child at #2 creates a depth-3 grandchild at #3). Across all 8 processes, the 4 processes created during the 3rd `fork()` never call `fork()` themselves, so exactly 4 processes have 0 children (leaves) and the maximum depth is 3.',
            ],
        ],
    ],
    [
        'set_number' => 2,
        'title' => 'Kernel vs User Threads, Signals & IPC',
        'focus_topic' => 'M:1/1:1/M:N threading, async-signal safety, pipes, shm & futexes',
        'topic_code' => 'processes_and_threads',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S02-Q01',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A process uses a pure **Many-to-One (user-level)** thread library on a 16-core machine. One thread executes a synchronous `read()` syscall on a regular disk file that misses the page cache, while 15 other user threads are runnable. What happens?',
                'options' => [
                    ['id' => 'a', 'text' => 'The kernel schedules the remaining 15 user threads onto the other 15 cores.'],
                    ['id' => 'b', 'text' => 'The entire process blocks in the kernel until the disk I/O completes, stalling all 15 runnable user threads.'],
                    ['id' => 'c', 'text' => 'The user-level thread scheduler intercepts the disk interrupt and switches threads inside kernel mode.'],
                    ['id' => 'd', 'text' => 'Only the calling thread blocks; the user-level scheduler continues running on core 0.'],
                ],
                'correct' => ['b'],
                'explanation' => 'In a pure Many-to-One model, the kernel sees only a single kernel schedulable entity (LWP/process). A blocking system call puts that single kernel entity to sleep, preventing the user-space runtime from executing any of the other 15 user-level threads until the syscall returns.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q02',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Why does calling `malloc()` inside a POSIX signal handler create a subtle deadlock or heap-corruption bug even in a **single-threaded** program?',
                'options' => [
                    ['id' => 'a', 'text' => 'Signal handlers run in kernel mode where user-space heap pointers are invalid.'],
                    ['id' => 'b', 'text' => 'The signal may interrupt the main execution while it holds an internal `malloc` heap lock or is mid-update of free-list pointers; calling `malloc()` re-entrantly inside the handler then self-deadlocks or corrupts allocator metadata.'],
                    ['id' => 'c', 'text' => '`malloc()` internally calls `fork()`, which is forbidden inside signal handlers.'],
                    ['id' => 'd', 'text' => 'Signal handlers share no virtual address space with `main()`.'],
                ],
                'correct' => ['b'],
                'explanation' => '`malloc()` is NOT async-signal-safe. Because a signal asynchronously preempts normal execution on the same thread\'s stack, if it arrives while `malloc()`/`free()` is mutating heap arenas or holding a non-reentrant mutex, calling `malloc()` inside the handler will self-deadlock on the lock or corrupt internal metadata.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q03',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following resources are **shared** among all threads created by `pthread_create()` within the same Linux process (1:1 NPTL model)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Open file descriptor table (`files_struct`)'],
                    ['id' => 'b', 'text' => 'Thread-specific `errno` variable'],
                    ['id' => 'c', 'text' => 'Signal handler dispositions (`sigaction` table)'],
                    ['id' => 'd', 'text' => 'Per-thread signal mask (`pthread_sigmask`)'],
                ],
                'correct' => ['a', 'c'],
                'explanation' => 'Threads within a process share the address space (text, data, heap), open file descriptor table, working directory, and process-wide signal handler dispositions (`sigaction`). Each thread maintains its own stack, registers, thread-local `errno` (via TLS), and its own independent blocked-signal mask (`pthread_sigmask`).',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q04',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'What is the core architectural mechanism introduced by **Scheduler Activations** to solve the blocking-syscall problem of user-level threads without full 1:1 thread overhead?',
                'options' => [
                    ['id' => 'a', 'text' => 'Converting all syscalls into spin-polling loops in user space'],
                    ['id' => 'b', 'text' => 'Kernel **upcalls** that notify the user-space thread scheduler whenever a virtual processor blocks in the kernel or becomes unblocked, handing it a fresh virtual processor'],
                    ['id' => 'c', 'text' => 'Sharing one single kernel stack across all threads of all processes'],
                    ['id' => 'd', 'text' => 'Disabling timer interrupts while any user thread is in the ready queue'],
                ],
                'correct' => ['b'],
                'explanation' => 'Scheduler activations (Anderson et al.) couple an M:N user-level scheduler with kernel upcalls: when a kernel thread carrying a user thread blocks (e.g., on page fault or I/O), the kernel performs an upcall with a new activation/virtual processor to the user runtime so it can save the blocked thread\'s state and schedule another runnable user thread.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q05',
                'topic_code' => 'processes_and_threads',
                'type' => 'numeric',
                'stem' => 'A pipe is created on Linux where `PIPE_BUF = 4096` bytes and total pipe capacity is `65536` bytes. Two writer processes $W_1$ and $W_2$ each execute a single `write(fd, buf, 3000)` concurrently while a reader drains the pipe in `1000`-byte chunks. How many bytes of $W_1$\'s message are guaranteed to be contiguous (uninterleaved with $W_2$\'s bytes) in the pipe stream?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3000,
                'numeric_max' => 3000,
                'explanation' => 'POSIX guarantees that `write()` requests to a pipe of size $\le \text{PIPE\_BUF}$ ($3000 \le 4096$) are atomic: all $3000$ bytes of $W_1$ are written contiguously without interleaving with $W_2$\'s write, regardless of the chunk size used by the reader.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q06',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Consider a process $P$ with one open anonymous pipe (`fd[0]` read end, `fd[1]` write end). $P$ calls `fork()` to create child $C$. $P$ intends to write to $C$ and exit, while $C$ loops `while (read(fd[0], buf, N) > 0)`. If $P$ closes `fd[1]` and exits, yet $C$ **hangs forever** in `read()`, what is the most likely bug?',
                'options' => [
                    ['id' => 'a', 'text' => 'Pipes automatically reopen after `fork()` unless `O_CLOEXEC` is set.'],
                    ['id' => 'b', 'text' => '$C$ forgot to close its own inherited copy of the write end `fd[1]`, so the kernel still sees an open writer and never sends EOF to `read()`.'],
                    ['id' => 'c', 'text' => '$P$ forgot to flush `fd[1]` with `fsync()` before exiting.'],
                    ['id' => 'd', 'text' => '`read()` returns `-EPIPE` instead of `0` when all writers close.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A `read()` on a pipe returns `0` (EOF) only when **every** file descriptor referring to the write end across **all** processes is closed. Since $C$ inherited both `fd[0]` and `fd[1]`, if $C$ does not close `fd[1]`, it keeps the pipe\'s write end open and blocks indefinitely waiting for data from itself.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q07',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'In a multi-threaded POSIX process, a thread executes an instruction that triggers `SIGSEGV` (invalid memory dereference), while another thread sends `SIGTERM` to the process via `kill(getpid(), SIGTERM)`. How does the kernel target delivery?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both `SIGSEGV` and `SIGTERM` are delivered to arbitrary threads that do not mask them.'],
                    ['id' => 'b', 'text' => '`SIGSEGV` is synchronous and thread-directed (delivered strictly to the faulting thread), whereas `SIGTERM` sent via `kill()` is process-directed and delivered to any thread in the process not masking `SIGTERM`.'],
                    ['id' => 'c', 'text' => 'Both are delivered exclusively to the main thread (`tid == pid`).'],
                    ['id' => 'd', 'text' => '`SIGTERM` is converted to `SIGKILL` if any thread masks it.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Hardware-fault signals (`SIGSEGV`, `SIGFPE`, `SIGILL`, `SIGBUS`) and `pthread_kill()` are thread-directed and must be delivered to the specific thread that caused or was targeted by them. Process-directed signals (via `kill()`) can be handled by any thread whose `pthread_sigmask` leaves that signal unblocked.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q08',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Why is **futex** (fast user-space mutex) on Linux substantially faster than System V semaphores in the uncontended case?',
                'options' => [
                    ['id' => 'a', 'text' => 'Futexes bypass virtual memory and write directly to physical addresses.'],
                    ['id' => 'b', 'text' => 'Acquiring or releasing an uncontended futex only executes an atomic user-space instruction (e.g., `LOCK CMPXCHG`) on a shared 32-bit word without trapping into the kernel; the `futex()` syscall is invoked only on contention to sleep/wake.'],
                    ['id' => 'c', 'text' => 'Futexes disable preemption in user space via `cli`/`sti`.'],
                    ['id' => 'd', 'text' => 'Futexes avoid cache coherence traffic across CPU cores.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A futex stores its lock state in a 32-bit user-space integer. In the common uncontended fast path, lock acquisition and release require only a single user-space atomic RMW operation—zero system call overhead. Only when contention occurs (`FUTEX_WAIT` / `FUTEX_WAKE`) does a thread enter the kernel wait queue.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q09',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A parent maps a 4 KB region using `void *p = mmap(NULL, 4096, PROT_READ|PROT_WRITE, MAP_SHARED|MAP_ANONYMOUS, -1, 0);` and then calls `fork()`. After `fork()`, the child writes `99` to `*(int *)p`, and the parent reads `*(int *)p` after `wait(NULL)`. What value does the parent read, and why?',
                'options' => [
                    ['id' => 'a', 'text' => '`0`, because `MAP_ANONYMOUS` mappings are always Copy-on-Write across `fork()`.'],
                    ['id' => 'b', 'text' => '`99`, because `MAP_SHARED` disables Copy-on-Write for that region so parent and child share the underlying anonymous physical page.'],
                    ['id' => 'c', 'text' => 'Triggers `SIGBUS`, because `MAP_SHARED | MAP_ANONYMOUS` is illegal without a file descriptor.'],
                    ['id' => 'd', 'text' => '`0`, because `fork()` unmaps anonymous pages in the child.'],
                ],
                'correct' => ['b'],
                'explanation' => '`MAP_SHARED | MAP_ANONYMOUS` is a standard Linux/BSD technique for creating shared memory between related processes without a backing file. Unlike `MAP_PRIVATE`, `MAP_SHARED` mappings are not marked COW across `fork()`, so writes by the child to the shared physical frame are directly visible to the parent.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q10',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'In Linux, `pthread_create()` invokes the `clone()` system call. Which combination of `clone()` flags is **essential** to create a POSIX thread rather than a `fork()`-style process?',
                'options' => [
                    ['id' => 'a', 'text' => '`CLONE_VM` only; threads still keep separate file tables and PIDs/TGIDs.'],
                    ['id' => 'b', 'text' => '`CLONE_VM | CLONE_FS | CLONE_FILES | CLONE_SIGHAND | CLONE_THREAD`'],
                    ['id' => 'c', 'text' => '`CLONE_VFORK | CLONE_NEWPID`'],
                    ['id' => 'd', 'text' => '`CLONE_PTRACE | CLONE_UNTRACED`'],
                ],
                'correct' => ['b'],
                'explanation' => 'POSIX threads share virtual memory (`CLONE_VM`), filesystem root/cwd (`CLONE_FS`), file descriptor table (`CLONE_FILES`), signal handlers (`CLONE_SIGHAND`), and belong to the same thread group (`CLONE_THREAD`, sharing the same TGID returned by `getpid()`).',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q11',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_multi',
                'stem' => 'Which statements regarding POSIX signals are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Calling `sigaction()` to ignore `SIGKILL` or `SIGSTOP` fails with `EINVAL`.'],
                    ['id' => 'b', 'text' => 'Real-time signals (`SIGRTMIN` to `SIGRTMAX`) are queued in FIFO order rather than coalesced, and can carry an integer or pointer payload via `sigqueue()`.'],
                    ['id' => 'c', 'text' => 'When a signal handler installed with `sigaction()` (without `SA_NODEFER`) executes, the caught signal is automatically blocked until the handler returns.'],
                    ['id' => 'd', 'text' => 'Changing a `volatile int` variable (rather than `volatile sig_atomic_t`) inside a signal handler is always atomic on 64-bit architectures and safe against tearing.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => '`SIGKILL` and `SIGSTOP` cannot be caught, blocked, or ignored (`EINVAL`). Real-time signals (`SIGRTMIN..SIGRTMAX`) support queuing and `sigval` payloads. By default `sigaction` adds the delivered signal to the thread\'s mask during handler execution unless `SA_NODEFER` is set. Statement (d) is false: C guarantees single-instruction atomic access without tearing only for `volatile sig_atomic_t` (or `_Atomic` types).',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q12',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Why does writing to a pipe whose **read end has been closed** by all processes behave differently from reading from a pipe whose write end has been closed?',
                'options' => [
                    ['id' => 'a', 'text' => 'Writing raises `SIGPIPE` (and if caught/ignored, returns `-1` with `errno = EPIPE`), whereas reading returns `0` (EOF).'],
                    ['id' => 'b', 'text' => 'Writing blocks until a new reader opens the pipe, whereas reading raises `SIGPIPE`.'],
                    ['id' => 'c', 'text' => 'Both return `0` and set `errno = EPIPE`.'],
                    ['id' => 'd', 'text' => 'Writing discards bytes silently into `/dev/null`, whereas reading returns `-1` with `errno = EAGAIN`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'When all write ends are closed and the pipe buffer is empty, `read()` cleanly returns `0` (EOF). Conversely, writing to a pipe with no readers would lose data silently, so the kernel sends `SIGPIPE` to the writer (default action: terminate) and fails `write()` with `EPIPE` if `SIGPIPE` is ignored or caught.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q13',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Compare a **System V / POSIX shared memory** IPC channel against a **UNIX domain socket** for transferring 100 MB messages between two local processes. Which statement accurately identifies the primary performance difference?',
                'options' => [
                    ['id' => 'a', 'text' => 'UNIX domain sockets require zero kernel crossings, whereas shared memory traps into the kernel on every byte read.'],
                    ['id' => 'b', 'text' => 'Shared memory maps the same physical frames into both processes\' page tables, avoiding data copies after setup (requiring only explicit synchronization), whereas UNIX domain sockets copy data from sender user space $\to$ kernel skb $\to$ receiver user space.'],
                    ['id' => 'c', 'text' => 'Shared memory enforces strict FIFO message framing in hardware, whereas UNIX domain sockets do not.'],
                    ['id' => 'd', 'text' => 'UNIX domain sockets use DMA over PCIe loopback, making them faster than shared memory for 100 MB payloads.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Shared memory is the fastest IPC mechanism for bulk data transfer because once mapped via `mmap`/`shmat`, reads and writes occur at memory speed with zero kernel copies; processes only coordinate synchronization (e.g., via futexes or semaphores). Socket/pipe IPC requires two memory copies across user-kernel boundaries.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q14',
                'topic_code' => 'processes_and_threads',
                'type' => 'numeric',
                'stem' => 'An application has 4 CPU cores. Each request consists of `10 ms` of independent CPU work followed by `30 ms` of blocking network I/O (not consuming CPU). Suppose the application uses a **1:1** threading model with a thread pool of size $T = 16$, and context-switch/synchronization overhead is negligible. What is the maximum sustained throughput of the system in **requests per second**?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 400,
                'numeric_max' => 400,
                'explanation' => 'Each request requires `10 ms` of CPU time and `40 ms` total wall-clock latency (`10 ms` CPU + `30 ms` I/O). By CPU capacity alone, 4 cores can execute at most $4 / 0.010 = 400$ req/s. By Little\'s Law with 16 threads, $16 / 0.040 = 400$ req/s (the pool size 16 saturates all 4 cores: $4 \times (1 + 30/10) = 16$). Hence the maximum throughput is $400$ requests/second.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q15',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'In an **M:N** (hybrid) threading model with $M = 100$ user threads multiplexed onto $N = 4$ kernel threads on an 8-core CPU, what is the maximum number of user threads from this process that can execute **in parallel** at the exact same instant?',
                'options' => [
                    ['id' => 'a', 'text' => '8'],
                    ['id' => 'b', 'text' => '100'],
                    ['id' => 'c', 'text' => '4'],
                    ['id' => 'd', 'text' => '1'],
                ],
                'correct' => ['c'],
                'explanation' => 'The OS kernel only schedules kernel threads (LWPs) onto CPU cores. Even though 8 cores exist and 100 user threads are runnable, only $N = 4$ kernel threads exist for the process, so at most $\min(N, \text{cores}) = \min(4, 8) = 4$ user threads can run simultaneously.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q16',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'A process uses `fork()` in one thread while **another thread** in the same process currently holds a `pthread_mutex_t` protecting a global log queue. After `fork()`, the child process attempts to lock that same mutex before calling `execve()`. What happens?',
                'options' => [
                    ['id' => 'a', 'text' => 'The kernel automatically releases all `pthread_mutex_t` locks in the child during `fork()`.'],
                    ['id' => 'b', 'text' => 'The child **deadlocks forever**, because `fork()` only clones the calling thread into the child; the thread that held the mutex no longer exists in the child to unlock it.'],
                    ['id' => 'c', 'text' => 'The mutex enters a priority-inheritance mode and transfers ownership to the child.'],
                    ['id' => 'd', 'text' => 'The child receives `EOWNERDEAD` from `pthread_mutex_lock()`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'POSIX `fork()` duplicates only the thread that invoked `fork()`. All other threads vanish in the child\'s address space, leaving any user-space mutexes they held permanently locked in the child\'s COW memory. Thus calling non-async-signal-safe functions (like `malloc` or locking user mutexes) between `fork()` and `execve()` in a multithreaded process risks deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q17',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Which IPC mechanism persists in the kernel even after **all** processes that created or opened it terminate (until explicitly unlinked or system reboot)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Anonymous pipe created via `pipe()`'],
                    ['id' => 'b', 'text' => 'Unnamed POSIX semaphore via `sem_init()` in process-private memory'],
                    ['id' => 'c', 'text' => 'POSIX named shared memory (`shm_open()`) and System V message queues (`msgget()`)'],
                    ['id' => 'd', 'text' => '`socketpair(AF_UNIX, SOCK_STREAM, 0, sv)`'],
                ],
                'correct' => ['c'],
                'explanation' => 'Anonymous pipes, `socketpair`s, and memory-based `sem_init` semaphores have process persistence (destroyed when the last referencing process exits). System V IPC objects (`msgget`, `shmget`, `semget`) and POSIX named IPC objects (`shm_open`, `mq_open`, `sem_open`) have kernel persistence and remain until explicitly removed (`shm_unlink`, `msgctl(..., IPC_RMID)`) or reboot.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q18',
                'topic_code' => 'processes_and_threads',
                'type' => 'numeric',
                'stem' => 'A single-core CPU uses user-level threads (M:1) where a user-level thread switch costs `2 µs`, and a kernel-level (1:1) thread switch costs `20 µs`. A process runs 500 thread switches between two threads without doing any blocking syscalls, plus 10 timer-driven kernel context switches to other processes. How much total time (in **µs**) is spent in thread/process switching overhead under the **M:1** model?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 1200,
                'numeric_max' => 1200,
                'explanation' => 'Under the M:1 model, the 500 internal thread switches happen entirely in user space at $500 \times 2\ \mu\text{s} = 1000\ \mu\text{s}$. The 10 kernel context switches to other processes cost $10 \times 20\ \mu\text{s} = 200\ \mu\text{s}$. Total switching overhead is $1000 + 200 = 1200\ \mu\text{s}$.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q19',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_multi',
                'stem' => 'Why does changing a thread\'s **Thread-Local Storage (`__thread` / `thread_local`)** variable NOT require acquiring a mutex across threads?',
                'options' => [
                    ['id' => 'a', 'text' => 'Each thread has a distinct virtual memory region (or thread pointer offset via `%fs`/`%gs` on x86-64) backing its TLS variables.'],
                    ['id' => 'b', 'text' => 'The compiler emits hardware transactional memory instructions around every TLS access.'],
                    ['id' => 'c', 'text' => 'Reads and writes by thread $T_1$ to its TLS slot never alias the physical/virtual addresses of thread $T_2$\'s TLS slot (unless $T_1$ explicitly passes a pointer to it).'],
                    ['id' => 'd', 'text' => 'TLS variables are stored in read-only pages of the ELF `.rodata` section.'],
                ],
                'correct' => ['a', 'c'],
                'explanation' => 'Each thread gets its own private TLS block referenced through a dedicated thread-pointer register (`%fs` base on Linux x86-64, `TPIDR_EL0` on ARM64). Because distinct threads map distinct addresses for the same TLS symbol, there is no data race unless a thread explicitly leaks the address of its TLS variable to another thread.',
            ],
            [
                'external_id' => 'CSE-OS-S02-Q20',
                'topic_code' => 'processes_and_threads',
                'type' => 'mcq_single',
                'stem' => 'Consider a blocking `read()` system call interrupted by a caught signal whose `sigaction` flags **do NOT** include `SA_RESTART`. What does `read()` return if no bytes had been read yet?',
                'options' => [
                    ['id' => 'a', 'text' => '`0` (indicating temporary EOF)'],
                    ['id' => 'b', 'text' => '`-1` with `errno` set to `EINTR`'],
                    ['id' => 'c', 'text' => '`-1` with `errno` set to `EAGAIN`'],
                    ['id' => 'd', 'text' => 'The kernel automatically restarts `read()` once the handler returns.'],
                ],
                'correct' => ['b'],
                'explanation' => 'When a slow/blocking syscall (such as `read` on a pipe, socket, or terminal) is interrupted by a signal handler installed without `SA_RESTART` before transferring any data, the kernel aborts the wait, runs the signal handler, and returns `-1` with `errno = EINTR`.',
            ],
        ],
    ],
    [
        'set_number' => 3,
        'title' => 'CPU Scheduling Basics, SJF & SRTF',
        'focus_topic' => 'Preemptive/non-preemptive metrics, burst prediction & RR overhead',
        'topic_code' => 'cpu_scheduling',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S03-Q01',
                'topic_code' => 'cpu_scheduling',
                'type' => 'numeric',
                'stem' => 'Four processes arrive with the following arrival times and CPU burst times (in ms):
- $P_1$: arrival = $0$, burst = $8$
- $P_2$: arrival = $1$, burst = $4$
- $P_3$: arrival = $2$, burst = $9$
- $P_4$: arrival = $3$, burst = $5$

Using **Shortest Remaining Time First (SRTF)** scheduling (with zero context-switch overhead), what is the **average waiting time** (in ms)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 6.5,
                'numeric_max' => 6.5,
                'explanation' => 'Trace of SRTF:
- $[0,1]$: $P_1$ runs (rem $8 \to 7$).
- At $t=1$, $P_2$ arrives (burst $4 < 7$), preempting $P_1$. $[1,5]$: $P_2$ runs to completion (rem $0$ at $t=5$).
- At $t=5$, ready queue has $P_1$ (rem $7$), $P_3$ (rem $9$), $P_4$ (rem $5$). $P_4$ has shortest remaining time ($5$) and runs $[5,10]$, completing at $t=10$.
- $[10,17]$: $P_1$ (rem $7 < 9$) completes at $t=17$.
- $[17,26]$: $P_3$ completes at $t=26$.
Waiting times ($\text{CT} - \text{AT} - \text{BT}$): $P_1 = 17-0-8 = 9$, $P_2 = 5-1-4 = 0$, $P_3 = 26-2-9 = 15$, $P_4 = 10-3-5 = 2$. Average = $(9+0+15+2)/4 = 26/4 = 6.5\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q02',
                'topic_code' => 'cpu_scheduling',
                'type' => 'numeric',
                'stem' => 'Five processes arrive at the same time ($t = 0$) or at staggered times:
- $P_1$: arrival = $0$, burst = $7$
- $P_2$: arrival = $2$, burst = $4$
- $P_3$: arrival = $4$, burst = $1$
- $P_4$: arrival = $5$, burst = $4$

Under **non-preemptive SJF** scheduling, what is the **total turnaround time** ($\sum \text{TAT}_i$) across all 4 processes (in ms)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 32,
                'numeric_max' => 32,
                'explanation' => 'Under non-preemptive SJF:
- At $t=0$, only $P_1$ is ready; it runs $[0,7]$ ($\text{CT}_1 = 7$, $\text{TAT}_1 = 7 - 0 = 7$).
- At $t=7$, $P_2(4), P_3(1), P_4(4)$ have all arrived. $P_3$ (burst $1$) runs $[7,8]$ ($\text{CT}_3 = 8$, $\text{TAT}_3 = 8 - 4 = 4$).
- Next $P_2$ and $P_4$ tie at burst $4$; tie-breaking by earlier arrival gives $P_2$ $[8,12]$ ($\text{TAT}_2 = 12 - 2 = 10$) and $P_4$ $[12,16]$ ($\text{TAT}_4 = 16 - 5 = 11$). (Even if $P_4$ ran before $P_2$, $\text{TAT}_4 + \text{TAT}_2 = 7 + 14 = 21$ remains unchanged.)
Total turnaround time = $7 + 4 + 10 + 11 = 32\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q03',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'A CPU uses **Round Robin** scheduling with time quantum $q = 4\text{ ms}$ and **context switch overhead** $s = 1\text{ ms}$ (incurred only when switching *between different* processes). Four processes arrive at $t = 0$ with bursts: $P_1 = 6$, $P_2 = 5$, $P_3 = 2$, $P_4 = 3$ (tie-break in ready queue order $P_1, P_2, P_3, P_4$). What is the completion time of $P_2$?',
                'options' => [
                    ['id' => 'a', 'text' => '$18\text{ ms}$'],
                    ['id' => 'b', 'text' => '$19\text{ ms}$'],
                    ['id' => 'c', 'text' => '$20\text{ ms}$'],
                    ['id' => 'd', 'text' => '$21\text{ ms}$'],
                ],
                'correct' => ['d'],
                'explanation' => 'Trace with $q = 4$, $s = 1$ between distinct processes (initial queue $[P_1, P_2, P_3, P_4]$):
- $[0,4]$: $P_1$ runs (rem $2$), re-enqueues $\to$ $[P_2, P_3, P_4, P_1]$; switch $[4,5]$.
- $[5,9]$: $P_2$ runs (rem $1$), re-enqueues $\to$ $[P_3, P_4, P_1, P_2]$; switch $[9,10]$.
- $[10,12]$: $P_3$ runs and finishes (rem $0$); switch $[12,13]$.
- $[13,16]$: $P_4$ runs and finishes (rem $0$); switch $[16,17]$.
- $[17,19]$: $P_1$ runs and finishes (rem $0$); switch $[19,20]$.
- $[20,21]$: $P_2$ runs its remaining $1\text{ ms}$ and completes at $t = 21\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q04',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Exponential averaging $\tau_{n+1} = \alpha t_n + (1 - \alpha)\tau_n$ is used to predict the next CPU burst. Suppose initial estimate $\tau_0 = 10\text{ ms}$, smoothing factor $\alpha = 0.5$, and the observed actual bursts are $t_0 = 6\text{ ms}$, $t_1 = 4\text{ ms}$, $t_2 = 8\text{ ms}$. What is the predicted value $\tau_3$?',
                'options' => [
                    ['id' => 'a', 'text' => '$6.0\text{ ms}$'],
                    ['id' => 'b', 'text' => '$7.0\text{ ms}$'],
                    ['id' => 'c', 'text' => '$6.5\text{ ms}$'],
                    ['id' => 'd', 'text' => '$7.5\text{ ms}$'],
                ],
                'correct' => ['b'],
                'explanation' => 'Compute iteratively with $\alpha = 0.5$:
- $\tau_1 = 0.5(6) + 0.5(10) = 8\text{ ms}$.
- $\tau_2 = 0.5(4) + 0.5(8) = 6\text{ ms}$.
- $\tau_3 = 0.5(8) + 0.5(6) = 7\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q05',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Suppose $n$ independent processes reside in memory, and each process spends fraction $p$ of its time waiting for I/O. If a system requires CPU utilization to be **at least $90\%$** ($1 - p^n \ge 0.90$) and each process has $p = 0.6$, what is the **minimum** number of processes $n$ required?',
                'options' => [
                    ['id' => 'a', 'text' => '3'],
                    ['id' => 'b', 'text' => '4'],
                    ['id' => 'c', 'text' => '5'],
                    ['id' => 'd', 'text' => '6'],
                ],
                'correct' => ['c'],
                'explanation' => 'We need $1 - 0.6^n \ge 0.90 \iff 0.6^n \le 0.10$. Checking integer powers: $0.6^4 = 0.1296 > 0.10$ ($87.04\%$ utilization), whereas $0.6^5 = 0.07776 \le 0.10$ ($92.224\%$ utilization). Thus $n = 5$ is the minimum.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q06',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following statements about classical CPU scheduling algorithms are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Under Shortest Remaining Time First (SRTF), if every process arrives at $t = 0$, SRTF produces the exact same schedule (up to tie-breaking) as non-preemptive SJF.'],
                    ['id' => 'b', 'text' => 'SRTF minimizes the average waiting time over all preemptive and non-preemptive single-CPU schedules for a given workload.'],
                    ['id' => 'c', 'text' => 'Round Robin always gives strictly lower average turnaround time than FCFS for equal-burst jobs.'],
                    ['id' => 'd', 'text' => 'FCFS can suffer from the **convoy effect**, where many short I/O-bound processes wait behind one long CPU-bound process, lowering both I/O and CPU utilization.'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'When all jobs arrive at $t=0$, remaining time never drops below an unarrived job\'s burst because no later arrivals exist, so SRTF never preempts and matches SJF. By an exchange argument, SRTF is provably optimal for average waiting time (and average turnaround time). FCFS suffers from the convoy effect. Statement (c) is false: for equal-burst jobs arriving at $t=0$, FCFS finishes each job earlier on average than Round Robin, which delays all jobs until near the end.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q07',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Under **Highest Response Ratio Next (HRRN)** scheduling, where $\text{Response Ratio} = \frac{W + S}{S}$ ($W$: waiting time so far, $S$: expected service/burst time), what happens to a very long job ($S = 100$) when a continuous stream of short jobs ($S = 2$) arrives?',
                'options' => [
                    ['id' => 'a', 'text' => 'The long job starves forever, identical to non-preemptive SJF.'],
                    ['id' => 'b', 'text' => 'As $W$ grows, the long job\'s response ratio increases linearly ($1 + W/100$), eventually exceeding $1$ and beating newly arrived short jobs, so HRRN is starvation-free.'],
                    ['id' => 'c', 'text' => 'Short jobs preempt the long job whenever its response ratio drops below $1$.'],
                    ['id' => 'd', 'text' => 'HRRN minimizes average waiting time identically to SRTF.'],
                ],
                'correct' => ['b'],
                'explanation' => 'HRRN is a non-preemptive scheduling policy with built-in aging: a newly arrived job has $W=0 \implies RR = 1$, whereas a waiting long job\'s response ratio grows without bound as $1 + W/S$. Once $W \ge 100$, even its ratio ($2.0$) exceeds any newly arrived job ($1.0$), preventing starvation.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q08',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In Round Robin scheduling with $n$ ready processes that all arrive at $t = 0$ and each has CPU burst $B = k \cdot q$ (for integer $k \ge 1$, zero switch cost), what is the **average response time** across the $n$ processes?',
                'options' => [
                    ['id' => 'a', 'text' => '$\frac{(n - 1)q}{2}$'],
                    ['id' => 'b', 'text' => '$\frac{n q}{2}$'],
                    ['id' => 'c', 'text' => '$\frac{(k - 1)nq}{2}$'],
                    ['id' => 'd', 'text' => '$(n - 1)q$'],
                ],
                'correct' => ['a'],
                'explanation' => 'Response time is the delay from arrival ($t=0$) to the **first** time a process receives the CPU. Process $i \in \{0, 1, \dots, n-1\}$ first runs at $t = i \cdot q$. Therefore the average response time is $\frac{1}{n}\sum_{i=0}^{n-1} i q = \frac{(n-1)q}{2}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q09',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Consider a CPU scheduler where a process can receive negative waiting time under which condition?',
                'options' => [
                    ['id' => 'a', 'text' => 'Only when priority aging exceeds the maximum priority'],
                    ['id' => 'b', 'text' => 'Never; waiting time in standard scheduling ($\text{Turnaround Time} - \text{Service Time}$) is always $\ge 0$ for every valid schedule'],
                    ['id' => 'c', 'text' => 'Whenever a process performs asynchronous I/O'],
                    ['id' => 'd', 'text' => 'Only under preemptive Round Robin when $q > \text{burst}$'],
                ],
                'correct' => ['b'],
                'explanation' => 'A process cannot start executing before it arrives ($\text{start} \ge \text{arrival}$), and it must run for its full CPU burst $S$ before completing, so $\text{CT} \ge \text{AT} + S$. Thus $\text{Waiting Time} = \text{CT} - \text{AT} - S \ge 0$ always.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q10',
                'topic_code' => 'cpu_scheduling',
                'type' => 'numeric',
                'stem' => 'Consider a Round Robin system where **each context switch** between two running slices costs $s = 1\text{ ms}$, and the time quantum is $q = 9\text{ ms}$. Suppose every job in a long-running batch has burst time $27\text{ ms}$ (3 quanta of $9\text{ ms}$ each, with context switches occurring after every $9\text{ ms}$ slice). What is the percentage of CPU time wasted on context switching (to the nearest integer)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 10,
                'numeric_max' => 10,
                'explanation' => 'Every $9\text{ ms}$ of useful CPU execution is followed by $1\text{ ms}$ of context-switch overhead (even after the 3rd slice when switching to the next ready job). Thus each $10\text{ ms}$ cycle performs $9\text{ ms}$ of work and $1\text{ ms}$ of overhead, so $\frac{1}{9+1} = 10\%$ of CPU time is wasted.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q11',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Four processes arrive at $t=0$ with bursts $10, 10, 10, 10\text{ ms}$ under Round Robin with $q = 2\text{ ms}$ (zero switch cost). Compare its **average turnaround time** to FCFS on the exact same workload.',
                'options' => [
                    ['id' => 'a', 'text' => 'RR average TAT = $25\text{ ms}$, FCFS average TAT = $25\text{ ms}$'],
                    ['id' => 'b', 'text' => 'RR average TAT = $37\text{ ms}$, FCFS average TAT = $25\text{ ms}$'],
                    ['id' => 'c', 'text' => 'RR average TAT = $25\text{ ms}$, FCFS average TAT = $37\text{ ms}$'],
                    ['id' => 'd', 'text' => 'RR average TAT = $40\text{ ms}$, FCFS average TAT = $25\text{ ms}$'],
                ],
                'correct' => ['b'],
                'explanation' => 'Under FCFS, completion times are $10, 20, 30, 40$, so average TAT = $(10+20+30+40)/4 = 25\text{ ms}$. Under RR ($q=2$), after 4 rounds ($t=32$) every process has $2\text{ ms}$ left. In round 5, they finish at $34, 36, 38, 40$, giving average TAT = $(34+36+38+40)/4 = 37\text{ ms}$. Round Robin sacrifices turnaround time for responsiveness.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q12',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Suppose process $P_1$ (burst $6$) arrives at $0$, $P_2$ (burst $2$) arrives at $1$, and $P_3$ (burst $1$) arrives at $2$. Under **SRTF**, if the tie-breaking rule favors the *currently running* process when remaining times are equal, how many **context switches** (excluding initial dispatch at $t=0$ and final exit) occur?',
                'options' => [
                    ['id' => 'a', 'text' => '2'],
                    ['id' => 'b', 'text' => '3'],
                    ['id' => 'c', 'text' => '4'],
                    ['id' => 'd', 'text' => '1'],
                ],
                'correct' => ['b'],
                'explanation' => 'Trace:
- $[0,1]$: $P_1$ runs (rem $5$).
- At $t=1$, $P_2$ arrives (burst $2 < 5$) $\to$ **Switch 1** ($P_1 \to P_2$).
- $[1,2]$: $P_2$ runs (rem $1$).
- At $t=2$, $P_3$ arrives (burst $1$). Since $P_2$ has rem $1 == 1$ and tie-break favors the currently running process, $P_2$ continues $[2,3]$ and finishes!
- At $t=3$, $P_3$ (rem $1 < 5$) is dispatched $\to$ **Switch 2** ($P_2 \to P_3$).
- $[3,4]$: $P_3$ finishes.
- At $t=4$, $P_1$ (rem $5$) resumes $\to$ **Switch 3** ($P_3 \to P_1$) and finishes at $t=9$.
Total mid-schedule switches = $3$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q13',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following scheduling policies can cause **indefinite starvation** of a CPU-bound process if short or higher-priority jobs keep arriving?',
                'options' => [
                    ['id' => 'a', 'text' => 'Non-preemptive Shortest Job First (SJF)'],
                    ['id' => 'b', 'text' => 'Shortest Remaining Time First (SRTF)'],
                    ['id' => 'c', 'text' => 'Strict fixed-priority preemptive scheduling without aging'],
                    ['id' => 'd', 'text' => 'Round Robin with fixed quantum $q > 0$'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'SJF, SRTF, and fixed-priority scheduling without aging can all starve long or low-priority jobs indefinitely when shorter or higher-priority jobs keep arriving. Round Robin cycles through the ready queue fairly and guarantees bounded wait per quantum.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q14',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Consider a **preemptive priority** scheduler (lower number = higher priority):
- $P_1$: arrival $0$, burst $4$, priority $2$
- $P_2$: arrival $1$, burst $3$, priority $1$
- $P_3$: arrival $2$, burst $2$, priority $3$
- $P_4$: arrival $3$, burst $1$, priority $1$ (tie-break: FCFS)

What is the waiting time of $P_1$?',
                'options' => [
                    ['id' => 'a', 'text' => '$3\text{ ms}$'],
                    ['id' => 'b', 'text' => '$4\text{ ms}$'],
                    ['id' => 'c', 'text' => '$5\text{ ms}$'],
                    ['id' => 'd', 'text' => '$6\text{ ms}$'],
                ],
                'correct' => ['b'],
                'explanation' => 'Trace:
- $[0,1]$: $P_1$ runs (rem $3$).
- At $t=1$, $P_2$ (prio $1 < 2$) preempts $P_1$. $[1,4]$: $P_2$ runs to completion (at $t=3$, $P_4$ arrives with prio $1$, tying $P_2$; FCFS keeps $P_2$ running).
- $[4,5]$: $P_4$ (prio $1$) runs and finishes.
- $[5,8]$: $P_1$ (prio $2 < 3$) resumes and completes at $t=8$.
- $[8,10]$: $P_3$ completes.
Waiting time of $P_1$ = $\text{CT}_1 - \text{AT}_1 - \text{BT}_1 = 8 - 0 - 4 = 4\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q15',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Suppose $n$ jobs arrive at $t = 0$ with CPU burst times $b_1, b_2, \dots, b_n$. Under **LJF (Longest Job First, non-preemptive)** compared to **SJF**, which statement is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'LJF maximizes the average waiting time among all non-idling schedules when all jobs arrive at $t = 0$.'],
                    ['id' => 'b', 'text' => 'LJF minimizes the maximum lateness across all jobs.'],
                    ['id' => 'c', 'text' => 'LJF and SJF always have the same makespan (total completion time of the last job) only if all bursts are equal.'],
                    ['id' => 'd', 'text' => 'LJF reduces average turnaround time whenever bursts follow an exponential distribution.'],
                ],
                'correct' => ['a'],
                'explanation' => 'For $n$ jobs arriving at $t=0$, any non-idling non-preemptive schedule completes the last job at $\sum b_i$ (same makespan), and total waiting time is $\sum_{k=1}^{n} (n - k) b_{\pi(k)}$. By the rearrangement inequality, sorting $b$ ascending (SJF) minimizes this weighted sum while sorting $b$ descending (LJF) maximizes it.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q16',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In Round Robin scheduling, as the time quantum $q \to \infty$ (with $q$ larger than every process\'s maximum CPU burst), Round Robin degenerates into which algorithm?',
                'options' => [
                    ['id' => 'a', 'text' => 'SJF'],
                    ['id' => 'b', 'text' => 'FCFS'],
                    ['id' => 'c', 'text' => 'SRTF'],
                    ['id' => 'd', 'text' => 'Processor Sharing (ideal multitasking)'],
                ],
                'correct' => ['b'],
                'explanation' => 'When $q$ exceeds the longest CPU burst, no process is ever preempted by a quantum expiration; each dispatched process runs to completion in the FIFO order of the ready queue, which is identical to FCFS. (Conversely, as $q \to 0$ with zero switch cost, RR approaches ideal Processor Sharing.)',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q17',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'An interactive process $I$ repeatedly alternates between `1 ms` CPU bursts and `19 ms` user/I/O waits, while two batch processes $B_1, B_2$ each need `100 ms` continuous CPU. All three run under **Round Robin with $q = 10\text{ ms}$**. Roughly how long can $I$ wait for the CPU after its I/O completes in the worst case?',
                'options' => [
                    ['id' => 'a', 'text' => '$1\text{ ms}$'],
                    ['id' => 'b', 'text' => '$10\text{ ms}$'],
                    ['id' => 'c', 'text' => '$20\text{ ms}$'],
                    ['id' => 'd', 'text' => '$200\text{ ms}$'],
                ],
                'correct' => ['c'],
                'explanation' => 'When $I$ finishes I/O and enters the back of the RR ready queue, both $B_1$ and $B_2$ may be ahead of it and each can consume a full $10\text{ ms}$ quantum before yielding, giving a worst-case wait of $2 \times 10 = 20\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q18',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'A system runs **SJF** using predicted bursts $\tau$. Suppose a process is actually CPU-bound with constant burst $20\text{ ms}$, while $\tau_0 = 5\text{ ms}$ and $\alpha = 0.25$. After how many observed bursts will the predicted estimate $\tau_n$ first exceed $12\text{ ms}$?',
                'options' => [
                    ['id' => 'a', 'text' => '2 bursts'],
                    ['id' => 'b', 'text' => '3 bursts'],
                    ['id' => 'c', 'text' => '4 bursts'],
                    ['id' => 'd', 'text' => '5 bursts'],
                ],
                'correct' => ['b'],
                'explanation' => 'Compute $\tau_n = 20 - (20 - \tau_0)(1 - \alpha)^n = 20 - 15(0.75)^n$:
- $\tau_1 = 20 - 15(0.75) = 8.75$
- $\tau_2 = 20 - 15(0.5625) = 11.5625$
- $\tau_3 = 20 - 15(0.421875) = 13.671875 > 12$.
Thus after 3 bursts ($\tau_3$), the prediction exceeds $12\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q19',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Which transition is **never** performed by a non-preemptive CPU scheduler?',
                'options' => [
                    ['id' => 'a', 'text' => 'Running $\to$ Terminated'],
                    ['id' => 'b', 'text' => 'Running $\to$ Waiting (Blocked on I/O)'],
                    ['id' => 'c', 'text' => 'Running $\to$ Ready (upon timer interrupt or higher-priority arrival)'],
                    ['id' => 'd', 'text' => 'Waiting $\to$ Ready'],
                ],
                'correct' => ['c'],
                'explanation' => 'A non-preemptive scheduler allows the running process to retain the CPU until it voluntarily yields (terminates or blocks on I/O/wait). Forced preemption from Running back to Ready on timer ticks or higher-priority arrivals only exists in preemptive schedulers.',
            ],
            [
                'external_id' => 'CSE-OS-S03-Q20',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In a Round Robin schedule with $q = 3\text{ ms}$, processes arrive as:
- $P_1$: arrival $0$, burst $5$
- $P_2$: arrival $1$, burst $3$
- $P_3$: arrival $2$, burst $4$

Assuming that if a new process arrives at the **exact same instant** another process\'s quantum expires, the **newly arrived** process enters the ready queue **before** the preempted process is re-enqueued, what is the completion time of $P_1$?',
                'options' => [
                    ['id' => 'a', 'text' => '$8\text{ ms}$'],
                    ['id' => 'b', 'text' => '$10\text{ ms}$'],
                    ['id' => 'c', 'text' => '$11\text{ ms}$'],
                    ['id' => 'd', 'text' => '$12\text{ ms}$'],
                ],
                'correct' => ['c'],
                'explanation' => 'Trace:
- $[0,3]$: $P_1$ runs (rem $2$). During this, $P_2$ arrives at $t=1$, $P_3$ arrives at $t=2$. At $t=3$, queue is $[P_2, P_3, P_1]$.
- $[3,6]$: $P_2$ runs and finishes at $t=6$. Queue: $[P_3, P_1]$.
- $[6,9]$: $P_3$ runs (rem $1$). Queue: $[P_1, P_3]$.
- $[9,11]$: $P_1$ runs for remaining $2\text{ ms}$ and finishes at $t=11$! (Then $P_3$ finishes at $12$).',
            ],
        ],
    ],
    [
        'set_number' => 4,
        'title' => 'MLFQ, CFS, Real-Time & Priority Inversion',
        'focus_topic' => 'Multi-level feedback queues, Linux CFS vruntime, EDF/RMS & PIP/PCP',
        'topic_code' => 'cpu_scheduling',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S04-Q01',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In a classic **Multi-Level Feedback Queue (MLFQ)** where a job is only demoted when it consumes an entire time slice continuously (and retains its priority if it yields for I/O before the slice ends), how can a malicious CPU-bound program **game** the scheduler?',
                'options' => [
                    ['id' => 'a', 'text' => 'By issuing a quick dummy I/O call (e.g., `write` to `/dev/null` or `usleep`) just before its time slice expires, thereby staying at the highest priority queue indefinitely'],
                    ['id' => 'b', 'text' => 'By spawning one thread per priority level'],
                    ['id' => 'c', 'text' => 'By setting its nice value to `-20` without root privileges'],
                    ['id' => 'd', 'text' => 'By executing `yield()` at the start of its quantum to get promoted twice'],
                ],
                'correct' => ['a'],
                'explanation' => 'If an MLFQ resets a job\'s slice budget every time it yields for I/O, a CPU-bound job can consume $99\%$ of its quantum, issue a trivial I/O request to relinquish the CPU just before preemption, and remain forever at the top queue—monopolizing up to $99\%$ of CPU time. Modern MLFQs fix this via **better accounting** (tracking cumulative CPU time at a level before demotion).',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q02',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In Linux\'s **Completely Fair Scheduler (CFS)**, a task $A$ with `nice = 0` (weight $w_0 = 1024$) and a task $B$ with `nice = +5` (weight $w_5 \approx 335$, since $1024 / 1.25^5 \approx 335.5$) are both continuously runnable on 1 CPU. If both start at `vruntime = 0` and run for a long duration, approximately what fraction of total CPU time does task $A$ receive?',
                'options' => [
                    ['id' => 'a', 'text' => '$50\%$'],
                    ['id' => 'b', 'text' => '$67\%$'],
                    ['id' => 'c', 'text' => '$75\%$'],
                    ['id' => 'd', 'text' => '$90\%$'],
                ],
                'correct' => ['c'],
                'explanation' => 'CFS allocates CPU bandwidth in proportion to task weights: $\frac{w_A}{w_A + w_B} \approx \frac{1024}{1024 + 335} = \frac{1024}{1359} \approx 75.3\%$ (since $1.25^5 \approx 3.05$, the ratio is $\approx 3:1$, giving $A$ about $75\%$ and $B$ about $25\%$). Note how nice-level weighting achieves a ~10% shift per nice step.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q03',
                'topic_code' => 'cpu_scheduling',
                'type' => 'numeric',
                'stem' => 'Two real-time periodic tasks execute on a single CPU with deadlines equal to their periods:
- $T_1$: period $p_1 = 4\text{ ms}$, execution time $e_1 = 2\text{ ms}$
- $T_2$: period $p_2 = 6\text{ ms}$, execution time $e_2 = 2.5\text{ ms}$

What is the total CPU utilization $U = \frac{e_1}{p_1} + \frac{e_2}{p_2}$ expressed as a percentage (rounded to two decimal places)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 91.6,
                'numeric_max' => 91.7,
                'explanation' => '$U = \frac{2}{4} + \frac{2.5}{6} = 0.50 + 0.4166\dots = 0.9166\dots$, which is $91.67\%$. Notice that $U > 2(2^{1/2}-1) \approx 82.84\%$ (Liu-Layland RMS bound) and under RMS $T_1$ leaves $2\text{ ms}$ per $4\text{ ms}$ period; in $[0,6]$, $T_1$ needs $2+2 = 4\text{ ms}$, leaving only $2\text{ ms} < 2.5\text{ ms}$ for $T_2$, so RMS misses $T_2$\'s deadline at $6$ while EDF ($U \le 1$) schedules both cleanly!',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q04',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Consider two periodic tasks on 1 CPU with deadlines equal to periods: $T_1(p_1=5, e_1=2)$ and $T_2(p_2=7, e_2=4)$. Notice total utilization $U = \frac{2}{5} + \frac{4}{7} = \frac{34}{35} \approx 97.14\% > 82.8\%$. Which statement holds?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both Rate Monotonic Scheduling (RMS) and Earliest Deadline First (EDF) succeed.'],
                    ['id' => 'b', 'text' => 'RMS **fails** to meet $T_2$\'s deadline at $t = 7$, whereas EDF **succeeds** for all hyperperiods.'],
                    ['id' => 'c', 'text' => 'EDF fails because $U > 82.8\%$.'],
                    ['id' => 'd', 'text' => 'RMS succeeds because $p_1$ and $p_2$ are coprime.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Under RMS ($T_1$ has higher priority since $p_1 < p_2$): $T_1$ runs $[0,2]$ and again $[5,7]$, leaving only $[2,5] = 3\text{ ms} < 4\text{ ms}$ for $T_2$ before $T_2$\'s deadline at $t=7$. Thus RMS fails. Under EDF, since $U = 34/35 \le 1$ and deadlines equal periods, EDF is guaranteed to be 100% schedulable.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q05',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In the classic **unbounded priority inversion** scenario (e.g., Mars Pathfinder), three tasks $H$ (High), $M$ (Medium), $L$ (Low) share a single CPU, where $H$ and $L$ share mutex $R$. What precise sequence causes $H$ to suffer unbounded delay?',
                'options' => [
                    ['id' => 'a', 'text' => '$H$ acquires $R$, then $M$ preempts $H$ because $M$ has a shorter deadline.'],
                    ['id' => 'b', 'text' => '$L$ acquires $R$; $H$ arrives, preempts $L$, and blocks on $R$; then $M$ (which does not use $R$) arrives, preempts $L$, and runs indefinitely before $L$ can finish its critical section and release $R$.'],
                    ['id' => 'c', 'text' => '$L$ blocks on $R$ held by $M$, and $H$ waits on a barrier with $L$.'],
                    ['id' => 'd', 'text' => '$H$ and $L$ deadlock because mutexes are non-preemptive.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Unbounded priority inversion occurs when medium-priority runnable task(s) $M$—completely unrelated to mutex $R$—repeatedly preempt $L$ while $L$ holds $R$ needed by $H$. $H$ is effectively delayed by the execution time of all $M$-priority workloads.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q06',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_multi',
                'stem' => 'Compare the **Priority Inheritance Protocol (PIP)** and the **Priority Ceiling Protocol (PCP)** for fixed-priority real-time tasks sharing mutexes. Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Under PIP, when high-priority $H$ blocks on a mutex held by $L$, $L$ temporarily inherits $H$\'s priority until $L$ releases that mutex.'],
                    ['id' => 'b', 'text' => 'PIP eliminates **chained blocking** and **deadlock** even when tasks acquire multiple mutexes in different orders.'],
                    ['id' => 'c', 'text' => 'PCP assigns each mutex a ceiling equal to the highest priority of any task that may lock it, preventing both deadlocks and chained blocking (a high-priority task blocks on at most one critical section).'],
                    ['id' => 'd', 'text' => 'Under PIP, a high-priority task can still be blocked once per distinct mutex it requests (chained blocking).'],
                ],
                'correct' => ['a', 'c', 'd'],
                'explanation' => 'PIP solves unbounded inversion by boosting $L$ to $H$\'s priority, so $M$ cannot preempt $L$. However, PIP does NOT prevent deadlock (two tasks locking $R_1, R_2$ in opposite orders) and still allows chained blocking across multiple locks. PCP solves both deadlock and chained blocking by bounding priority-based lock acquisition against the system ceiling.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q07',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In Linux CFS, what happens to the `vruntime` of a process that has been **sleeping on I/O** for 10 seconds when it finally wakes up?',
                'options' => [
                    ['id' => 'a', 'text' => 'Its `vruntime` stays at its 10-second-old value verbatim, allowing it to monopolize the CPU for 10 seconds straight once awake.'],
                    ['id' => 'b', 'text' => 'Its `vruntime` is set to `max(task->vruntime, cfs_rq->min_vruntime - sysctl_sched_latency/2)` (clamped near `min_vruntime`), giving it a brief interactive latency boost without allowing starvation of other tasks.'],
                    ['id' => 'c', 'text' => 'Its `vruntime` is reset to `0` so it preempts all tasks for the next epoch.'],
                    ['id' => 'd', 'text' => 'Its `vruntime` is incremented by the 10-second sleep duration so it gets lowest priority.'],
                ],
                'correct' => ['b'],
                'explanation' => 'If a sleeping task kept an arbitrarily stale `vruntime`, it would starve all other tasks for seconds upon waking. CFS clamps a waking task\'s `vruntime` to at most one sleeper-bonus window behind `cfs_rq->min_vruntime`, ensuring rapid wakeup responsiveness for interactive tasks without starving CPU-bound tasks.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q08',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Why does Linux CFS maintain runnable tasks in a **Red-Black Tree** keyed by `vruntime` rather than a plain sorted linked list?',
                'options' => [
                    ['id' => 'a', 'text' => 'RB-tree insertion and deletion take $O(\log n)$ time and locating the leftmost (smallest `vruntime`) node cached in `rb_leftmost` takes $O(1)$ time.'],
                    ['id' => 'b', 'text' => 'Red-Black trees require zero locks on multi-core CPUs.'],
                    ['id' => 'c', 'text' => 'An RB-tree sorts tasks by PID to preserve parent-child ordering.'],
                    ['id' => 'd', 'text' => 'Linked lists cannot store 64-bit `vruntime` integers.'],
                ],
                'correct' => ['a'],
                'explanation' => 'With a cached pointer to the leftmost node (`rb_leftmost`), picking the next task to run is $O(1)$, while re-inserting the preempted task or inserting newly woken tasks takes $O(\log n)$—much faster than $O(n)$ sorted-list insertion when hundreds of tasks are runnable.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q09',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In CFS, suppose 200 runnable tasks with `nice = 0` are on a single runqueue, with `sched_latency = 24 ms` and `sched_min_granularity = 3 ms`. What time slice does CFS assign per task before switching?',
                'options' => [
                    ['id' => 'a', 'text' => '$24 / 200 = 0.12\text{ ms}$'],
                    ['id' => 'b', 'text' => '$3\text{ ms}$ (enforced by `sched_min_granularity` floor, extending the effective scheduling period to $600\text{ ms}$)'],
                    ['id' => 'c', 'text' => '$24\text{ ms}$ per task'],
                    ['id' => 'd', 'text' => '$1.5\text{ ms}$'],
                ],
                'correct' => ['b'],
                'explanation' => 'To prevent context-switch thrashing when the number of runnable tasks $N$ is large, CFS enforces a lower bound `sched_min_granularity` ($3\text{ ms}$) on each task\'s slice, allowing the effective target latency period to expand to $N \times \text{min\_granularity} = 200 \times 3 = 600\text{ ms}$.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q10',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'What is the fundamental reason **multiprocessor push/pull load balancing** avoids aggressively migrating a runnable thread from Core 0 to an idle Core 1 after just a few microseconds of imbalance?',
                'options' => [
                    ['id' => 'a', 'text' => 'Migrating a thread invalidates its **warm L1/L2 private cache** and TLB entries on Core 0 and incurs cold-cache misses (plus possible NUMA cross-socket memory latency) on Core 1, harming soft processor affinity.'],
                    ['id' => 'b', 'text' => 'Threads cannot access shared memory if moved to another core.'],
                    ['id' => 'c', 'text' => 'Migrating a thread requires a full `fork()` and `execve()` by the kernel.'],
                    ['id' => 'd', 'text' => 'L3 caches are per-thread and must be flushed via DMA on migration.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Soft processor affinity keeps a thread on the core where its working set is already hot in L1/L2 caches and TLBs (and ideally on the NUMA node holding its memory). Aggressive migration causes cold cache misses that can outweigh brief queueing delays.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q11',
                'topic_code' => 'cpu_scheduling',
                'type' => 'numeric',
                'stem' => 'A periodic task set on 1 CPU consists of three tasks with deadlines equal to periods:
- $T_1$: $p_1 = 10$, $e_1 = 2$
- $T_2$: $p_2 = 15$, $e_2 = 3$
- $T_3$: $p_3 = 30$, $e_3 = x$

What is the maximum integer value of $x$ for which the task set is **guaranteed** to be schedulable under **Earliest Deadline First (EDF)**?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 18,
                'numeric_max' => 18,
                'explanation' => 'For periodic tasks with $D_i = p_i$, EDF is necessary and sufficient iff $\sum \frac{e_i}{p_i} \le 1$. Thus $\frac{2}{10} + \frac{3}{15} + \frac{x}{30} \le 1 \implies 0.2 + 0.2 + \frac{x}{30} \le 1 \implies \frac{x}{30} \le 0.6 \implies x \le 18$.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q12',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Why does **Gang Scheduling** (co-scheduling) dramatically improve performance for tightly coupled parallel applications (e.g., MPI / OpenMP barrier loops) compared to independent per-thread scheduling?',
                'options' => [
                    ['id' => 'a', 'text' => 'It executes all threads of the parallel job simultaneously on distinct cores during the same time slot, preventing a thread waiting at a barrier or spinlock from wasting cycles while its peer is descheduled.'],
                    ['id' => 'b', 'text' => 'It restricts all threads of the job to a single core to share L1 cache.'],
                    ['id' => 'c', 'text' => 'It eliminates the need for barriers by running threads sequentially.'],
                    ['id' => 'd', 'text' => 'It raises all threads to hard real-time EDF priority.'],
                ],
                'correct' => ['a'],
                'explanation' => 'When communicating threads use busy-wait spinlocks or frequent barriers, descheduling one thread forces the remaining scheduled threads to spin uselessly until that peer is dispatched again (lock-holder preemption). Gang scheduling schedules all threads of a group together across available cores in synchronized time slices.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q13',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In an MLFQ with 3 priority queues ($Q_0$ highest, $Q_1$, $Q_2$ lowest) using quanta $q_0 = 8\text{ ms}$, $q_1 = 16\text{ ms}$, and FCFS in $Q_2$, plus a periodic priority boost every $S = 200\text{ ms}$ (moving all jobs back to $Q_0$). Why is the periodic boost to $Q_0$ critical?',
                'options' => [
                    ['id' => 'a', 'text' => 'It prevents starvation of long-running jobs trapped in $Q_2$ AND allows a previously CPU-bound job whose behavior later shifts to interactive I/O-bound to regain responsiveness.'],
                    ['id' => 'b', 'text' => 'It halves the time quantum of $Q_2$ each epoch.'],
                    ['id' => 'c', 'text' => 'It guarantees zero context switches during the next $200\text{ ms}$.'],
                    ['id' => 'd', 'text' => 'It clears each job\'s virtual memory working set.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Without a periodic priority boost (Rule 5 in Arpaci-Dusseau\'s MLFQ), (1) steady arrivals of short interactive jobs in $Q_0/Q_1$ would permanently starve jobs in $Q_2$, and (2) a job that had an initial CPU-heavy setup phase and then became interactive would be stuck in $Q_2$ forever.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q14',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In Linux\'s `SCHED_FIFO` real-time scheduling class, two runnable processes $A$ and $B$ share the exact same static real-time priority $80$, and no higher-priority processes exist. $A$ starts running and enters an infinite CPU-bound `while (1);` loop without calling `sched_yield()` or blocking. What happens to $B$?',
                'options' => [
                    ['id' => 'a', 'text' => '$B$ preempts $A$ after `100 ms` via the CFS timer tick.'],
                    ['id' => 'b', 'text' => '$B$ starves indefinitely because `SCHED_FIFO` has no time quantum and only yields on blocking, voluntary `sched_yield()`, or preemption by a strictly higher priority.'],
                    ['id' => 'c', 'text' => 'The kernel demotes $A$ to `SCHED_OTHER` after 1 second.'],
                    ['id' => 'd', 'text' => '$A$ and $B$ round-robin every `10 ms`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Unlike `SCHED_RR` (which rotates same-priority real-time tasks every time slice), `SCHED_FIFO` runs the head of a priority level\'s FIFO queue until it blocks, terminates, calls `sched_yield()`, or is preempted by a strictly higher-priority task. (Note: Linux\'s `sched_rt_runtime_us` throttle limits total RT bandwidth per second against normal tasks, not between equal-priority `SCHED_FIFO` peers.)',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q15',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_multi',
                'stem' => 'Which statements are TRUE about **Completely Fair Scheduling (CFS)** versus **O(1) scheduler** in Linux?',
                'options' => [
                    ['id' => 'a', 'text' => 'CFS replaces fixed time slices and active/expired priority arrays with proportional `vruntime` accounting.'],
                    ['id' => 'b', 'text' => 'CFS always picks the runnable task with the smallest `vruntime` on that CPU\'s runqueue.'],
                    ['id' => 'c', 'text' => 'In CFS, a higher-weight (more negative `nice`) task\'s `vruntime` advances **faster** per real millisecond on the CPU than a lower-weight task\'s `vruntime`.'],
                    ['id' => 'd', 'text' => 'CFS eliminated the heuristic "interactive sleep bonus" guesswork of the O(1) scheduler that could misclassify workloads.'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'Statement (c) is backwards: `delta_vruntime = delta_exec * (NICE_0_LOAD / weight)`, so a higher-weight task (negative nice) has a **slower**-growing `vruntime`, letting it execute for more real time before another task has a smaller `vruntime`. Statements (a), (b), and (d) are all true.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q16',
                'topic_code' => 'cpu_scheduling',
                'type' => 'numeric',
                'stem' => 'A task with `nice = 0` (weight `1024`) runs alongside a task with `nice = -5` (weight `3121`) on a single CPU under CFS. Over a `4145 ms` busy interval where both are always runnable, approximately how many milliseconds of real CPU time does the `nice = -5` task receive (round to nearest integer)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3120,
                'numeric_max' => 3122,
                'explanation' => 'Total weight = $1024 + 3121 = 4145$. Therefore the `nice = -5` task receives $\frac{3121}{4145} \times 4145 = 3121\text{ ms}$ of real CPU time.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q17',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Consider **RMS (Rate Monotonic Scheduling)** on 3 periodic tasks with deadlines equal to periods. What is the Liu-Layland sufficient utilization bound $U_{\text{ub}}(3) = 3(2^{1/3} - 1)$?',
                'options' => [
                    ['id' => 'a', 'text' => '$\approx 0.693$'],
                    ['id' => 'b', 'text' => '$\approx 0.780$'],
                    ['id' => 'c', 'text' => '$\approx 0.828$'],
                    ['id' => 'd', 'text' => '$1.000$'],
                ],
                'correct' => ['b'],
                'explanation' => '$2^{1/3} \approx 1.25992$, so $3(1.25992 - 1) \approx 0.7798 \approx 0.780$ ($78.0\%$). ($0.828$ is for $n=2$, and $\ln 2 \approx 0.693$ is the asymptotic limit as $n \to \infty$.)',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q18',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In a **Lottery Scheduling** system, process $A$ holds 60 tickets and process $B$ holds 40 tickets. Process $A$ uses **ticket currency** internally among its two user threads $A_1$ and $A_2$, assigning them 100 and 200 local tickets respectively. What is $A_1$\'s effective share of the total CPU?',
                'options' => [
                    ['id' => 'a', 'text' => '$20\%$'],
                    ['id' => 'b', 'text' => '$30\%$'],
                    ['id' => 'c', 'text' => '$40\%$'],
                    ['id' => 'd', 'text' => '$25\%$'],
                ],
                'correct' => ['a'],
                'explanation' => '$A$ holds $60 / (60 + 40) = 60\%$ of global tickets. Within $A$\'s local currency, $A_1$ holds $100 / (100 + 200) = 1/3$ of $A$\'s share. Thus $A_1$\'s global share is $\frac{1}{3} \times 60\% = 20\%$ (and $A_2$ gets $40\%$).',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q19',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'Why does **Stride Scheduling** generally achieve much lower short-term proportional-share error than **Lottery Scheduling**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Stride scheduling is deterministic: each client has a stride inversely proportional to its tickets and advances a pass counter per quantum, picking the smallest pass value instead of relying on random draws.'],
                    ['id' => 'b', 'text' => 'Stride scheduling disables preemption during I/O.'],
                    ['id' => 'c', 'text' => 'Lottery scheduling cannot support dynamic ticket transfers.'],
                    ['id' => 'd', 'text' => 'Stride scheduling runs only on asymmetric multiprocessing cores.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Lottery scheduling is probabilistic, so over small intervals (e.g., 10 quanta) actual allocations fluctuate around the expected ratios. Stride scheduling deterministically tracks each task\'s `pass` (incremented by $\text{stride} = L / \text{tickets}$) and picks the minimum `pass`, bounding allocation error to at most 1 quantum.',
            ],
            [
                'external_id' => 'CSE-OS-S04-Q20',
                'topic_code' => 'cpu_scheduling',
                'type' => 'mcq_single',
                'stem' => 'In an **EDF** schedule of two tasks $T_1(p_1=4, e_1=1)$ and $T_2(p_2=6, e_2=3)$ with $D_i = p_i$, what happens if a transient overload occurs and a third aperiodic job arrives requiring $3\text{ ms}$ with deadline $t=6$?',
                'options' => [
                    ['id' => 'a', 'text' => 'Only the newly arrived job misses its deadline; $T_1$ and $T_2$ remain unaffected.'],
                    ['id' => 'b', 'text' => 'EDF exhibits the **domino effect**, where overload ($U > 1$) can cause multiple tasks to cascade and miss deadlines unpredictably, unlike fixed-priority RMS where the lowest-priority tasks fail deterministically first.'],
                    ['id' => 'c', 'text' => 'EDF automatically switches to SJF to shed load cleanly.'],
                    ['id' => 'd', 'text' => 'The kernel drops $T_2$ permanently from the schedule.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A well-known disadvantage of EDF compared to RMS under transient overload ($U > 1$) is the **domino effect**: because deadlines shift dynamically and earliest deadlines take precedence regardless of importance, a cascading chain of deadline misses can hit critical high-rate tasks as well as low-rate ones.',
            ],
        ],
    ],
    [
        'set_number' => 5,
        'title' => 'Semaphores & Critical Section Proofs',
        'focus_topic' => 'Mutual exclusion/progress/bounded waiting, semaphore invariants & pitfalls',
        'topic_code' => 'synchronisation_and_deadlocks',
        'questions' => [
            [
                'external_id' => 'CSE-OS-S05-Q01',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider the following proposed 2-process critical section solution (shared `int turn = 0;`, processes $P_0$ and $P_1$):
```c
// Process Pi (i = 0 or 1)
while (true) {
    while (turn != i);
    /* Critical Section */
    turn = 1 - i;
    /* Remainder Section */
}
```
Which of the three critical-section requirements does this protocol **violate**?',
                'options' => [
                    ['id' => 'a', 'text' => 'Mutual Exclusion only'],
                    ['id' => 'b', 'text' => 'Progress (if $P_0$ exits the CS, sets `turn = 1`, and stays in its Remainder Section forever, $P_0$ cannot enter CS again when $P_1$ does not wish to enter)'],
                    ['id' => 'c', 'text' => 'Bounded Waiting only'],
                    ['id' => 'd', 'text' => 'Both Mutual Exclusion and Bounded Waiting'],
                ],
                'correct' => ['b'],
                'explanation' => 'This is strict alternation. Mutual exclusion holds (since `turn` cannot simultaneously be `0` and `1`), and bounded waiting holds when both contend. However, **Progress** is violated: if `turn == 1` and $P_1$ stays in its Remainder Section, $P_0$ is blocked from entering the CS even though no process is inside or requesting it.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q02',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider another 2-process attempt (`bool flag[2] = {false, false};`):
```c
// Process Pi (i = 0 or 1)
while (true) {
    while (flag[1 - i]);
    flag[i] = true;
    /* Critical Section */
    flag[i] = false;
    /* Remainder Section */
}
```
Why does this protocol fail?',
                'options' => [
                    ['id' => 'a', 'text' => 'It deadlocks immediately if $P_0$ and $P_1$ execute simultaneously.'],
                    ['id' => 'b', 'text' => 'It violates **Mutual Exclusion**: both $P_0$ and $P_1$ can evaluate `while (flag[1 - i])` as `false` before either sets `flag[i] = true`, allowing both into the CS simultaneously.'],
                    ['id' => 'c', 'text' => 'It satisfies Mutual Exclusion and Progress, failing only Bounded Waiting.'],
                    ['id' => 'd', 'text' => 'It fails only on weakly ordered multiprocessors, not under sequential consistency.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Because each process checks the other\'s flag *before* raising its own, an interleaving where $P_0$ sees `flag[1] == false`, gets preempted, and $P_1$ sees `flag[0] == false` allows both to set their flags to `true` and enter the Critical Section simultaneously—a violation of Mutual Exclusion even under sequential consistency.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q03',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Now consider raising the flag **before** checking (`bool flag[2] = {false, false};`):
```c
// Process Pi (i = 0 or 1)
while (true) {
    flag[i] = true;
    while (flag[1 - i]);
    /* Critical Section */
    flag[i] = false;
}
```
Which requirement fails here?',
                'options' => [
                    ['id' => 'a', 'text' => 'Mutual Exclusion'],
                    ['id' => 'b', 'text' => 'Progress (deadlock occurs if both set `flag[0] = true` and `flag[1] = true` before either enters the `while` loop)'],
                    ['id' => 'c', 'text' => 'No requirement fails; this is equivalent to Peterson\'s algorithm.'],
                    ['id' => 'd', 'text' => 'Only Mutual Exclusion fails on single-core systems.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Mutual exclusion is guaranteed (since `flag[0]` and `flag[1]` are both `true` before checking). However, **Progress** fails due to deadlock: if $P_0$ sets `flag[0] = true` and is preempted before its loop, and $P_1$ sets `flag[1] = true`, both spin forever waiting for the other.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q04',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A counting semaphore $S$ is initialized to $10$. Subsequently, the following operations are performed atomically in some order: `12 P` (`wait`) operations and `8 V` (`signal`) operations, none of which remain blocked at the end. What is the final integer value of $S$?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 6,
                'numeric_max' => 6,
                'explanation' => 'Each `P` operation decrements $S$ by $1$ and each `V` operation increments $S$ by $1$. With no processes left blocked, the final value is $10 - 12 + 8 = 6$.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q05',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A counting semaphore $S$ is initialized to $2$. A total of $9 P$ (`wait`) operations and $4 V$ (`signal`) operations are issued on $S$. Assuming no process leaves the wait queue except via a `V` operation, how many processes are currently **blocked** on $S$?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => 'Under the standard blocking semaphore definition where $S < 0$ represents $|S|$ blocked processes, $S_{\text{final}} = 2 - 9 + 4 = -3$. Equivalently, the initial $2$ permits plus $4$ `V` releases satisfy $6$ `P` requests, leaving $9 - 6 = 3$ processes blocked on $S$.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q06',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Four processes $P_1, P_2, P_3, P_4$ share a counting semaphore `S = 1`. Process $P_1$ mistakenly executes `signal(S); CS; wait(S);` while $P_2, P_3, P_4$ each execute `wait(S); CS; signal(S);` once. What is the **maximum number of processes** that can be in the Critical Section **simultaneously**?',
                'options' => [
                    ['id' => 'a', 'text' => '1'],
                    ['id' => 'b', 'text' => '2'],
                    ['id' => 'c', 'text' => '3'],
                    ['id' => 'd', 'text' => '4'],
                ],
                'correct' => ['c'],
                'explanation' => 'If `S` is a counting semaphore initialized to `1`, $P_1$ first calls `signal(S)` making `S = 2`, and enters the CS without decrementing `S`. While $P_1$ is inside the CS, TWO of $\{P_2, P_3, P_4\}$ can each call `wait(S)` (`S: 2 -> 1 -> 0`) and enter the CS simultaneously with $P_1$, yielding up to $3$ processes inside the CS at once! (Even if $P_1$ loops or waits later, $1 + 2 = 3$ can coexist inside.)',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q07',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A binary semaphore `S` is initialized to `1`. Processes $P_1, P_2, P_3$ use **binary** `wait`/`signal` where `signal(S)` sets `S = 1` (if queue empty, otherwise wakes one waiter without making `S > 1`). Suppose $P_1$ executes `signal(S); CS; wait(S);` and $P_2, P_3$ execute `wait(S); CS; signal(S);` (each runs once). What is the maximum number of processes in the CS simultaneously?',
                'options' => [
                    ['id' => 'a', 'text' => '1'],
                    ['id' => 'b', 'text' => '2'],
                    ['id' => 'c', 'text' => '3'],
                    ['id' => 'd', 'text' => '4'],
                ],
                'correct' => ['b'],
                'explanation' => 'With a **binary** semaphore capped at `1`, $P_1$ calling `signal(S)` when `S == 1` keeps `S == 1` (does not increment to `2`) and enters CS. Then only ONE of $P_2$ or $P_3$ can pass `wait(S)` (`S: 1 -> 0`) and join $P_1$ inside CS, giving a maximum of $2$ processes concurrently in CS.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q08',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider the standard attempt to simulate a **counting semaphore** $C$ (initialized to $k \ge 1$) using **two binary semaphores** `mutex = 1` and `delay = 0` plus integer `count = k`:
```c
P_sim() {
    wait(mutex);
    count--;
    if (count < 0) {
        signal(mutex);
        wait(delay);
    } else {
        signal(mutex);
    }
}
V_sim() {
    wait(mutex);
    count++;
    if (count <= 0)
        signal(delay);
    signal(mutex);
}
```
Why does this classic implementation contain a **subtle bug** (the Hemmendinger/Downey flaw)?',
                'options' => [
                    ['id' => 'a', 'text' => '`count` can overflow immediately in `P_sim()`.'],
                    ['id' => 'b', 'text' => 'If `delay` is a **binary** semaphore and `V_sim()` executes twice rapidly while two processes are suspended between `signal(mutex)` and `wait(delay)` (or waiting on `delay`), the second `signal(delay)` is lost because a binary semaphore caps at `1`, causing permanent deadlock for the second waiter!'],
                    ['id' => 'c', 'text' => 'Deadlock occurs immediately on the very first `P_sim()` call.'],
                    ['id' => 'd', 'text' => '`mutex` is never released when `count >= 0`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'With a binary semaphore `delay` whose value cannot exceed 1, two processes calling `P_sim()` when `count` goes to `-1` and `-2` may both execute `signal(mutex)` before reaching `wait(delay)`. If a producer calls `V_sim()` twice before either enters `wait(delay)`, `signal(delay)` sets `delay = 1` twice—losing one wakeup—so the second consumer blocks forever on `wait(delay)`. Passing the baton (`signal(delay)` without `signal(mutex)` when waking, or tracking a `wakeups` counter) fixes it.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q09',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why does simply disabling hardware interrupts (`cli` / `sti`) in the kernel **fail** to provide mutual exclusion for semaphore `wait()` / `signal()` implementations on a **multi-core (SMP)** machine?',
                'options' => [
                    ['id' => 'a', 'text' => 'Disabling interrupts only affects the current CPU core; another core can simultaneously execute the same kernel critical section and race on the semaphore\'s counter and wait queue.'],
                    ['id' => 'b', 'text' => '`cli` immediately triggers a double fault on 64-bit CPUs.'],
                    ['id' => 'c', 'text' => 'Timer interrupts are non-maskable (`NMI`) and bypass `cli`.'],
                    ['id' => 'd', 'text' => 'Interrupts are disabled per-process, not per-core.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Disabling interrupts prevents local preemption and local interrupt handlers on a single core, which suffices on a uniprocessor. On an SMP system, other cores continue executing independently and can concurrently mutate shared kernel structures. SMP kernels therefore pair local interrupt disabling with a hardware spinlock (`spin_lock_irqsave`) protecting the semaphore\'s internals.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q10',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Three processes $A, B, C$ must satisfy the precedence graph: $A$ must finish before $B$ starts, and $B$ must finish before $C$ starts, repeatedly in a loop ($A \to B \to C \to A \to \dots$). Two semaphores `s1` and `s2` (plus `s3` if needed) are used:
- $A$: `wait(s3); workA(); signal(s1);`
- $B$: `wait(s1); workB(); signal(s2);`
- $C$: `wait(s2); workC(); signal(s3);`

Which initializations guarantee the exact repeating sequence `A, B, C, A, B, C, ...`?',
                'options' => [
                    ['id' => 'a', 'text' => '`s1 = 0, s2 = 0, s3 = 1`'],
                    ['id' => 'b', 'text' => '`s1 = 1, s2 = 0, s3 = 0`'],
                    ['id' => 'c', 'text' => '`s1 = 0, s2 = 1, s3 = 1`'],
                    ['id' => 'd', 'text' => '`s1 = 0, s2 = 0, s3 = 0`'],
                ],
                'correct' => ['a'],
                'explanation' => 'To enforce `A` first, only `s3` must initially be `1` while `s1 = 0, s2 = 0`. Then `B` and `C` block on `s1` and `s2`, `A` passes `s3`, completes `workA()`, and signals `s1` to release `B`, which completes `workB()` and signals `s2` to release `C`, which signals `s3` for the next iteration. Option (b) starts with `B`, (c) allows `A` and `C` concurrently, and (d) deadlocks immediately.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q11',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Two threads execute concurrently inside a `for (int i = 0; i < 10; i++)` loop with shared semaphores `S = 1, T = 0` and initial `x = 0`:
```c
// Thread 1:              // Thread 2:
wait(S);                  wait(T);
x = x + 1;                y = x * 2;
signal(T);                signal(S);
```
What is the resulting execution behavior after both threads finish all 10 iterations?',
                'options' => [
                    ['id' => 'a', 'text' => 'Deadlock occurs on iteration 2.'],
                    ['id' => 'b', 'text' => 'Thread 1 and Thread 2 strictly alternate 10 times (`x = 1, y = 2`, then `x = 2, y = 4`, ..., ending with `x = 10, y = 20`).'],
                    ['id' => 'c', 'text' => 'Both threads enter their critical sections simultaneously on iteration 1.'],
                    ['id' => 'd', 'text' => 'Thread 2 executes first and sets `y = 0`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Initially `S=1, T=0`: Thread 2 blocks on `wait(T)`. Thread 1 acquires `S`, increments `x` to `1`, and calls `signal(T)`, waking Thread 2 while Thread 1 blocks on `wait(S)` at the top of iteration 2. Thread 2 computes `y = 2*x` and signals `S`. Thus they lockstep strictly through all 10 iterations, ending at `x = 10, y = 20`.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q12',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In **Lamport\'s Bakery Algorithm** for $n$ processes, why does the tie-breaking comparison check `(number[j], j) < (number[i], i)` instead of simply `number[j] < number[i]`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because two processes reading `max(number)` concurrently before writing their tickets can choose the **exact same ticket number**, so process IDs `j < i` impose a strict total order.'],
                    ['id' => 'b', 'text' => 'Because `number[i]` overflows after $n$ entries.'],
                    ['id' => 'c', 'text' => 'To prevent priority inversion on NUMA machines.'],
                    ['id' => 'd', 'text' => 'Because process `0` is always exempted from taking a ticket.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Since computing `1 + max(number[0..n-1])` is not atomic, two processes entering the doorway together may compute the same `number`. Breaking ties by lexicographic pair `(number[j], j) < (number[i], i)` guarantees a unique minimum among all active contenders, preserving Mutual Exclusion and Bounded Waiting.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q13',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'In Lamport\'s Bakery Algorithm, why is the boolean `choosing[i]` array strictly required around ticket selection?
```c
choosing[i] = true;
number[i] = 1 + max(number[0..n-1]);
choosing[i] = false;
for (j = 0; j < n; j++) {
    while (choosing[j]);
    while (number[j] != 0 && (number[j], j) < (number[i], i));
}
```',
                'options' => [
                    ['id' => 'a', 'text' => 'Without `while (choosing[j])`, process $i$ could see `number[j] == 0` while $j$ is still computing its ticket (and about to get a smaller/tied ticket), allowing $i$ to enter the CS concurrently with $j$.'],
                    ['id' => 'b', 'text' => 'It serves only as an optimization to reduce memory bandwidth.'],
                    ['id' => 'c', 'text' => 'Without `choosing[i]`, `max()` could return a negative number.'],
                    ['id' => 'd', 'text' => 'It ensures FIFO ordering even when no contention exists.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Suppose $P_0$ and $P_1$ enter simultaneously and both compute `ticket = 1`, but $P_0$ is delayed before writing `number[0] = 1`. Without `while (choosing[0])`, $P_1$ sees `number[0] == 0` and enters the CS; then $P_0$ writes `number[0] = 1`, sees `(1, 1) < (1, 0)` is false, and ALSO enters the CS—violating Mutual Exclusion!',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q14',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose $P_1$ and $P_2$ share two semaphores `A = 1, B = 1`:
```c
// P1:                  // P2:
wait(A);                wait(B);
wait(B);                wait(A);
/* CS */                /* CS */
signal(B);              signal(A);
signal(A);              signal(B);
```
Which statement is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Deadlock is guaranteed on every execution.'],
                    ['id' => 'b', 'text' => 'Deadlock is possible (if $P_1$ acquires `A` and $P_2$ acquires `B` before either executes its second `wait`), though not guaranteed on every run.'],
                    ['id' => 'c', 'text' => 'Mutual exclusion fails if $P_1$ runs first.'],
                    ['id' => 'd', 'text' => 'The program is deadlock-free because `signal` order reverses `wait` order.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Acquiring `A` then `B` in $P_1$ and `B` then `A` in $P_2$ creates a circular wait possibility: if $P_1$ runs `wait(A)` and is preempted before `wait(B)`, and $P_2$ runs `wait(B)`, neither can acquire the second semaphore (deadlock). However, if $P_1$ acquires both `A` and `B` before $P_2$ runs `wait(B)`, both complete without deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q15',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'numeric',
                'stem' => 'A counting semaphore $S$ is initialized to an unknown integer $k \ge 0$. Subsequently, `17` `wait(S)` (`P`) operations and `11` `signal(S)` (`V`) operations occur on $S$. At the end of this sequence, `2` processes remain blocked in the wait queue of $S$. What was the initial value $k$?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4,
                'numeric_max' => 4,
                'explanation' => 'Under standard blocking semaphore semantics, each `wait(S)` decrements $S$ by $1$ and each `signal(S)` increments $S$ by $1$, where a final negative value $-b$ indicates $b$ blocked processes in the wait queue. Thus $k - 17 + 11 = -2 \implies k - 6 = -2 \implies k = 4$. (Equivalently, $k + 11$ total permits satisfied $17 - 2 = 15$ unblocked `wait` calls, so $k = 4$.)',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q16',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Why is **Bounded Waiting** defined as a bound on the number of times *other* processes can enter the CS after process $P$ makes a request, rather than an absolute wall-clock time bound?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because in standard OS synchronization models, processes may execute at arbitrary finite relative speeds (and critical sections have finite but unspecified durations), so fairness must be expressed structurally in terms of turns/entries.'],
                    ['id' => 'b', 'text' => 'Because CPUs lack hardware timers during critical sections.'],
                    ['id' => 'c', 'text' => 'Because wall-clock time is always constant across all processes.'],
                    ['id' => 'd', 'text' => 'Because Mutual Exclusion already implies a wall-clock time bound.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In asynchronous concurrency proofs (Dijkstra/Peterson/Lamport), we make no assumptions about CPU speeds or scheduling fairness, only that processes progress at non-zero speed and do not halt inside the CS. Therefore Bounded Waiting bounds the number of overtaking CS entries rather than physical time.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q17',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'A semaphore `S` is implemented using a **blocking wait queue** (rather than busy-waiting). When `signal(S)` wakes up a blocked process $P$, what state transition does $P$ immediately undergo?',
                'options' => [
                    ['id' => 'a', 'text' => 'Waiting $\to$ Running immediately on the same CPU core'],
                    ['id' => 'b', 'text' => 'Waiting $\to$ Ready (moved from the semaphore\'s wait queue to the scheduler\'s ready queue)'],
                    ['id' => 'c', 'text' => 'Ready $\to$ Terminated'],
                    ['id' => 'd', 'text' => 'Blocked-Suspended $\to$ Running'],
                ],
                'correct' => ['b'],
                'explanation' => '`signal(S)` (`wakeup(P)`) moves $P$ from the semaphore\'s blocked/waiting queue into the OS ready queue (Waiting $\to$ Ready). The CPU scheduler subsequently decides when to dispatch $P$ to Running.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q18',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_multi',
                'stem' => 'Which of the following statements about **spinlocks** vs **blocking semaphores** on a multi-core kernel are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'On a **uniprocessor (1-core)** system without preemption enabled in the kernel, busy-waiting on a spinlock held by another kernel path causes instant deadlock.'],
                    ['id' => 'b', 'text' => 'A thread holding a **spinlock** in the Linux kernel must never sleep or call a blocking function (like `kmalloc(..., GFP_KERNEL)` or page-faulting on user memory).'],
                    ['id' => 'c', 'text' => 'Spinlocks are preferred when the expected lock hold duration is **much shorter** than twice the context-switch time.'],
                    ['id' => 'd', 'text' => 'Spinlocks guarantee FIFO bounded waiting when implemented with a simple `test_and_set` loop.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'On a 1-core non-preemptive kernel, a spinner monopolizes the sole core so the lock holder can never run to release it. Sleeping while holding a spinlock can deadlock if another core spins forever or the same core tries to acquire it in an interrupt. Spinlocks beat blocking locks when hold times are tiny compared to two context switches. Simple `test_and_set` spinlocks do NOT guarantee FIFO bounded waiting (ticket spinlocks or MCS locks do).',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q19',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Suppose $n$ processes share `S = 1` and each executes `wait(S); CS; wait(S);` (a missing `signal`, replaced by a second `wait`). After the very first process enters the CS once, what happens?',
                'options' => [
                    ['id' => 'a', 'text' => 'It finishes CS and blocks on the second `wait(S)`, deadlocking all $n$ processes permanently.'],
                    ['id' => 'b', 'text' => 'It enters CS twice before deadlocking.'],
                    ['id' => 'c', 'text' => 'Only the first process deadlocks; the remaining $n-1$ processes proceed cleanly.'],
                    ['id' => 'd', 'text' => 'Mutual exclusion is violated before deadlock occurs.'],
                ],
                'correct' => ['a'],
                'explanation' => 'The first process decrements `S` from `1` to `0`, executes CS, and then executes `wait(S)` when `S == 0`, blocking itself without ever signaling `S`. The remaining $n-1$ processes block on their initial `wait(S)`, resulting in total deadlock.',
            ],
            [
                'external_id' => 'CSE-OS-S05-Q20',
                'topic_code' => 'synchronisation_and_deadlocks',
                'type' => 'mcq_single',
                'stem' => 'Consider the following protocol for 2 processes ($P_0, P_1$) with `bool flag[2] = {false, false}; int turn = 0;`:
```c
// Process Pi (i = 0 or 1)
flag[i] = true;
while (flag[1 - i]) {
    if (turn != i) {
        flag[i] = false;
        while (turn != i);
        flag[i] = true;
    }
}
/* Critical Section */
turn = 1 - i;
flag[i] = false;
```
This is **Dekker\'s Algorithm**. Which statement accurately characterizes it?',
                'options' => [
                    ['id' => 'a', 'text' => 'It violates Mutual Exclusion when both processes contend simultaneously.'],
                    ['id' => 'b', 'text' => 'It satisfies Mutual Exclusion, Progress, and Bounded Waiting for 2 processes under sequential consistency.'],
                    ['id' => 'c', 'text' => 'It deadlocks if `turn` is initially `0` and $P_1$ requests the CS alone.'],
                    ['id' => 'd', 'text' => 'It violates Progress when one process stays in Remainder forever.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Dekker\'s algorithm was the first provably correct 2-process software mutual exclusion algorithm satisfying all three properties (Mutual Exclusion, Progress, Bounded Waiting) under sequential consistency. Notice that if $P_1$ requests alone while `turn == 0`, `flag[0]` is `false`, so $P_1$ skips the `while (flag[0])` loop completely and enters immediately.',
            ],
        ],
    ],
];
