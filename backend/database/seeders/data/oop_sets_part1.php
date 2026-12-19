<?php

return [
    [
        'set_number' => 1,
        'title' => 'Encapsulation, Class Invariants & Law of Demeter',
        'focus_topic' => 'Information hiding, invariant preservation, aliasing & coupling bounds',
        'topic_code' => 'oop_principles',
        'questions' => [
            [
                'external_id' => 'CSE-OOP-S01-Q01',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'Consider a Java class `Portfolio` that stores a private `List<Position> positions` and enforces the class invariant that the sum of weights across all `Position` objects equals `100`. Its constructor copies the incoming list via `this.positions = List.copyOf(positions);`, and its getter returns `Collections.unmodifiableList(this.positions);`. Suppose `Position` has a public `setWeight(int w)` method. Which statement accurately describes the encapsulation status of `Portfolio`?',
                'options' => [
                    ['id' => 'a', 'text' => 'The invariant is strictly protected because `List.copyOf` and `unmodifiableList` prevent structural list modification.'],
                    ['id' => 'b', 'text' => 'The invariant can still be broken externally because `List.copyOf` performs a shallow copy of mutable `Position` references, allowing callers to mutate element weights through aliases.'],
                    ['id' => 'c', 'text' => 'The invariant is broken only via the getter, whereas the constructor copy isolates `Portfolio` from caller references.'],
                    ['id' => 'd', 'text' => '`Collections.unmodifiableList` recursively freezes all reachable `Position` instances at runtime.'],
                ],
                'correct' => ['b'],
                'explanation' => '`List.copyOf` and `Collections.unmodifiableList` only protect the list structure (preventing `add`, `remove`, or `set` on the list). Because `Position` is mutable, both the caller who passed the original `Position` instances to the constructor and any caller iterating the returned unmodifiable list hold aliases to the same `Position` objects and can call `setWeight`, silently violating the sum-to-100 invariant.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q02',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'According to the Law of Demeter (Principle of Least Knowledge), a method `m` of class `C` is permitted to invoke methods directly on specific categories of objects. Which call inside `C::m(Order order)` is a direct VIOLATION of the Law of Demeter?',
                'options' => [
                    ['id' => 'a', 'text' => 'Calling `this.validateTotal()` on the current instance `this`'],
                    ['id' => 'b', 'text' => 'Calling `order.calculateTax()` on the parameter `order`'],
                    ['id' => 'c', 'text' => 'Calling `order.getCustomer().getBillingAddress().formatZip()`'],
                    ['id' => 'd', 'text' => 'Creating `Invoice inv = new Invoice(order);` inside `m` and calling `inv.finalize()`'],
                ],
                'correct' => ['c'],
                'explanation' => 'The Law of Demeter permits `C::m` to call methods on `this`, parameters of `m`, objects created directly inside `m`, direct fields of `C`, and globals accessible to `C`. Chaining `order.getCustomer().getBillingAddress().formatZip()` invokes methods on intermediate return values (`Customer` and `Address`) that are not direct friends of `C`, coupling `C` to `Order`\'s internal object graph.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q03',
                'topic_code' => 'oop_principles',
                'type' => 'numeric',
                'stem' => 'A circular buffer class `RingBuffer` of fixed capacity $N = 8$ stores three private integer fields: `head` $\in \{0,\dots,7\}$, `tail` $\in \{0,\dots,7\}$, and `count` $\in \{0,\dots,8\}$. Its class invariant requires $\text{tail} \equiv (\text{head} + \text{count}) \pmod 8$. How many distinct valid `(head, tail, count)` state tuples satisfy this invariant?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 72,
                'numeric_max' => 72,
                'explanation' => 'There are $8$ valid values for `head` ($\{0,\dots,7\}$) and $9$ valid values for `count` ($\{0,\dots,8\}$). Because `tail` is uniquely determined by $\text{tail} = (\text{head} + \text{count}) \bmod 8$, every pair `(head, count)` produces exactly one valid `tail`, giving $8 \times 9 = 72$ valid states out of $8 \times 8 \times 9 = 576$ unconstrained field assignments.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q04',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'Why does exposing trivial getters and setters for every private field of a domain class (such as `setBalance` and `setOverdraftLimit`) typically fail to achieve true encapsulation even though all fields are marked `private`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Private fields with public getters and setters allocate extra vtable slots per field.'],
                    ['id' => 'b', 'text' => 'The class becomes an anemic data bag whose multi-field invariants must be enforced externally by callers, leaking representation decisions and allowing inconsistent intermediate states.'],
                    ['id' => 'c', 'text' => 'Compilers inline `private` fields into callers whenever public getters exist, disabling memory safety.'],
                    ['id' => 'd', 'text' => 'Getters and setters forbid inheritance in statically typed languages.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Encapsulation is about hiding design decisions and preserving behavioral invariants behind a cohesive abstraction, not merely marking fields `private`. Trivial getters and setters expose the internal representation and allow external code to mutate interdependent fields piecemeal without preserving cross-field invariants.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q05',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_multi',
                'stem' => 'Suppose a base constructor in Java or C# passes `this` to an external `ObserverRegistry.register(this)` before the subclass constructor finishes running. Which consequences can occur?',
                'options' => [
                    ['id' => 'a', 'text' => 'The observer may invoke an overridden polymorphic callback on the object while subclass fields still hold default zero or `null` values.'],
                    ['id' => 'b', 'text' => 'In a multithreaded environment, another thread reading via the registry can observe a partially constructed object whose `final`-field publication guarantees have not yet completed.'],
                    ['id' => 'c', 'text' => 'The runtime automatically blocks the registry thread until the subclass constructor exits.'],
                    ['id' => 'd', 'text' => 'Class invariants established only by the subclass constructor body may be violated during the callback.'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'Publishing `this` from a constructor ("this-escape") exposes an incompletely initialized object. Subclass fields are not yet initialized when the superclass constructor executes, breaking invariants and invalidating Java Memory Model `final`-field safe publication guarantees. The runtime does not synchronize or block external threads.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q06',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'Consider a fluent stream pipeline: `orders.stream().filter(Order::isPaid).map(Order::total).reduce(BigDecimal.ZERO, BigDecimal::add);`. How does the Law of Demeter apply to fluent data-transformation pipelines versus object-graph navigation like `a.getB().getC().doWork()`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Both violate the Law of Demeter equally because both contain more than two dots.'],
                    ['id' => 'b', 'text' => 'Data-structure pipelines operate on a uniform abstraction (`Stream<T>`) returning new values of that pipeline type without exposing hidden collaborators, whereas `a.getB().getC()` couples the caller to `A`\'s internal navigation structure.'],
                    ['id' => 'c', 'text' => 'Fluent pipelines violate the Law of Demeter only when lambdas are replaced by method references.'],
                    ['id' => 'd', 'text' => 'Neither violates the Law of Demeter if `B` and `C` are declared `public`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'The Law of Demeter measures structural coupling to internal collaborators rather than syntactically counting dots. A `Stream` pipeline interacts solely with the `Stream` abstraction and value transformations, whereas `a.getB().getC().doWork()` forces the caller to know that `A` holds `B` and `B` holds `C`.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q07',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'In C++, class `Account` declares `friend class AuditLogger;` and `AuditLogger` has a subclass `VerboseAuditLogger`. Which statement about `friend` encapsulation boundaries in C++ is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => '`VerboseAuditLogger` inherits friendship from `AuditLogger` and can access private members of `Account`.'],
                    ['id' => 'b', 'text' => 'If `AuditLogger` declares `friend class Ledger;`, `Ledger` transitively gains access to private members of `Account`.'],
                    ['id' => 'c', 'text' => 'Friendship is neither inherited nor transitive; `VerboseAuditLogger` cannot directly access `Account`\'s private members unless explicitly declared a friend.'],
                    ['id' => 'd', 'text' => 'Declaring a `friend` function breaks encapsulation because `friend` functions are dynamically dispatched through `Account`\'s vtable.'],
                ],
                'correct' => ['c'],
                'explanation' => 'In C++, `friend` declarations are not inherited, not transitive, and not symmetric. Only `AuditLogger` itself (not its subclasses or its own friends) gains access to `Account`\'s non-public members. Moreover, `friend` non-member functions can strengthen encapsulation by keeping the class\'s public member surface minimal.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q08',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'A `DoublyLinkedList` class maintains `head`, `tail`, and `size`, with the invariant that `size == 0` iff `head == nullptr && tail == nullptr`. During `push_front(x)`, `head` is updated before `tail` and `size` is incremented last. When must a class invariant strictly hold?',
                'options' => [
                    ['id' => 'a', 'text' => 'After every single machine instruction inside private helper methods'],
                    ['id' => 'b', 'text' => 'Upon completion of construction and upon entry to and exit from every public method (provided no re-entrant external call observes the mid-mutation state)'],
                    ['id' => 'c', 'text' => 'Only after the destructor executes'],
                    ['id' => 'd', 'text' => 'Only when `assert` checks are enabled in debug builds'],
                ],
                'correct' => ['b'],
                'explanation' => 'Class invariants are established by constructors and must hold at all externally observable boundaries—upon entry to and exit from public operations, and before invoking any external callback or virtual hook that could re-enter the object. Inside a non-reentrant method body, invariants may be temporarily suspended while updating coupled fields.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q09',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'Refactoring `if (wallet.getBalance() >= price) { wallet.setBalance(wallet.getBalance() - price); }` into `wallet.debit(price)` follows the "Tell, Don\'t Ask" principle. Which correctness hazard does this refactoring primarily eliminate?',
                'options' => [
                    ['id' => 'a', 'text' => 'It removes the need for integer subtraction instructions on the CPU.'],
                    ['id' => 'b', 'text' => 'It moves the check-and-mutate invariant inside `Wallet`, eliminating duplicated negative-balance guards and external check-then-act (TOCTOU) races.'],
                    ['id' => 'c', 'text' => 'It guarantees wait-free execution without locks or atomic operations.'],
                    ['id' => 'd', 'text' => 'It forces `Wallet` to be stack-allocated in garbage-collected runtimes.'],
                ],
                'correct' => ['b'],
                'explanation' => 'With `getBalance` plus `setBalance`, every caller duplicates the guard and performs a non-atomic check-then-act outside `Wallet`\'s boundary. Encapsulating `debit(price)` inside `Wallet` centralizes the invariant and allows `Wallet` to synchronize the check and update atomically.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q10',
                'topic_code' => 'oop_principles',
                'type' => 'numeric',
                'stem' => 'A class `IntMatrix2x2` stores four private integer fields $a, b, c, d \in \{-1, 0, 1\}$ and enforces the invariant $\det(M) = ad - bc = 1$. How many distinct valid `(a, b, c, d)` states satisfy this invariant?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 20,
                'numeric_max' => 20,
                'explanation' => 'Since $a,b,c,d \in \{-1,0,1\}$, we have $ad, bc \in \{-1,0,1\}$. For $ad - bc = 1$, there are two cases: (1) $ad = 1, bc = 0$: $(a,d) \in \{(1,1), (-1,-1)\}$ gives $2$ choices, and $bc = 0$ allows $3^2 - 2^2 = 5$ choices for $(b,c)$, yielding $2 \times 5 = 10$ matrices; (2) $ad = 0, bc = -1$: $5$ choices for $(a,d)$ and $2$ choices $(1,-1), (-1,1)$ for $(b,c)$, yielding $5 \times 2 = 10$ matrices. Total valid states $= 10 + 10 = 20$.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q11',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'Why does Joshua Bloch warn that declaring non-final internal helper fields or representation hooks as `protected` in a public library class weakens encapsulation nearly as much as making them `public`?',
                'options' => [
                    ['id' => 'a', 'text' => '`protected` fields cannot be garbage collected.'],
                    ['id' => 'b', 'text' => 'Any external package can subclass the class, access or mutate the `protected` member, and rely on its exact representation forever, making it part of the exported API contract.'],
                    ['id' => 'c', 'text' => '`protected` members bypass type checking at compile time.'],
                    ['id' => 'd', 'text' => '`protected` fields are implicitly static across all instances.'],
                ],
                'correct' => ['b'],
                'explanation' => 'While `private` and package-private members stay within a bounded module, `protected` members of an exported non-final class are accessible to arbitrary subclasses written anywhere by external consumers. Changing a `protected` field later breaks subclass binaries and invariants.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q12',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_multi',
                'stem' => 'Which statements regarding C++ `const` member functions and logical vs. bitwise constness are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Inside a `const` member function of `struct S { int* p; };`, the compiler treats `p` as `int* const` (pointer is const), still permitting `*p = 42` unless guarded by a wrapper like `propagate_const`.'],
                    ['id' => 'b', 'text' => 'Marking a `std::mutex` or lazy-memoization cache field as `mutable` preserves logical constness while letting `const` methods safely synchronize or populate caches.'],
                    ['id' => 'c', 'text' => 'Using `const_cast` inside a `const` method to mutate a non-`mutable` field of an object originally declared `const` is well-defined behavior.'],
                    ['id' => 'd', 'text' => 'A `const` member function can be overloaded with a non-`const` member function of the same parameter list because the implicit `this` parameter differs in cv-qualification.'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'C++ `const` member functions enforce bitwise constness on direct members: `int* p` becomes `int* const p`, not `const int* p`. `mutable` supports logical constness for mutexes and caches, and `const`/non-`const` overloading works via `this` qualification. However, modifying an object originally defined as `const` via `const_cast` is Undefined Behavior.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q13',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'In Python, prefixing an attribute with double underscores (e.g., `self.__secret` inside class `Vault`) triggers name mangling to `_Vault__secret`. What is the primary design purpose of this mechanism?',
                'options' => [
                    ['id' => 'a', 'text' => 'To prevent external callers from reading or mutating the attribute at runtime'],
                    ['id' => 'b', 'text' => 'To avoid accidental attribute name collisions between base classes and subclasses in inheritance hierarchies'],
                    ['id' => 'c', 'text' => 'To store the attribute in read-only CPU memory pages'],
                    ['id' => 'd', 'text' => 'To bypass `__slots__` allocation overhead'],
                ],
                'correct' => ['b'],
                'explanation' => 'Python name mangling (`__attr` $\to$ `_ClassName__attr`) is not an access-control boundary—any code can access `obj._Vault__secret`. Its purpose is to prevent subclasses from accidentally overwriting or colliding with internal attributes of a superclass.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q14',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'In David Parnas\'s seminal 1972 criterion for modularization ("information hiding"), how should a system be decomposed into classes/modules?',
                'options' => [
                    ['id' => 'a', 'text' => 'By grouping each sequential flowchart step of the main algorithm into its own module'],
                    ['id' => 'b', 'text' => 'By encapsulating each difficult or likely-to-change design decision (such as data representation or hardware/protocol details) inside its own module behind a stable interface'],
                    ['id' => 'c', 'text' => 'By placing all global data structures in a shared module accessed directly by functional modules'],
                    ['id' => 'd', 'text' => 'By assigning one class per database table with public fields'],
                ],
                'correct' => ['b'],
                'explanation' => 'Parnas contrasted temporal/stepwise decomposition (which scatters data representation knowledge across every step) with information hiding, where each module hides a secret design decision likely to change independently so changes remain localized.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q15',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'A Java class `AuditWindow` accepts `Date start` and `Date end` in its constructor, enforces `start.compareTo(end) <= 0`, and provides `Date getStart()`. Suppose the constructor performs `this.start = new Date(start.getTime());` and `this.end = new Date(end.getTime());`, but `getStart()` returns `this.start` directly. Which flaw remains?',
                'options' => [
                    ['id' => 'a', 'text' => 'None; defensive copying in the constructor already seals the object.'],
                    ['id' => 'b', 'text' => 'Callers can invoke `window.getStart().setTime(Long.MAX_VALUE)` to break `start <= end`, because `java.util.Date` is mutable and `getStart()` leaks an internal reference.'],
                    ['id' => 'c', 'text' => 'A `NullPointerException` is guaranteed whenever `getStart()` is called twice.'],
                    ['id' => 'd', 'text' => '`Date.getTime()` truncates timestamps to 32-bit integers.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Defensive copying is required at BOTH boundaries when wrapping mutable types like `java.util.Date` or arrays: on constructor/mutator entry (after validation, or validate the copy to defeat TOCTOU races!) and on accessor exit (`return new Date(this.start.getTime());`). Returning `this.start` leaks the internal mutable object.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q16',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'In the `AuditWindow(Date start, Date end)` constructor above, why should defensive copies be made BEFORE checking `start.compareTo(end) <= 0` rather than validating the caller\'s parameters first and copying afterward?',
                'options' => [
                    ['id' => 'a', 'text' => 'Validating before copying throws a `StackOverflowError`.'],
                    ['id' => 'b', 'text' => 'A concurrent caller thread could mutate `start` or `end` in the window between the `compareTo` check and the defensive copy (a Time-Of-Check to Time-Of-Use attack).'],
                    ['id' => 'c', 'text' => 'The JVM forbids calling `compareTo` on objects not allocated inside the constructor.'],
                    ['id' => 'd', 'text' => 'Copying first reduces heap allocation count from two objects to one.'],
                ],
                'correct' => ['b'],
                'explanation' => 'If validation runs on the caller\'s mutable `Date` references before copying, another thread holding the caller\'s references can mutate `start` after the check passes and before `new Date(start.getTime())` executes, constructing an object with a broken invariant (TOCTOU vulnerability).',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q17',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_multi',
                'stem' => 'You are refactoring `invoice.getCustomer().getWallet().deduct(invoice.total())` inside `BillingService` to adhere to the Law of Demeter without turning `Customer` into a bloated god object. Which approaches are sound OOP designs?',
                'options' => [
                    ['id' => 'a', 'text' => 'Add a `Customer::charge(Money amount)` method that delegates to its internal `Wallet` without exposing `getWallet()`.'],
                    ['id' => 'b', 'text' => 'Pass the `PaymentSource` (or `Wallet`) directly as a parameter to `BillingService::bill(Invoice, PaymentSource)` if billing only needs a payment source rather than a `Customer`.'],
                    ['id' => 'c', 'text' => 'Expose `invoice.getCustomerWalletBalance()` on `Invoice` and `invoice.setCustomerWalletBalance(...)` so `BillingService` computes the deduction itself.'],
                    ['id' => 'd', 'text' => 'Expose `Customer::getPaymentPolicy()` and mutate internal `Wallet` fields from `BillingService`.'],
                ],
                'correct' => ['a', 'b'],
                'explanation' => 'Delegating `customer.charge(amount)` applies Tell-Don\'t-Ask and hides `Wallet` behind `Customer`, while injecting `PaymentSource` directly into `bill(Invoice, PaymentSource)` removes the unnecessary dependency on `Customer` altogether. Exposing `getCustomerWalletBalance`/`setCustomerWalletBalance` merely moves the coupling and leaks invariants.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q18',
                'topic_code' => 'oop_principles',
                'type' => 'numeric',
                'stem' => 'In a method `void process(Request req)` of class `Processor` (which has a private field `Repository repo;` and a private field `Config cfg;`), count how many DISTINCT "stranger" object instances (objects that are neither `this`, nor parameters of `process`, nor created inside `process`, nor direct fields of `Processor`) have at least one method directly invoked on them by the code below:
```java
this.audit();
req.verify();
Helper h = new Helper();
h.prepare();
this.repo.save(req);
req.getSession().getUser().setActive(true);
this.cfg.getLogger().flush();
```',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => 'Allowed targets are `this` (`audit()`), parameter `req` (`verify()`, `getSession()`), local object `h` (`prepare()`), and direct fields `this.repo` (`save()`) and `this.cfg` (`getLogger()`). Methods are invoked on three distinct stranger objects returned by getters: (1) `req.getSession()` via `.getUser()`, (2) `...getUser()` via `.setActive(true)`, and (3) `this.cfg.getLogger()` via `.flush()`. Thus the count is $3$.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q19',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'A `CacheMap` updates `entries.put(k, v)` and then increments `totalBytes += size(v)`. Before updating `totalBytes`, it calls `evictionListener.onInsert(k)` which synchronously calls `cacheMap.getTotalBytes()` to compute load metrics. What fundamental invariant rule did `CacheMap` violate?',
                'options' => [
                    ['id' => 'a', 'text' => 'It violated the Open-Closed Principle by using a listener.'],
                    ['id' => 'b', 'text' => 'It invoked an external/alien callback while its class invariant (`totalBytes == sum of entry sizes`) was temporarily broken, exposing an inconsistent state on re-entrancy.'],
                    ['id' => 'c', 'text' => 'It violated Command-Query Separation because `getTotalBytes()` returns an integer.'],
                    ['id' => 'd', 'text' => 'It failed to declare `totalBytes` as `volatile`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'An object must restore all of its class invariants (or copy state/release locks) BEFORE calling out to external callbacks or listeners ("open calls"). Otherwise, a re-entrant query from the listener observes a torn, inconsistent invariant.',
            ],
            [
                'external_id' => 'CSE-OOP-S01-Q20',
                'topic_code' => 'oop_principles',
                'type' => 'mcq_single',
                'stem' => 'According to Bertrand Meyer\'s Command-Query Separation (CQS) principle, why should a `Stack` separate `pop()` (command) from `top()` (query), and when is CQS intentionally relaxed in practice?',
                'options' => [
                    ['id' => 'a', 'text' => 'CQS keeps queries referentially transparent so calling `top()` cannot mutate state; CQS is intentionally relaxed in concurrent structures (e.g., `ConcurrentLinkedQueue.poll()` or `AtomicInteger.getAndIncrement()`) where separate query + command would introduce a race condition.'],
                    ['id' => 'b', 'text' => 'CQS forces every getter to mutate internal caches; it is relaxed only in single-threaded code.'],
                    ['id' => 'c', 'text' => 'CQS requires every method to return `boolean`; it is relaxed for void methods.'],
                    ['id' => 'd', 'text' => 'CQS prohibits constructors from initializing fields; it is relaxed for immutable objects.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Under CQS, queries return values without observable side effects and commands mutate state without returning values, making assertions and debugging safe. However, in concurrent APIs (`poll()`, `putIfAbsent()`, `compareAndSet()`), combining read-and-mutate into one atomic operation is necessary to prevent race conditions (and in C++, separating `top()` and `pop()` also enables strong exception safety!).',
            ],
        ],
    ],
    [
        'set_number' => 2,
        'title' => 'Copy Constructors, Deep vs Shallow Copy & Move Semantics',
        'focus_topic' => 'Rule of Five/Zero, noexcept moves, reference collapsing & copy elision',
        'topic_code' => 'exceptions_and_memory',
        'questions' => [
            [
                'external_id' => 'CSE-OOP-S02-Q01',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In modern C++ (C++11 and later), suppose a class `Buffer` owns a raw pointer `char* data;` and declares a custom destructor `~Buffer() { delete[] data; }`, leaving copy/move constructors and assignment operators undeclared. What happens when `Buffer b = std::move(a);` is compiled and executed?',
                'options' => [
                    ['id' => 'a', 'text' => 'The compiler implicitly generates a move constructor that nulls out `a.data`.'],
                    ['id' => 'b', 'text' => 'Compilation fails because declaring a destructor deletes the copy constructor.'],
                    ['id' => 'c', 'text' => 'The user-declared destructor suppresses implicit move constructor generation, so `std::move(a)` falls back to the deprecated implicitly generated shallow copy constructor, causing a double-free when both `a` and `b` are destroyed.'],
                    ['id' => 'd', 'text' => 'The destructor runs on `a` immediately after `std::move(a)`, preventing any double-free.'],
                ],
                'correct' => ['c'],
                'explanation' => 'In C++11+, any user-declared destructor suppresses implicit generation of the move constructor and move assignment operator. The compiler still generates a deprecated memberwise copy constructor that copies the raw pointer `data` shallowly, so `a` and `b` end up pointing to the same buffer and double-free on destruction.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q02',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'Consider the following C++17 snippet:
```cpp
struct Item {
    inline static int copies = 0, moves = 0;
    Item() = default;
    Item(const Item&) { ++copies; }
    Item(Item&&) { ++moves; } // deliberately NOT noexcept
};
std::vector<Item> v;
v.reserve(2);
v.push_back(Item{});
v.push_back(Item{});
v.reserve(4);
```
What is the exact value of `Item::copies` after `v.reserve(4);` completes?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 2,
                'numeric_max' => 2,
                'explanation' => 'The two `v.push_back(Item{})` calls fit inside the reserved capacity of $2$ and invoke `Item(Item&&)` twice (`moves = 2`, `copies = 0`). When `v.reserve(4)` reallocates, `std::vector` uses `std::move_if_noexcept` to preserve the strong exception guarantee. Because `Item(Item&&)` is not marked `noexcept`, `std::vector` copies both existing elements via `Item(const Item&)`, yielding `Item::copies = 2`.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q03',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does `std::vector` require a move constructor to be `noexcept` (or trivially copyable) before using it during capacity reallocation?',
                'options' => [
                    ['id' => 'a', 'text' => 'Non-`noexcept` move constructors cannot be stored in the class vtable.'],
                    ['id' => 'b', 'text' => 'If moving element $k$ into the new buffer throws an exception after elements $0 \dots k-1$ have already been moved-from in the old buffer, `std::vector` cannot roll back without violating the strong exception safety guarantee.'],
                    ['id' => 'c', 'text' => 'C++ syntax prohibits calling non-`noexcept` functions inside templates.'],
                    ['id' => 'd', 'text' => 'A non-`noexcept` move constructor automatically invokes `std::terminate` inside `std::vector`.'],
                ],
                'correct' => ['b'],
                'explanation' => '`std::vector` operations like `push_back` and `reserve` offer the strong exception guarantee (commit-or-rollback). Copying into the new buffer leaves the old buffer untouched if element $k$ throws, allowing clean rollback; moving mutates the source elements, so a mid-loop throw would leave the original vector irreversibly corrupted.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q04',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In the C++ Copy-and-Swap idiom, `Matrix& operator=(Matrix rhs) { swap(*this, rhs); return *this; }` takes `rhs` by value instead of `const Matrix&`. Which pair of properties does this signature simultaneously guarantee (assuming `swap` is `noexcept` and copy/move constructors are correct)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Zero heap allocations on copy assignment and automatic thread safety'],
                    ['id' => 'b', 'text' => 'Self-assignment safety without an explicit `if (this == &rhs)` check and strong exception safety (if copying `rhs` throws, `*this` is untouched)'],
                    ['id' => 'c', 'text' => 'Elimination of the destructor and automatic polymorphic cloning'],
                    ['id' => 'd', 'text' => 'Compile-time copy elision for all lvalue assignments'],
                ],
                'correct' => ['b'],
                'explanation' => 'By constructing the parameter `rhs` before entering the function body, any allocation failure throws before `*this` is modified (strong exception guarantee). Swapping with `rhs` is `noexcept`, self-assignment (`a = a`) safely swaps `*this` with an independent copy that is then destroyed on return, and rvalue arguments automatically move into `rhs`.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q05',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Given `template <typename T> void relay(T&& arg) { target(std::forward<T>(arg)); }` and an lvalue `Widget w;`, what are the deduced type of `T` and the collapsed type of parameter `arg` when `relay(w)` is called?',
                'options' => [
                    ['id' => 'a', 'text' => '`T` is `Widget`, and `arg` has type `Widget&&`.'],
                    ['id' => 'b', 'text' => '`T` is `Widget&`, and `arg` collapses to `Widget&`.'],
                    ['id' => 'c', 'text' => '`T` is `Widget&&`, and `arg` collapses to `Widget&&`.'],
                    ['id' => 'd', 'text' => '`T` is `const Widget&`, and `arg` collapses to `Widget&`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'When an lvalue `w` is passed to a forwarding reference `T&&`, template argument deduction deduces `T = Widget&`. By C++ reference collapsing rules (`&` + `&&` $\to$ `&`), `T&&` collapses to `Widget&`, and `std::forward<Widget&>(arg)` returns an lvalue reference `Widget&`.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q06',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider `std::string buildGreeting() { std::string s = "hello"; return std::move(s); }`. Why is writing `return std::move(s);` for a local variable generally an anti-pattern ("pessimizing move")?',
                'options' => [
                    ['id' => 'a', 'text' => 'It causes Undefined Behavior by returning a dangling reference to `s`.'],
                    ['id' => 'b', 'text' => 'Because the return expression `std::move(s)` is not the id-expression of a local variable, it disables Named Return Value Optimization (NRVO), forcing a move construction instead of zero-copy in-place construction.'],
                    ['id' => 'c', 'text' => 'It forces a deep copy instead of a move on `std::string`.'],
                    ['id' => 'd', 'text' => 'It prevents `buildGreeting` from compiling under C++20.'],
                ],
                'correct' => ['b'],
                'explanation' => 'When returning a local automatic variable via `return s;`, compilers may apply NRVO (constructing `s` directly in the caller\'s return slot with 0 moves/copies), and if NRVO doesn\'t apply, C++ automatically treats `s` as an rvalue in the return statement anyway. Writing `return std::move(s);` changes the expression from a variable name to a function call, defeating NRVO.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q07',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_multi',
                'stem' => 'After executing `std::string b = std::move(a);` in standard C++, which operations on the moved-from object `a` are guaranteed to be valid and safe?',
                'options' => [
                    ['id' => 'a', 'text' => 'Destroying `a` when it goes out of scope'],
                    ['id' => 'b', 'text' => 'Assigning a new value to `a` (e.g., `a = "reset";`) or calling `a.clear()`'],
                    ['id' => 'c', 'text' => 'Calling `a.front()` without checking `a.empty()` first, because moved-from strings always retain their first character'],
                    ['id' => 'd', 'text' => 'Calling precondition-free observers such as `a.size()` or `a.empty()`'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'Moved-from C++ standard library objects are left in a "valid but unspecified" state: class invariants hold, so precondition-free operations (`size()`, `empty()`, `clear()`, assignment, and destruction) are completely safe. Operations with preconditions (`front()` requires `!empty()`) are unsafe without first checking `empty()`, because the exact content after move is unspecified.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q08',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'In the C++17 program below, how many total copy AND move constructor calls (`A::copy + A::move`) occur during `sink(make());`?
```cpp
struct A {
    inline static int ctor = 0, copy = 0, move = 0;
    A() { ++ctor; }
    A(const A&) { ++copy; }
    A(A&&) noexcept { ++move; }
};
A make() { return A(); }
void sink(A a) {}
int main() { sink(make()); }
```',
                'options' => null,
                'correct' => null,
                'numeric_min' => 0,
                'numeric_max' => 0,
                'explanation' => 'Under C++17 mandatory copy elision for prvalues, `A()` is an unmaterialized prvalue returned by `make()` (also a prvalue) and passed directly to initialize parameter `a` of `sink(A)`. Materialization occurs once directly into `a` via `A::A()`, so `ctor = 1`, `copy = 0`, and `move = 0` (`copy + move = 0`).',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q09',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider `const Widget w1; Widget w2 = std::move(w1);` where `Widget` defines both `Widget(const Widget&)` and `Widget(Widget&&) noexcept`. Which constructor is actually invoked to initialize `w2`?',
                'options' => [
                    ['id' => 'a', 'text' => '`Widget(Widget&&)` because `std::move` overrides `const`'],
                    ['id' => 'b', 'text' => '`Widget(const Widget&)` because `std::move(w1)` produces `const Widget&&`, which cannot bind to non-const `Widget&&`'],
                    ['id' => 'c', 'text' => 'Compilation fails because `std::move` cannot be called on a `const` object'],
                    ['id' => 'd', 'text' => 'Default constructor followed by move assignment'],
                ],
                'correct' => ['b'],
                'explanation' => '`std::move` is simply a `static_cast` to an rvalue reference preserving cv-qualifiers, so `std::move(w1)` yields `const Widget&&`. Because a non-const rvalue reference `Widget&&` cannot bind to a `const` rvalue (doing so would allow stealing resources from a `const` object), overload resolution silently selects `Widget(const Widget&)`, performing a copy instead of a move.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q10',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'What is the C++ "Rule of Zero" and how does it improve both correctness and performance over manually writing the Rule of Five?',
                'options' => [
                    ['id' => 'a', 'text' => 'Classes should have zero constructors so all fields remain uninitialized.'],
                    ['id' => 'b', 'text' => 'Domain classes delegate all raw resource ownership to focused RAII member wrappers (`unique_ptr`, `vector`, `string`) and declare none of the five special member functions, letting the compiler generate optimal, bug-free copy/move/destruction.'],
                    ['id' => 'c', 'text' => 'Classes should delete all constructors and allocate solely via `malloc`.'],
                    ['id' => 'd', 'text' => 'All member variables must be `static` so object copying is a no-op.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Following the Rule of Zero separates business logic from resource management. By composing RAII types (`std::vector`, `std::unique_ptr`, etc.), the class needs zero custom special member functions, avoiding manual pointer-copy bugs, destructor omissions, and accidental move suppression.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q11',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Look at this naive C++ copy assignment operator:
```cpp
Array& Array::operator=(const Array& rhs) {
    delete[] data_;
    size_ = rhs.size_;
    data_ = new int[size_];
    std::copy(rhs.data_, rhs.data_ + size_, data_);
    return *this;
}
```
Which TWO critical defects does this implementation exhibit?',
                'options' => [
                    ['id' => 'a', 'text' => 'It fails on self-assignment (`a = a` frees `data_` before reading `rhs.data_`) and violates strong exception safety (`new int[size_]` throwing `bad_alloc` leaves `data_` dangling).'],
                    ['id' => 'b', 'text' => 'It causes a memory leak only when `size_ == 0` and fails to compile if `rhs` is temporary.'],
                    ['id' => 'c', 'text' => 'It slices derived classes and disables `std::copy` vectorization.'],
                    ['id' => 'd', 'text' => 'Returning `*this` by reference creates a dangling reference to `rhs`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Deleting `data_` before allocating and copying breaks self-assignment (`&rhs == this` frees the source buffer!) and breaks exception safety: if `new int[size_]` throws `std::bad_alloc`, `this->data_` already points to freed memory, causing a double-free on destruction.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q12',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_multi',
                'stem' => 'Compare moving vs. copying `std::shared_ptr<T>` and `std::unique_ptr<T>` in C++. Which statements are TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Copying a `std::shared_ptr<T>` performs an atomic reference-count increment, whereas moving a `std::shared_ptr<T>` transfers ownership and nulls the source without touching the atomic reference count.'],
                    ['id' => 'b', 'text' => '`std::unique_ptr<T>` cannot be copied because its copy constructor is deleted, so ownership transfer requires an rvalue / `std::move`.'],
                    ['id' => 'c', 'text' => 'Moving a `std::unique_ptr<T>` always calls `delete` on the source pointer before transferring it.'],
                    ['id' => 'd', 'text' => 'A `std::unique_ptr<T>` can be implicitly converted into a `std::shared_ptr<T>` when moved (as an rvalue), transferring the deleter and allocation into a control block.'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'Moving a `std::shared_ptr` transfers the control-block and object pointers and sets the source to `nullptr`, avoiding expensive atomic `fetch_add`/`fetch_sub` cache-line bounces. `std::unique_ptr` is move-only (source becomes `nullptr` without deleting the pointee!) and converts seamlessly to `std::shared_ptr` from an rvalue.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q13',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose class `Node` represents vertices in a potentially cyclic directed graph (`List<Node> neighbors`). What happens if `Node.clone()` naively creates a new `Node` and recursively calls `neighbor.clone()` for each neighbor, and how is this properly solved?',
                'options' => [
                    ['id' => 'a', 'text' => 'It throws `OutOfMemoryError` only on DAGs; solve it by making `neighbors` `transient`.'],
                    ['id' => 'b', 'text' => 'It causes infinite recursion (`StackOverflowError`) on cycles and duplicates shared diamond nodes; solve it by threading a `Map<Node, Node>` (identity map from original to clone) through the traversal.'],
                    ['id' => 'c', 'text' => 'Java\'s `Object.clone()` automatically detects object-graph cycles and preserves isomorphism.'],
                    ['id' => 'd', 'text' => 'Replacing recursion with BFS without a visited map avoids duplicating diamond nodes.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Naive recursive deep cloning neither terminates on cycles nor preserves shared references in DAG diamonds. Passing an identity map (`IdentityHashMap<Node, Node>` in Java or `memo` dict in Python `copy.deepcopy`) inserts the newly allocated clone *before* recursing on `neighbors`, preserving exact graph isomorphism in $O(V + E)$ time.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q14',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In Java, why is `Object.clone()` / `Cloneable` widely considered flawed compared to copy constructors or static factory copy methods?',
                'options' => [
                    ['id' => 'a', 'text' => '`Cloneable` forces every subclass to declare a `final` copy constructor.'],
                    ['id' => 'b', 'text' => '`Cloneable` is a marker interface lacking a `clone()` method, `super.clone()` bypasses constructors, and `final` mutable fields (like a `final Object[]` backing array) cannot be reassigned to a deep copy inside `clone()`.'],
                    ['id' => 'c', 'text' => '`Object.clone()` performs a deep copy of all reachable objects, creating excessive GC pressure.'],
                    ['id' => 'd', 'text' => '`Object.clone()` cannot be called on arrays.'],
                ],
                'correct' => ['b'],
                'explanation' => '`Cloneable` omits `clone()` from the interface contract, `Object.clone()` allocates a shallow bitwise copy without invoking constructors, and reassigning a `final` reference field (e.g., `elements = elements.clone()`) inside `clone()` fails to compile! Copy constructors (`public Foo(Foo other)`) avoid all of these traps.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q15',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'Consider the following C++17 snippet:
```cpp
struct S {
    inline static int dtors = 0;
    S() = default;
    S(const S&) = default;
    S(S&&) noexcept = default;
    ~S() { ++dtors; }
};
void run() {
    std::vector<S> v;
    v.reserve(2);
    v.push_back(S{});
    v.push_back(S{});
}
```
What is the value of `S::dtors` immediately after `run()` returns?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4,
                'numeric_max' => 4,
                'explanation' => 'Each `v.push_back(S{})` materializes a temporary `S` object bound to `S&&`, move-constructs an element inside `v`\'s buffer, and destroys the temporary `S` at the end of the full-expression (`+1` destructor each, so `2` so far). When `run()` exits, `v`\'s destructor destroys the `2` elements stored in `v`, giving $2 + 2 = 4$ destructor calls total.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q16',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Why did the C++11 standard effectively outlaw Copy-on-Write (COW) reference-counted implementations of `std::basic_string`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Reference counting cannot store strings longer than 15 characters.'],
                    ['id' => 'b', 'text' => 'Under C++11\'s concurrency and iterator-invalidation rules, obtaining a reference `char& r = s[0];` on a shared COW string would either invalidate `r` on a future copy or force data races/locks on every non-mutating character read.'],
                    ['id' => 'c', 'text' => 'COW strings are incompatible with Small String Optimization (SSO) in `sizeof(std::string)`.'],
                    ['id' => 'd', 'text' => 'COW requires virtual destructors on `char`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'In C++11, `operator[]` and `begin()` on `std::string` must not cause data races when distinct `std::string` copies are read concurrently on different threads, and non-const `s[0]` cannot safely detach lazily without invalidating existing references or requiring synchronization on shared buffers. Hence C++11 mandates eager ownership (typically combined with SSO).',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q17',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_multi',
                'stem' => 'According to C++11+ special member function generation rules, which user declarations in class `X` suppress the implicit declaration of `X`\'s move constructor `X(X&&)`?',
                'options' => [
                    ['id' => 'a', 'text' => 'A user-declared copy constructor `X(const X&)`'],
                    ['id' => 'b', 'text' => 'A user-declared destructor `~X()`'],
                    ['id' => 'c', 'text' => 'A user-declared parameterized constructor `X(int a)`'],
                    ['id' => 'd', 'text' => 'A user-declared move assignment operator `X& operator=(X&&)`'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'The compiler suppresses the implicit move constructor if any of the other Rule-of-Five members (copy constructor, copy assignment, move assignment, or destructor) is user-declared. A normal parameterized constructor `X(int)` only suppresses the default constructor `X()`, not the move constructor.',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q18',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Consider a C++ move assignment operator:
```cpp
Handle& Handle::operator=(Handle&& rhs) noexcept {
    delete ptr_;
    ptr_ = rhs.ptr_;
    rhs.ptr_ = nullptr;
    return *this;
}
```
What happens if a caller executes `h = std::move(h);` (self-move-assignment)?',
                'options' => [
                    ['id' => 'a', 'text' => '`ptr_` remains intact because `std::move` detects self-assignment.'],
                    ['id' => 'b', 'text' => '`delete ptr_` frees the resource and then `rhs.ptr_ = nullptr;` nulls out `this->ptr_`, destroying `h`\'s own data!'],
                    ['id' => 'c', 'text' => 'It throws `std::logic_error` despite `noexcept`.'],
                    ['id' => 'd', 'text' => 'The compiler skips calling `operator=` on self-move-assignment.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Without `if (this == &rhs) return *this;` (or move-and-swap), `rhs` aliases `*this`: `delete ptr_` destroys the resource, `ptr_ = rhs.ptr_` copies the dangling pointer, and `rhs.ptr_ = nullptr` zeroes `this->ptr_`, losing the object\'s resource (and potentially double-freeing if `rhs.ptr_ = nullptr` hadn\'t run!).',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q19',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'When writing a C++ setter `void setLabel(std::string s) { label_ = std::move(s); }` (pass-by-value sink parameter) versus providing two overloads (`const std::string&` and `std::string&&`), what is the exact cost difference when the caller passes an EXISTING lvalue `std::string x`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Pass-by-value performs 0 copies and 1 move; overloads perform 1 copy and 0 moves.'],
                    ['id' => 'b', 'text' => 'Pass-by-value performs 1 copy (into `s`) plus 1 move (into `label_`); the `const&` overload performs 1 copy and 0 moves (and can reuse `label_`\'s existing heap capacity!).'],
                    ['id' => 'c', 'text' => 'Both perform 2 copies and 1 move.'],
                    ['id' => 'd', 'text' => 'Pass-by-value is always faster because `std::move` eliminates the parameter copy.'],
                ],
                'correct' => ['b'],
                'explanation' => 'For a setter overwriting an existing `std::string label_`, pass-by-value copies `x` into a fresh `s` (requiring a new heap allocation if `x` exceeds SSO) and then moves `s` into `label_`. By contrast, `setLabel(const std::string& s) { label_ = s; }` can reuse `label_`\'s already-allocated heap buffer when `label_.capacity() >= s.size()` without allocating!',
            ],
            [
                'external_id' => 'CSE-OOP-S02-Q20',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In Python, suppose `a = [[1, 2], [3, 4]]` and `b = a.copy()`. After executing `b[0].append(99)` and `b.append([5, 6])`, what is the value of `a`?',
                'options' => [
                    ['id' => 'a', 'text' => '`[[1, 2], [3, 4]]`'],
                    ['id' => 'b', 'text' => '`[[1, 2, 99], [3, 4]]`'],
                    ['id' => 'c', 'text' => '`[[1, 2, 99], [3, 4], [5, 6]]`'],
                    ['id' => 'd', 'text' => '`[[1, 2], [3, 4], [5, 6]]`'],
                ],
                'correct' => ['b'],
                'explanation' => '`list.copy()` creates a shallow copy: `b` is a distinct outer list object, so `b.append([5, 6])` does not affect `a`. However, `b[0]` and `a[0]` still reference the exact same inner list object `[1, 2]`, so `b[0].append(99)` mutates `a[0]` as well.',
            ],
        ],
    ],
    [
        'set_number' => 3,
        'title' => 'Composition over Inheritance & Object Slicing',
        'focus_topic' => 'Slicing hazards, fragile base classes, EBO & delegation pitfalls',
        'topic_code' => 'inheritance_and_polymorphism',
        'questions' => [
            [
                'external_id' => 'CSE-OOP-S03-Q01',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In C++, class `Base` defines `virtual std::string kind() const { return "Base"; }` and `Derived : public Base` overrides `kind()` to return `"Derived"` and adds `int extra = 42;`. If `Derived d;` is passed to `void inspect(Base b)` (by value) and `inspect` calls `b.kind()`, what happens?',
                'options' => [
                    ['id' => 'a', 'text' => '`b.kind()` returns `"Derived"` because `Base`\'s vptr was copied from `d`.'],
                    ['id' => 'b', 'text' => '`b` is constructed by `Base(const Base&)`, slicing off `Derived`\'s `extra` member and setting `b`\'s vptr to `Base`\'s vtable, so `b.kind()` returns `"Base"`.'],
                    ['id' => 'c', 'text' => 'It triggers a compile-time error forbidding polymorphic pass-by-value.'],
                    ['id' => 'd', 'text' => '`b.kind()` triggers Undefined Behavior due to reading out-of-bounds memory where `extra` used to be.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Pass-by-value constructs a standalone `Base` parameter via `Base`\'s copy constructor. A constructor always initializes the object\'s `vptr` to its own class\'s vtable (`Base`), never the source object\'s dynamic type, and ignores all `Derived` members—this is object slicing.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q02',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In a C++ `try { throw DerivedErr(); } catch (const BaseErr& e) { ... }` handler, suppose the catch block wants to log `e` and then propagate the exact original `DerivedErr` exception up the call stack. Which statement is TRUE?',
                'options' => [
                    ['id' => 'a', 'text' => 'Writing `throw e;` preserves the dynamic type `DerivedErr` because `e` is a `const BaseErr&`.'],
                    ['id' => 'b', 'text' => 'Writing `throw e;` slices `e` into a new `BaseErr` copy based on `e`\'s static type, whereas writing `throw;` rethrows the original `DerivedErr` object intact.'],
                    ['id' => 'c', 'text' => 'Both `throw e;` and `throw;` slice the exception unless `BaseErr` defines a virtual `rethrow()` method.'],
                    ['id' => 'd', 'text' => '`throw;` is only valid if `e` was caught by value `catch (BaseErr e)`.'],
                ],
                'correct' => ['b'],
                'explanation' => '`throw expr;` always copy-constructs a new exception object of the static type of `expr`; thus `throw e;` slices `DerivedErr` to `BaseErr`! Only a bare `throw;` statement rethrows the currently active exception object with its original dynamic type preserved.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q03',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'numeric',
                'stem' => 'On a 64-bit platform where `vptr` is 8 bytes, `int` is 4 bytes, and `double` is 8 bytes:
```cpp
struct Base {
    virtual void f() {}
    int a, b;
};
struct Derived : Base {
    double d;
};
```
A developer writes `std::vector<Base> vec(5, Derived{});` (constructing 5 `Base` elements from `Derived{}`). How many total bytes are occupied by the 5 elements stored inside `vec`\'s contiguous data buffer (`5 * sizeof(element)`)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 80,
                'numeric_max' => 80,
                'explanation' => '`Base` contains an 8-byte `vptr` (offset 0..7) and two 4-byte `int`s `a, b` (offsets 8..15), so `sizeof(Base) = 16` bytes (`sizeof(Derived) = 24`). Because `std::vector<Base>` stores homogeneous `Base` values by slicing each `Derived{}`, the 5 elements occupy $5 \times 16 = 80$ bytes.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q04',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In Joshua Bloch\'s classic Fragile Base Class example, `InstrumentedHashSet<E>` extends `HashSet<E>`, overrides both `add(E)` and `addAll(Collection<E>)` to increment `addCount`, and calls `super.addAll(c)`. Calling `s.addAll(List.of("a", "b", "c"))` causes `getAddCount()` to return `6` instead of `3`. Why?',
                'options' => [
                    ['id' => 'a', 'text' => '`HashSet.addAll` iterates twice over small lists for hash resizing.'],
                    ['id' => 'b', 'text' => '`HashSet.addAll` is implemented by calling `this.add(e)` for each element; dynamic dispatch routes those self-calls back to `InstrumentedHashSet.add(e)`, double-counting every element.'],
                    ['id' => 'c', 'text' => 'Java\'s `super.addAll` executes both `HashSet.addAll` and `AbstractCollection.addAll` sequentially.'],
                    ['id' => 'd', 'text' => 'Covariant generic erasure duplicates elements inside `List.of`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Inheritance exposes self-use implementation details of the superclass. Because `AbstractCollection.addAll` invokes `this.add(e)` polymorphically, overriding both `add` and `addAll` in the subclass double-counts each element—and worse, a future JDK update to `HashSet.addAll` could silently break any workaround that assumes self-use!',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q05',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Why are `java.util.Stack extends Vector` and `java.util.Properties extends Hashtable` widely cited as textbook violations of inheritance over composition?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because `Vector` and `Hashtable` are `final` classes in modern Java.'],
                    ['id' => 'b', 'text' => 'Subclassing exposes all public mutators of the base class (`Vector.insertElementAt`, `Hashtable.put(Object, Object)`), allowing callers to bypass LIFO stack ordering or insert non-`String` keys/values into `Properties`.'],
                    ['id' => 'c', 'text' => 'Because inheritance prevents `Stack` and `Properties` from being serialized.'],
                    ['id' => 'd', 'text' => 'Because composition is slower than inheritance due to extra vtable lookups.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A `Stack` is NOT a random-access `Vector`, and `Properties` (intended for `String` key-value pairs) is NOT an arbitrary `Hashtable<Object, Object>`. Inheriting implementation exposes the base class\'s full public API, letting callers break the subclass\'s invariants.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q06',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'A stream library needs optional compression, encryption, buffering, and checksum features that can be combined in any subset or order on top of file, socket, or in-memory streams. Why does replacing inheritance with composition (specifically Decorator/Strategy) solve the scalability problem?',
                'options' => [
                    ['id' => 'a', 'text' => 'It reduces the number of classes from exponential ($O(S \cdot 2^F)$) combinations to linear ($O(S + F)$) composable components and enables runtime reconfiguration.'],
                    ['id' => 'b', 'text' => 'It eliminates dynamic dispatch entirely so the CPU executes zero indirect jumps.'],
                    ['id' => 'c', 'text' => 'It avoids implementing any shared interface among stream wrappers.'],
                    ['id' => 'd', 'text' => 'It allows multiple concrete base classes to be inherited simultaneously in Java.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Encoding $F$ optional/orthogonal features via static inheritance produces a combinatorial explosion ($2^F$ or $F!$ if ordering matters) per stream source $S$. Composition turns those into $S + F$ independent components wrapped dynamically at runtime.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q07',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_multi',
                'stem' => 'Which C++ techniques effectively prevent accidental object slicing in a polymorphic class hierarchy rooted at `Shape`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Deleting `Shape`\'s copy constructor and copy assignment operator (or making them `protected`) while providing a `virtual std::unique_ptr<Shape> clone() const` method'],
                    ['id' => 'b', 'text' => 'Accepting polymorphic arguments by reference or smart pointer (`const Shape&`, `std::unique_ptr<Shape>`) rather than by value'],
                    ['id' => 'c', 'text' => 'Marking all derived classes `final` while keeping `Shape(const Shape&)` public'],
                    ['id' => 'd', 'text' => 'Storing `std::unique_ptr<Shape>` (or `std::reference_wrapper<Shape>`) in containers instead of `std::vector<Shape>`'],
                ],
                'correct' => ['a', 'b', 'd'],
                'explanation' => 'Making `Shape` non-copyable publicly (deleted or `protected` copy ctor/assignment) turns accidental `void f(Shape s)` or `vector<Shape>` slicing into a compile-time error while still allowing polymorphic cloning via `clone()`. Marking derived classes `final` alone does NOT prevent slicing `Derived` into `Base` by value.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q08',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Suppose C++ `Derived : public Base` has a `Base` field `int id` and a `Derived` field `std::string tag`. Consider:
```cpp
Derived d1{1, "alpha"}, d2{2, "beta"};
Base& r1 = d1;
Base& r2 = d2;
r1 = r2;
```
What state does `d1` have after `r1 = r2;` executes?',
                'options' => [
                    ['id' => 'a', 'text' => '`d1` becomes `{2, "beta"}` because `Derived::operator=` is implicitly virtual.'],
                    ['id' => 'b', 'text' => '`d1` becomes a sliced hybrid `{2, "alpha"}`: `Base::operator=` copies only the `Base` subobject (`id`), leaving `d1.tag` as `"alpha"`.'],
                    ['id' => 'c', 'text' => '`d1` becomes `{2, ""}` because `Base::operator=` resets derived fields.'],
                    ['id' => 'd', 'text' => 'Compilation fails because `Base` has no virtual assignment operator.'],
                ],
                'correct' => ['b'],
                'explanation' => '`Base::operator=` is non-virtual and only knows about `Base`\'s members. Assigning `r1 = r2` through `Base&` invokes `Base::operator=`, copying `id = 2` into `d1` while leaving `d1.tag` untouched (`"alpha"`), corrupting `d1` into a mixed-origin ("Frankenstein") object.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q09',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In Go, `type Logger struct{}` defines `func (l Logger) Log(msg string) { fmt.Println(l.Prefix(), msg) }` and `func (l Logger) Prefix() string { return "BASE" }`. `type Service struct { Logger }` embeds `Logger` and defines `func (s Service) Prefix() string { return "SVC" }`. What does `Service{}.Log("hi")` print?',
                'options' => [
                    ['id' => 'a', 'text' => '`SVC hi`, because struct embedding performs dynamic virtual override dispatch.'],
                    ['id' => 'b', 'text' => '`BASE hi`, because Go struct embedding is composition/forwarding—the promoted `Log` method still receives the embedded `Logger` value, not `Service`.'],
                    ['id' => 'c', 'text' => 'Compilation fails due to ambiguous `Prefix()` method resolution.'],
                    ['id' => 'd', 'text' => '`SVC hi` only if `Service` embeds `*Logger` by pointer.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Go does not have class inheritance. Struct embedding promotes `Logger`\'s methods to `Service`, automatically forwarding `Service{}.Log("hi")` to `Service{}.Logger.Log("hi")`. Inside `Logger.Log`, the receiver `l` has static and dynamic type `Logger`, so `l.Prefix()` calls `Logger.Prefix()`, printing `BASE hi`.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q10',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In C++, guidelines advise "use composition whenever you can, private inheritance when you have to." Under which technical condition is `private` inheritance genuinely preferable to composition (`Timer` member)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Whenever `Timer` has public methods you want callers of `MyClass` to invoke directly'],
                    ['id' => 'b', 'text' => 'When `MyClass` needs to override a `virtual` hook of `Timer` (or access `protected` members) without exposing an "is-a `Timer`" public conversion'],
                    ['id' => 'c', 'text' => 'Whenever `Timer` is a primitive `int`'],
                    ['id' => 'd', 'text' => 'Whenever you want `MyClass*` to implicitly convert to `Timer*` in client code'],
                ],
                'correct' => ['b'],
                'explanation' => 'Private inheritance models "is-implemented-in-terms-of" while hiding the base interface (`MyClass*` does NOT convert to `Timer*` externally). Unlike a plain member variable, private inheritance allows `MyClass` to override `Timer`\'s virtual methods, access its `protected` members, and benefit from Empty Base Optimization (prior to C++20 `[[no_unique_address]]`).',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q11',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Suppose you replace inheritance with a forwarding wrapper (`class LoggedList implements MyList` wrapping `private final MyList inner`). When `inner.registerWith(registry)` executes `registry.add(this)`, what subtle "SELF-problem" occurs?',
                'options' => [
                    ['id' => 'a', 'text' => '`inner` passes a reference to itself rather than to the outer `LoggedList` wrapper, so future callbacks from `registry` bypass `LoggedList`\'s logging decorators.'],
                    ['id' => 'b', 'text' => '`inner` throws a `ClassCastException` because `this` cannot exist inside a wrapped object.'],
                    ['id' => 'c', 'text' => 'The garbage collector prematurely collects `LoggedList` while `inner` is executing.'],
                    ['id' => 'd', 'text' => 'The wrapper automatically converts `inner`\'s `this` into the wrapper\'s `this` at runtime.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Unlike true inheritance/self-delegation where `this` remains bound to the most-derived object, simple composition/forwarding binds `this` inside `inner` to `inner` itself. If `inner` leaks `this` to a callback or registry, the wrapper layer is bypassed.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q12',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_multi',
                'stem' => 'Which design requirements strongly favor composition over implementation inheritance?',
                'options' => [
                    ['id' => 'a', 'text' => 'Needing to swap an object\'s sorting or pricing algorithm dynamically at runtime'],
                    ['id' => 'b', 'text' => 'Wanting to reuse an existing class\'s logic internally without exposing its full public interface or invariants to callers'],
                    ['id' => 'c', 'text' => 'Needing to combine three independent behavioral axes (e.g., logging, retry, caching) in arbitrary subsets'],
                    ['id' => 'd', 'text' => 'Needing a client to depend on an exact concrete subclass implementation detail'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Inheritance binds a class statically at compile time to one concrete parent, exposes the parent\'s public contract, and multiplies subclasses across orthogonal axes. Composition supports runtime swapping (Strategy/State), strict interface hiding (Adapter/Facade), and linear component combination (Decorator).',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q13',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'numeric',
                'stem' => 'A messaging SDK supports 3 orthogonal axes of variation: Transport (`TCP`, `UDP`, `QUIC`), Codec (`JSON`, `Protobuf`, `MsgPack`), and Security (`None`, `TLS`, `mTLS`). If implemented naively via monolithic inheritance (one concrete leaf class per valid combination) vs. Bridge/Strategy composition (one concrete component class per option across the 3 axes, excluding abstract interfaces/coordinator), how many MORE concrete leaf/component classes does monolithic inheritance require than composition?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 18,
                'numeric_max' => 18,
                'explanation' => 'Monolithic inheritance requires $3 \times 3 \times 3 = 27$ concrete combination classes. Composition requires $3 + 3 + 3 = 9$ concrete strategy/implementation classes across the 3 orthogonal axes. The difference is $27 - 9 = 18$ fewer concrete classes.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q14',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Why does C++ disallow `std::vector<Base>` from storing non-sliced `Derived` objects directly inside the vector\'s contiguous array, whereas Java\'s `ArrayList<Base>` can store `Derived` instances seamlessly?',
                'options' => [
                    ['id' => 'a', 'text' => 'Java\'s `ArrayList<Base>` stores heterogeneous pointers (`Object` references) of uniform pointer size to heap-allocated objects, whereas C++ `std::vector<Base>` stores value objects inline with fixed stride `sizeof(Base)`.'],
                    ['id' => 'b', 'text' => 'Java automatically resizes each element slot in `ArrayList` at runtime to match `sizeof(Derived)`.'],
                    ['id' => 'c', 'text' => 'C++ `std::vector` forbids classes with virtual functions altogether.'],
                    ['id' => 'd', 'text' => 'Java objects do not have a runtime type header or vtable.'],
                ],
                'correct' => ['a'],
                'explanation' => 'In Java, class variables and `ArrayList<Base>` slots hold references (uniformly sized pointers) to objects living separately on the heap, so `sizeof(Derived)` variation does not affect array stride. C++ `std::vector<Base>` embeds `Base` objects directly inline with constant stride `sizeof(Base)`, forcing `Derived` to be sliced or stored via indirection (`std::vector<std::unique_ptr<Base>>`).',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q15',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Suppose `struct Empty {};` is 1 byte (`sizeof(Empty) == 1`) in C++. Consider `struct A : Empty { int x; };` and `struct B { Empty e; int x; };` (without `[[no_unique_address]]`). Under standard 64-bit C++ ABI rules (`sizeof(int) = 4`, `alignof(int) = 4`), what are `sizeof(A)` and `sizeof(B)`?',
                'options' => [
                    ['id' => 'a', 'text' => '`sizeof(A) == 8` and `sizeof(B) == 8`'],
                    ['id' => 'b', 'text' => '`sizeof(A) == 4` (via Empty Base Optimization) and `sizeof(B) == 8` (1-byte member + 3-byte alignment padding + 4-byte `int`)'],
                    ['id' => 'c', 'text' => '`sizeof(A) == 4` and `sizeof(B) == 4`'],
                    ['id' => 'd', 'text' => '`sizeof(A) == 5` and `sizeof(B) == 5`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Empty Base Optimization (EBO) permits an empty base subobject (`Empty` in `A`) to occupy 0 bytes inside `A`, making `sizeof(A) = 4`. By contrast, a non-static data member `Empty e;` without `[[no_unique_address]]` must occupy at least 1 byte with a distinct address, followed by 3 bytes of padding before `int x`, making `sizeof(B) = 8`.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q16',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_multi',
                'stem' => 'Under what condition does C++ Empty Base Optimization (EBO) FAIL to eliminate the size of an empty base subobject?',
                'options' => [
                    ['id' => 'a', 'text' => 'When the derived class also has a first non-static data member of the same `Empty` type (two distinct subobjects of the same type cannot share the same address)'],
                    ['id' => 'b', 'text' => 'When a class inherits twice from the same empty base indirectly (two non-virtual base subobjects of the same type `Empty`)'],
                    ['id' => 'c', 'text' => 'When the empty base class is inherited via `private` inheritance'],
                    ['id' => 'd', 'text' => 'When the derived class contains a single `double` member'],
                ],
                'correct' => ['a', 'b'],
                'explanation' => 'C++ guarantees that two distinct subobjects of the *same* class type within one complete object cannot occupy the same memory address. Thus, inheriting from `Empty` twice (e.g., via two non-virtual intermediate bases) or having an `Empty` member alongside an `Empty` base forces at least 1 byte separation between them. Private inheritance does NOT disable EBO.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q17',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'numeric',
                'stem' => 'A buggy `CountingSet` subclasses `BaseSet`, overrides `add(x)` to increment `count` by 1 and call `super.add(x)`, and overrides `addAll(xs)` to increment `count` by `xs.size()` and call `super.addAll(xs)`. Internally, `BaseSet.addAll(xs)` loops and calls `this.add(x)` for each element. After creating an empty `CountingSet s`, calling `s.addAll([10, 20, 30])`, and then calling `s.add(40)`, what is `s.count`?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 7,
                'numeric_max' => 7,
                'explanation' => '`s.addAll([10, 20, 30])` first adds `3` to `count`, then `super.addAll` calls `this.add` three times, incrementing `count` by another `3` (`count = 6`). Next, `s.add(40)` increments `count` by `1`, yielding `count = 7` (even though the set only contains 4 elements).',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q18',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In Rust, why is implementation inheritance of structs completely absent, with code reuse achieved via struct composition and traits (including default trait methods)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Rust structs cannot contain functions or methods.'],
                    ['id' => 'b', 'text' => 'Eliminating struct inheritance avoids object slicing, fragile base-class state coupling, and multiple-inheritance diamond layouts while keeping data layout predictable and dispatch explicit (`impl Trait` vs `dyn Trait`).'],
                    ['id' => 'c', 'text' => 'Traits in Rust can inherit fields directly from other structs.'],
                    ['id' => 'd', 'text' => 'Rust compiles to Python bytecode where only composition exists.'],
                ],
                'correct' => ['b'],
                'explanation' => 'By separating data representation (`struct` composition) from behavioral contracts (`trait`s), Rust eliminates object slicing, fragile base-class field assumptions, and virtual-base layout complexity while supporting both monomorphized static dispatch and `dyn Trait` fat-pointer dynamic dispatch.',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q19',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Consider a C++ `clone()` method for polymorphic copying: `virtual Base* clone() const = 0;`. If `Derived` overrides it as `Derived* clone() const override { return new Derived(*this); }`, why does this compile, whereas `std::unique_ptr<Derived> clone() const override` fails to compile?',
                'options' => [
                    ['id' => 'a', 'text' => 'C++ covariant return types are permitted only for raw pointers and references to related polymorphic classes; `std::unique_ptr<Derived>` and `std::unique_ptr<Base>` are unrelated template instantiations.'],
                    ['id' => 'b', 'text' => '`std::unique_ptr` cannot be returned from virtual functions.'],
                    ['id' => 'c', 'text' => '`Derived*` is implicitly convertible to `void*`, whereas `std::unique_ptr` is not.'],
                    ['id' => 'd', 'text' => '`override` forbids smart pointers in C++17.'],
                ],
                'correct' => ['a'],
                'explanation' => 'C++ language rules allow covariant return types in virtual overrides only when the return types are raw pointers or references to classes in an accessible inheritance relationship. Because `std::unique_ptr<Derived>` does not inherit from `std::unique_ptr<Base>`, it is not a covariant return type (typically addressed via an NVI `unique_ptr<Base> clone()` wrapper calling a private `virtual Base* doClone()`).',
            ],
            [
                'external_id' => 'CSE-OOP-S03-Q20',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'You have a `Rectangle` class with `setWidth` and `setHeight` and need a `Square` class. Instead of making `Square extends Rectangle`, you use composition (`Square` wraps a private `Rectangle` or stores a single `side` field) and both implement `Shape` with `area()`. What key advantage does composition provide here?',
                'options' => [
                    ['id' => 'a', 'text' => '`Square` can now be passed to functions expecting mutable `Rectangle`s without breaking tests.'],
                    ['id' => 'b', 'text' => '`Square` never inherits `setWidth`/`setHeight` mutators whose independent postconditions contradict `width == height`, preserving LSP for both `Shape` and `Rectangle`.'],
                    ['id' => 'c', 'text' => 'Composition lets `Square` compute `area()` in $O(\log n)$ instead of $O(1)$.'],
                    ['id' => 'd', 'text' => 'Composition automatically synchronizes `Square` mutations across threads.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A mutable `Rectangle` promises independent `setWidth` and `setHeight` postconditions. By separating `Square` and `Rectangle` under a shared read-only `Shape` abstraction (or delegating internally without exposing `Rectangle`\'s mutators), neither class violates the other\'s behavioral contract.',
            ],
        ],
    ],
    [
        'set_number' => 4,
        'title' => 'Single/Multiple Dispatch & Method Resolution Order (C3)',
        'focus_topic' => 'C3 linearization, Python super(), double dispatch & multimethod ambiguity',
        'topic_code' => 'inheritance_and_polymorphism',
        'questions' => [
            [
                'external_id' => 'CSE-OOP-S04-Q01',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In Python 3, consider the class hierarchy:
```python
class A: pass
class B: pass
class C(A, B): pass
class D(B, A): pass
class E(C, D): pass
```
What happens when Python evaluates `class E(C, D): pass`?',
                'options' => [
                    ['id' => 'a', 'text' => 'It succeeds with MRO `[E, C, A, D, B, object]`.'],
                    ['id' => 'b', 'text' => 'It succeeds with MRO `[E, C, D, A, B, object]`.'],
                    ['id' => 'c', 'text' => 'Python raises `TypeError: Cannot create a consistent method resolution order (MRO) for bases A, B` because `C` requires `A` before `B` while `D` requires `B` before `A`.'],
                    ['id' => 'd', 'text' => 'It succeeds at class definition time and raises `AttributeError` only if a shared method is invoked on `E()`.'],
                ],
                'correct' => ['c'],
                'explanation' => 'Here $L[C] = [C, A, B, \text{object}]$ and $L[D] = [D, B, A, \text{object}]$. Merging $([C, A, B, O], [D, B, A, O], [C, D])$ picks `C` then `D`, leaving `merge([A, B, O], [B, A, O])`. Both `A` and `B` appear in the tail of the other list, violating C3 monotonicity and local precedence order, so Python rejects `E` immediately with `TypeError`.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q02',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'numeric',
                'stem' => 'Compute the C3 linearization (MRO) of `M` in Python 3:
```python
class X: pass
class Y: pass
class Z: pass
class A(X, Y): pass
class B(Y, Z): pass
class M(B, A, Z): pass
```
What is the 0-based index of `Y` in `M.__mro__` (where `M` is at index `0` and `object` is at the last index)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4,
                'numeric_max' => 4,
                'explanation' => 'We have $L[A] = [A, X, Y, O]$ and $L[B] = [B, Y, Z, O]$. Computing $L[M] = [M] + \text{merge}([B, Y, Z, O], [A, X, Y, O], [Z, O], [B, A, Z])$: pick `B`, then `A` (since `Y` is in the tail of `L[A]`), then `X` (`Y` still in tail of `L[A]`!), then `Y`, then `Z`, then `object`. Thus `M.__mro__` is `(M, B, A, X, Y, Z, object)`, where `Y` sits at 0-based index $4$.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q03',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In Python 3:
```python
class Base:
    def f(self): return ["Base"]
class Left(Base):
    def f(self): return ["Left"] + super().f()
class Right(Base):
    def f(self): return ["Right"] + super().f()
class Child(Left, Right):
    def f(self): return ["Child"] + super().f()
```
What does `Child().f()` return?',
                'options' => [
                    ['id' => 'a', 'text' => '`["Child", "Left", "Base"]`'],
                    ['id' => 'b', 'text' => '`["Child", "Left", "Right", "Base"]`'],
                    ['id' => 'c', 'text' => '`["Child", "Left", "Base", "Right", "Base"]`'],
                    ['id' => 'd', 'text' => '`["Child", "Right", "Left", "Base"]`'],
                ],
                'correct' => ['b'],
                'explanation' => '`Child.__mro__` is `(Child, Left, Right, Base, object)`. In Python, `super()` inside `Left.f` does NOT jump directly to `Left`\'s static parent `Base`; it advances to the next class after `Left` in `type(self).__mro__` (`Child.__mro__`), which is `Right`! Thus `Base.f` executes once, returning `["Child", "Left", "Right", "Base"]`.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q04',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Consider this Java code using single dispatch:
```java
class SpaceObject {}
class Asteroid extends SpaceObject {}
class Ship {
    String hit(SpaceObject o) { return "Ship-Obj"; }
    String hit(Asteroid a) { return "Ship-Ast"; }
}
class Cruiser extends Ship {
    @Override String hit(SpaceObject o) { return "Cruiser-Obj"; }
    @Override String hit(Asteroid a) { return "Cruiser-Ast"; }
}
Ship s = new Cruiser();
SpaceObject o = new Asteroid();
System.out.println(s.hit(o));
```
What is printed?',
                'options' => [
                    ['id' => 'a', 'text' => '`Cruiser-Ast`'],
                    ['id' => 'b', 'text' => '`Cruiser-Obj`'],
                    ['id' => 'c', 'text' => '`Ship-Ast`'],
                    ['id' => 'd', 'text' => '`Ship-Obj`'],
                ],
                'correct' => ['b'],
                'explanation' => 'Java performs single dispatch: overload resolution (`hit(SpaceObject)` vs `hit(Asteroid)`) happens at COMPILE TIME using the static type of argument `o` (`SpaceObject`), locking in the signature `hit(SpaceObject)`. At RUNTIME, virtual dispatch uses the dynamic type of the receiver `s` (`Cruiser`), invoking `Cruiser.hit(SpaceObject)` and printing `Cruiser-Obj`.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q05',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'How does the Visitor pattern emulate double dispatch in a single-dispatch language like Java or C++?',
                'options' => [
                    ['id' => 'a', 'text' => 'It uses `instanceof` chains inside a static utility function to achieve $O(1)$ dispatch.'],
                    ['id' => 'b', 'text' => 'It chains two virtual calls: `element.accept(visitor)` dynamically resolves the concrete `Element` type (`this`), which then invokes `visitor.visitConcreteElement(this)` to dynamically resolve the concrete `Visitor` type with the exact static type of `this`.'],
                    ['id' => 'c', 'text' => 'It injects extra argument pointers directly into the JVM vtable at runtime.'],
                    ['id' => 'd', 'text' => 'It relies on compile-time template specialization of `accept`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'The first virtual call `element.accept(visitor)` dispatches on the runtime type of `element`. Inside `ConcreteElement::accept(Visitor& v)`, `this` now has static type `ConcreteElement*`, so `v.visit(*this)` dispatches on the runtime type of `v` while selecting the `ConcreteElement` overload at compile time.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q06',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In a language with true symmetric multiple dispatch (such as Julia or CLOS), suppose a binary multimethod defines two methods: `collide(Asteroid, SpaceObject)` and `collide(SpaceObject, Ship)`, where `Asteroid <: SpaceObject` and `Ship <: SpaceObject`. What happens on calling `collide(Asteroid(), Ship())`?',
                'options' => [
                    ['id' => 'a', 'text' => '`collide(Asteroid, SpaceObject)` always wins because left arguments have higher priority than right arguments.'],
                    ['id' => 'b', 'text' => 'Neither method is strictly more specific than the other on all arguments, resulting in a dispatch ambiguity error (in symmetric dispatch like Julia) unless a tie-breaking method `collide(Asteroid, Ship)` is provided.'],
                    ['id' => 'c', 'text' => 'Both methods execute sequentially and their results are merged.'],
                    ['id' => 'd', 'text' => 'The runtime casts both arguments to `SpaceObject` and fails with `NoMethodError`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Under symmetric multiple dispatch, method $M_1$ is more specific than $M_2$ iff every parameter of $M_1$ is at least as specific as $M_2$\'s and at least one is strictly more specific. Here `(Asteroid, SpaceObject)` beats `(SpaceObject, Ship)` in arg 1, while `(SpaceObject, Ship)` beats `(Asteroid, SpaceObject)` in arg 2—creating an ambiguity resolved by defining `collide(Asteroid, Ship)`. (In asymmetric left-to-right CLOS precedence, arg 1 breaks the tie, whereas symmetric Julia raises `MethodError: ambiguous`.)',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q07',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'numeric',
                'stem' => 'A game engine implements symmetric binary multiple dispatch for `interact(Entity, Entity)` using a naive dense 2D function-pointer dispatch table over $N = 9$ concrete `Entity` leaf subclasses (and no abstract entries in the table). How many entries must this 2D dispatch table contain?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 81,
                'numeric_max' => 81,
                'explanation' => 'A dense 2-argument dispatch matrix indexing `(type_id_1, type_id_2)` over $N = 9$ concrete leaf classes requires $N \times N = 9^2 = 81$ entries (since `interact(A, B)` and `interact(B, A)` are distinct ordered argument pairs unless explicit symmetry folding is applied).',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q08',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_multi',
                'stem' => 'Which formal properties are guaranteed by the C3 superclass linearization algorithm used in Python, Dylan, and Raku?',
                'options' => [
                    ['id' => 'a', 'text' => 'Extended precedence graph consistency: a subclass always appears before all of its ancestors in the MRO.'],
                    ['id' => 'b', 'text' => 'Local precedence order: in `class C(A, B)`, `A` always appears before `B` in `C`\'s MRO.'],
                    ['id' => 'c', 'text' => 'Monotonicity: if `C1` precedes `C2` in `P`\'s MRO, then `C1` must also precede `C2` in the MRO of every valid subclass of `P`.'],
                    ['id' => 'd', 'text' => 'Completeness: every directed acyclic inheritance graph is guaranteed to have a valid C3 linearization.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'C3 guarantees subclass-before-superclass precedence, preservation of local declaration order (`A` before `B`), and monotonicity across subclasses. Because those three constraints can conflict in certain DAGs (such as `C(A, B)` and `D(B, A)` having a common child `E(C, D)`), C3 is NOT complete over arbitrary DAGs—it rejects inconsistent hierarchies.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q09',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In the classic pre-Python-2.3 old-style Depth-First Left-to-Right (DFLR) MRO:
```python
class O: def who(self): return "O"
class A(O): pass
class B(O): def who(self): return "B"
class C(A, B): pass
```
Why was DFLR replaced by C3 linearization?',
                'options' => [
                    ['id' => 'a', 'text' => 'DFLR was $O(2^n)$ slower at runtime on method lookup.'],
                    ['id' => 'b', 'text' => 'Under DFLR, `C`\'s MRO was `[C, A, O, B, O]` (deduplicated `[C, A, O, B]`), which put grandparent `O` BEFORE `B`, causing `C().who()` to return `"O"` and silently masking `B`\'s override!'],
                    ['id' => 'c', 'text' => 'DFLR could not support single inheritance.'],
                    ['id' => 'd', 'text' => 'DFLR allowed methods to execute before `__init__`.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Depth-First Left-to-Right visits `A` and then immediately visits `A`\'s parent `O` before `B`. In a diamond hierarchy where `B` overrides `O.who`, DFLR places `O` ahead of `B`, breaking the fundamental rule that a subclass (`B`) must take precedence over its own ancestor (`O`). C3 produces `[C, A, B, O]`.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q10',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'When building cooperative multiple-inheritance mixins in Python using `super()`, a subtle crash occurs if `Left.__init__(self, x)` passes `x` to `super().__init__(x)` and `Right.__init__(self)` takes no arguments. What is the idiomatic Python pattern to make cooperative `super().__init__` safe across arbitrary MRO orderings?',
                'options' => [
                    ['id' => 'a', 'text' => 'Avoid `super()` completely and call `Base.__init__(self)` explicitly in every class.'],
                    ['id' => 'b', 'text' => 'Accept `**kwargs`, consume only the class\'s own keyword arguments, and forward `super().__init__(**kwargs)` (with a root base accepting no leftover kwargs so typos fail at `object.__init__`).'],
                    ['id' => 'c', 'text' => 'Use `@staticmethod` on `__init__`.'],
                    ['id' => 'd', 'text' => 'Pass `*args` unchanged in every class without stripping consumed parameters.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Because `super()` routes through an MRO unknown when writing each mixin individually, keyword-only arguments with `**kwargs` stripping let each class extract its own parameters and forward the rest, while `object.__init__()` rejects any unrecognized leftover keyword arguments.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q11',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'numeric',
                'stem' => 'In Python 3:
```python
class O: pass
class A(O): pass
class B(O): pass
class C(O): pass
class D(A, B): pass
class E(B, C): pass
class F(D, E): pass
```
What is the 0-based index of `B` in `F.__mro__` (where `F` is at index `0` and `object` is at the last index)?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 4,
                'numeric_max' => 4,
                'explanation' => '$L[D] = [D, A, B, O, \text{object}]$ and $L[E] = [E, B, C, O, \text{object}]$. Merging $([D, A, B, O, \text{object}], [E, B, C, O, \text{object}], [D, E])$ picks `D`, then `A`, then `E` (because `B` appears in the tail of `L[E]`), followed by `B`, `C`, `O`, and `object`. The resulting MRO is `(F, D, A, E, B, C, O, object)`, placing `B` at 0-based index $4$.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q12',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In C#, how does invoking `Handle((dynamic)shape1, (dynamic)shape2)` achieve runtime multiple dispatch across both argument types?',
                'options' => [
                    ['id' => 'a', 'text' => 'The C# compiler statically generates a 2D jump table at compile time without runtime binder involvement.'],
                    ['id' => 'b', 'text' => 'The DLR (Dynamic Language Runtime) performs runtime overload resolution using the runtime types of all `dynamic` arguments and caches the selected call-site target via CallSite caching.'],
                    ['id' => 'c', 'text' => 'C# converts both arguments to `object` and calls `Object.Equals`.'],
                    ['id' => 'd', 'text' => 'It delegates to Python\'s C3 MRO inside the CLR.'],
                ],
                'correct' => ['b'],
                'explanation' => 'C#\'s `dynamic` leverages the DLR runtime binder at each call site: on the first invocation for a combination of runtime types, it executes C# overload resolution against the actual runtime types and caches the resulting delegate in an inline `CallSite` cache for fast subsequent calls.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q13',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In Smalltalk and Ruby, every method call (including `3 + 4`) is single-dispatch message passing on the receiver (`3`). When evaluating `3 + 4.5` (an `Integer` plus a `Float`), how do pure single-dispatch languages typically resolve the mixed-type operation without hardcoding `Float` inside `Integer.+` for every numeric type?',
                'options' => [
                    ['id' => 'a', 'text' => 'Using the `coerce` / double-dispatch protocol: `Integer.+` sees it doesn\'t handle `Float`, calls `other.coerce(self)` returning `[3.0, 4.5]`, and re-dispatches `3.0 + 4.5`.'],
                    ['id' => 'b', 'text' => 'By disabling dynamic dispatch for all numeric operators.'],
                    ['id' => 'c', 'text' => 'By using C++ templates at compile time.'],
                    ['id' => 'd', 'text' => 'By truncating `4.5` to `4` so both operands are `Integer`.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Ruby and Smalltalk use a reverse double-dispatch (`coerce` in Ruby, `retry:` / `adaptToFloat:` in Smalltalk): when `a + b` cannot handle `b` directly, `a` asks `b.coerce(a)` to promote both operands to a common compatible representation (`Float`) and then invokes `+` on the promoted receiver.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q14',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_multi',
                'stem' => 'Why does adding a new concrete `Element` subclass (e.g., `ModuloExpr`) to an AST modeled with the Visitor pattern require touching every existing `Visitor` implementation, whereas adding a new operation (`TypeCheckVisitor`) touches none of the `Element` classes?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because the `Visitor` interface must list a `visit(ConcreteElement)` overload for every concrete element type, coupling all visitors to the closed set of elements.'],
                    ['id' => 'b', 'text' => 'Because adding a new operation only requires defining one new `Visitor` subclass implementing the existing `visit(...)` methods, without modifying any `Element` class.'],
                    ['id' => 'c', 'text' => 'This asymmetry is a classic manifestation of Wadler\'s Expression Problem in single-dispatch OOP.'],
                    ['id' => 'd', 'text' => 'Because `accept()` methods are `static` and cannot be overridden by new elements.'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Standard virtual methods on `Element` make adding new elements easy and adding new operations hard; Visitor inverts the matrix, making new operations easy and new elements hard (requiring edits to the `Visitor` interface and all concrete visitors). This dual extensibility tension is the Expression Problem.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q15',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Consider Python\'s `super(Cls, obj)` two-argument form inside `class D(B, C)` where `D.__mro__ = (D, B, C, A, object)`. If `d = D()` and code calls `super(B, d).foo()`, where does method lookup for `foo` begin?',
                'options' => [
                    ['id' => 'a', 'text' => 'At `B` itself'],
                    ['id' => 'b', 'text' => 'At `C`, the class immediately following `B` in `type(d).__mro__`'],
                    ['id' => 'c', 'text' => 'At `A`, skipping `C` because `B` inherits directly from `A`'],
                    ['id' => 'd', 'text' => 'At `D`, restarting from the bottom of the hierarchy'],
                ],
                'correct' => ['b'],
                'explanation' => '`super(Cls, obj)` searches `type(obj).__mro__` starting immediately AFTER `Cls`. Since `type(d).__mro__` is `(D, B, C, A, object)`, `super(B, d)` begins searching at `C`, then `A`, then `object`.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q16',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In dynamically typed OOP languages with inline caching (such as V8 for JavaScript or HotSpot JVM), what distinguishes a **monomorphic** call site from a **megamorphic** call site?',
                'options' => [
                    ['id' => 'a', 'text' => 'Monomorphic sites have observed only one receiver class/hidden-class and can be speculatively inlined with a single type guard; megamorphic sites exceed the polymorphic cache threshold (typically >4 classes) and fall back to a slower hash/vtable lookup without inlining.'],
                    ['id' => 'b', 'text' => 'Monomorphic sites only call `static` functions, whereas megamorphic sites use multiple inheritance.'],
                    ['id' => 'c', 'text' => 'Megamorphic call sites are faster because the JIT merges all target methods into one block.'],
                    ['id' => 'd', 'text' => 'Monomorphic call sites cannot be devirtualized by JIT compilers.'],
                ],
                'correct' => ['a'],
                'explanation' => 'JIT inline caches track the runtime types observed at each call site. A monomorphic site (1 observed class) can be devirtualized and inlined behind one cheap class-pointer guard; a polymorphic site (2–4 classes) uses a short decision tree; a megamorphic site (>4 classes) overflows the PIC and falls back to generic dispatch.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q17',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'In C++, why is `std::visit(visitor, variantA, variantB)` considered a form of static/bounded multiple dispatch?',
                'options' => [
                    ['id' => 'a', 'text' => 'It uses RTTI `dynamic_cast` loops at runtime over open class hierarchies.'],
                    ['id' => 'b', 'text' => 'For closed sets of alternative types $N_A \times N_B$, the compiler generates a constant-time jump table of function pointers indexed by `(variantA.index(), variantB.index())`, statically type-checking exhaustiveness at compile time.'],
                    ['id' => 'c', 'text' => 'It requires all alternative types in `std::variant` to share a common virtual base class.'],
                    ['id' => 'd', 'text' => 'It dispatches solely on `variantA.index()` and ignores `variantB`.'],
                ],
                'correct' => ['b'],
                'explanation' => '`std::visit` over $k$ variants builds a compile-time $k$-dimensional function-pointer matrix indexed by the active `index()` of each variant, achieving $O(1)$ multi-dispatch without virtual base classes or open-hierarchy RTTI, and requiring the visitor to handle all combinations.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q18',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Suppose Python class `A` defines `x = 1`, `B(A)` overrides `x = 2`, `C(A)` does not define `x`, and `D(C, B)` inherits from `C` then `B`. What does `D().x` evaluate to under Python 3 C3 MRO?',
                'options' => [
                    ['id' => 'a', 'text' => '`1`, because `C` is listed first and inherits `x = 1` from `A`'],
                    ['id' => 'b', 'text' => '`2`, because `D.__mro__` is `(D, C, B, A, object)` so `B` is checked before `A`'],
                    ['id' => 'c', 'text' => '`AttributeError`, because `C` and `B` conflict'],
                    ['id' => 'd', 'text' => '`TypeError` during class creation of `D`'],
                ],
                'correct' => ['b'],
                'explanation' => 'By C3 linearization, $L[D] = [D] + \text{merge}([C, A, O], [B, A, O], [C, B]) = [D, C, B, A, O]$. Lookup starts at `D`, checks `C` (not found), checks `B` (found `x = 2`), and returns `2` without prematurely ascending to `A`.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q19',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'What happens in Python 3 if a class `C` calls `super().save()` inside `save(self)`, `C` inherits from `Mixin` and `Base` (`class C(Mixin, Base)`), and `Mixin.save` forgets to call `super().save()`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Python automatically calls `Base.save()` after `Mixin.save()` returns.'],
                    ['id' => 'b', 'text' => 'The `super()` chain terminates at `Mixin.save()`, so `Base.save()` is never executed!'],
                    ['id' => 'c', 'text' => 'Python raises `RuntimeError: incomplete super chain`.'],
                    ['id' => 'd', 'text' => '`C.save()` enters infinite recursion.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Cooperative multiple inheritance via `super()` relies on every intermediate class in the MRO forwarding `super().method()` unless it is intentionally the terminal handler. If `Mixin.save` omits `super().save()`, subsequent classes in `C.__mro__` (like `Base`) are skipped.',
            ],
            [
                'external_id' => 'CSE-OOP-S04-Q20',
                'topic_code' => 'inheritance_and_polymorphism',
                'type' => 'mcq_single',
                'stem' => 'Why can calling a virtual method from a constructor in C++ NOT participate in dynamic dispatch to the derived class, whereas in Java it CAN?',
                'options' => [
                    ['id' => 'a', 'text' => 'In C++, during `Base::Base()`, the object\'s `vptr` points to `Base`\'s vtable and derived members do not yet exist; in Java, the object\'s class tag/vtable is already set to `Derived` upon allocation (with derived fields zero-initialized) before constructors run.'],
                    ['id' => 'b', 'text' => 'C++ forbids constructors from having function calls inside their body.'],
                    ['id' => 'c', 'text' => 'Java delays calling `Base`\'s constructor until after `Derived`\'s constructor finishes.'],
                    ['id' => 'd', 'text' => 'C++ vtables are allocated only after the destructor runs.'],
                ],
                'correct' => ['a'],
                'explanation' => 'During a C++ `Base` constructor, the dynamic type of `*this` is `Base` (`vptr` points to `Base`\'s vtable) to prevent accessing uninitialized `Derived` state. In Java (and C#), the JVM installs `Derived`\'s class pointer and zeroes all fields at allocation time, so a virtual call inside `Base()` dispatches to `Derived`\'s override—seeing zeroed/`null` `Derived` fields!',
            ],
        ],
    ],
    [
        'set_number' => 5,
        'title' => 'Virtual Tables (vtable/vptr) & Object Memory Layout',
        'focus_topic' => 'vptr placement, alignment, multiple/virtual inheritance thunks & devirtualization',
        'topic_code' => 'exceptions_and_memory',
        'questions' => [
            [
                'external_id' => 'CSE-OOP-S05-Q01',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'Assume a 64-bit C++ ABI where `sizeof(vptr) = 8`, `sizeof(long) = 8`, `sizeof(int) = 4`, and alignment equals size for primitives and pointers:
```cpp
struct Base {
    virtual void f() {}
    int a;
    int b;
};
struct Derived : Base {
    virtual void g() {}
    int c;
    long d;
};
```
What is `sizeof(Derived)` in bytes?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 32,
                'numeric_max' => 32,
                'explanation' => '`Base` holds `vptr` (offsets 0..7), `int a` (8..11), and `int b` (12..15), so `sizeof(Base) = 16` with no tail padding. `Derived` shares `Base`\'s single `vptr` (adding `g` to `Derived`\'s vtable, not adding a second `vptr`), places `int c` at offsets 16..19, adds 4 bytes padding at 20..23 for 8-byte alignment of `long d` at 24..31, giving `sizeof(Derived) = 32` bytes.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q02',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'Assume a 64-bit C++ ABI (`sizeof(vptr) = 8`, `sizeof(long) = 8`):
```cpp
struct A { virtual void f() {} long x; };
struct B { virtual void g() {} long y; };
struct C : A, B {
    void f() override {}
    void g() override {}
    long z;
};
```
If `C* pc = new C();` has numerical address `0x1000` (4096 decimal) and we perform `B* pb = pc;`, what is the byte offset `reinterpret_cast<uintptr_t>(pb) - reinterpret_cast<uintptr_t>(pc)`?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 16,
                'numeric_max' => 16,
                'explanation' => 'In non-virtual multiple inheritance `struct C : A, B`, `A` is laid out first at offset 0 (`vptr_A` 8 bytes + `long x` 8 bytes = 16 bytes, no tail padding), followed immediately by subobject `B` at offset 16 (`vptr_B` 8 bytes + `long y` 8 bytes). Upcasting `C*` to `B*` adds `+16` bytes to point to the `B` subobject.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q03',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In the multiple-inheritance hierarchy `struct C : A, B` above, when `B* pb = pc; pb->g();` executes `C::g()`, why does `C`\'s secondary vtable (for `B`) typically point to a small `this`-adjustment thunk rather than directly to `C::g`?',
                'options' => [
                    ['id' => 'a', 'text' => '`C::g` expects `this` to point to the start of the complete `C` object (offset 0), whereas `pb` points to the `B` subobject (offset +16), so the thunk subtracts 16 from `this` before jumping to `C::g`.'],
                    ['id' => 'b', 'text' => 'The thunk converts `B`\'s virtual function into a `static` function at runtime.'],
                    ['id' => 'c', 'text' => 'C++ requires every `override` to copy all fields of `B` into `A` before entering `g()`.'],
                    ['id' => 'd', 'text' => 'The thunk allocates a temporary `B` object on the stack.'],
                ],
                'correct' => ['a'],
                'explanation' => 'At the call site `pb->g()`, the compiler only sees static type `B*`, so it passes `pb` (pointing to the `B` subobject at `C + 16`) as `this`. However, `C::g` accesses `C`\'s members relative to the start of `C`. The secondary vtable slot therefore points to a non-virtual thunk that adjusts `this -= 16` and tail-jumps to `C::g`.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q04',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Suppose `B* pb = nullptr;` in `struct C : A, B` (where `B` sits at offset +16 inside `C`). What MUST `C* pc = static_cast<C*>(pb);` produce according to the C++ standard?',
                'options' => [
                    ['id' => 'a', 'text' => '`reinterpret_cast<uintptr_t>(-16)` (underflow pointer arithmetic)'],
                    ['id' => 'b', 'text' => '`nullptr`, because the compiler inserts a null-check branch so null pointers remain null instead of shifting by `-16`'],
                    ['id' => 'c', 'text' => 'Undefined Behavior even if `pc` is never dereferenced'],
                    ['id' => 'd', 'text' => 'A `std::bad_cast` exception at runtime'],
                ],
                'correct' => ['b'],
                'explanation' => 'C++ guarantees that converting a null pointer between base and derived classes produces a null pointer of the target type. Compilers emit a conditional check (`pb ? pb - 16 : nullptr`) for both upcasts and downcasts involving non-zero subobject offsets.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q05',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'What happens if a C++ `Base` constructor calls a **pure virtual** function `init()` directly (`Base() { init(); }`), or indirectly via a non-virtual helper `Base() { setup(); }` where `setup()` calls `init()`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Direct call `init()` is typically caught as a linker error or Undefined Behavior (calling pure virtual), while indirect call via `setup()` compiles and triggers Undefined Behavior / runtime abort (`pure virtual method called`) because `vptr` still points to `Base`\'s vtable.'],
                    ['id' => 'b', 'text' => 'Both safely dispatch to `Derived::init()` because `Derived` always overrides pure virtual functions.'],
                    ['id' => 'c', 'text' => 'The compiler silently skips calling `init()` inside constructors.'],
                    ['id' => 'd', 'text' => 'Both throw a catchable `std::bad_function_call` exception.'],
                ],
                'correct' => ['a'],
                'explanation' => 'During `Base::Base()`, the dynamic type is `Base`, so virtual dispatch resolves `init()` in `Base`\'s vtable (which has no implementation, often `__cxa_pure_virtual`). Calling a pure virtual function directly or indirectly from a constructor or destructor is Undefined Behavior per the C++ standard.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q06',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'In the diamond virtual inheritance hierarchy below:
```cpp
struct Base { virtual void f() {} long a; };
struct L : virtual Base { virtual void g() {} long b; };
struct R : virtual Base { virtual void h() {} long c; };
struct D : L, R { long d; };
```
How many distinct `Base` subobjects are contained inside a single instance of `D`?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 1,
                'numeric_max' => 1,
                'explanation' => 'Because both `L` and `R` inherit from `Base` using `virtual` inheritance, `Base` is shared as a single virtual base subobject within `D` (unlike non-virtual diamond inheritance, which would create $2$ distinct `Base` subobjects).',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q07',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'How does the 64-bit Itanium C++ ABI locate a `virtual Base` subobject inside `L` when given an arbitrary `L* ptr` (which might point either to a standalone `L` or to the `L` subobject inside `D : L, R`)?',
                'options' => [
                    ['id' => 'a', 'text' => 'At a compile-time constant offset from `ptr`, identical for both `L` and `D`'],
                    ['id' => 'b', 'text' => 'By reading a `vbase_offset` stored at a negative offset inside the vtable pointed to by `ptr`\'s `vptr` and adding it to `ptr`'],
                    ['id' => 'c', 'text' => 'By scanning the heap allocator metadata for `Base`\'s magic header'],
                    ['id' => 'd', 'text' => 'By invoking `dynamic_cast` on every member field access'],
                ],
                'correct' => ['b'],
                'explanation' => 'Because `L`\'s offset to `Base` differs depending on whether `L` is standalone or part of `D` (where `R` sits between `L` and `Base`), the offset cannot be hardcoded at compile time. Under the Itanium ABI, the vtable contains negative-offset metadata (`vbase_offset`) for `L`-in-`L` vs `L`-in-`D`, allowing $O(1)$ dynamic offset lookup via `vptr`. (MSVC uses a dedicated `vbptr` pointing to a `vbtable`.)',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q08',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_multi',
                'stem' => 'Which compiler/runtime optimizations can **devirtualize** a C++ virtual call `ptr->foo()` into a direct call (and potentially inline it)?',
                'options' => [
                    ['id' => 'a', 'text' => 'Calling `foo()` on a value object or local variable whose concrete dynamic type is statically known (`Derived d; d.foo();`)'],
                    ['id' => 'b', 'text' => 'Declaring the method or class `final` (`void foo() override final;` or `class Derived final`), proving no further overrides exist'],
                    ['id' => 'c', 'text' => 'Whole-program / Link-Time Optimization (LTO) proving no subclass overrides `Base::foo()` in the entire linked binary'],
                    ['id' => 'd', 'text' => 'Replacing `struct` with `class` in the declaration'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'Devirtualization succeeds when the compiler can statically prove the dynamic target: when calling on a non-pointer/non-reference value, when `final` blocks further overrides (on a `Derived*` or `final` method), or when LTO/whole-program analysis sees the closed hierarchy. `struct` vs `class` only affects default access/inheritance visibility, not vtable layout.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q09',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In C++, `vptr` is per-_______ and `vtable` is per-_______ (excluding intermediate construction/destruction vtables).',
                'options' => [
                    ['id' => 'a', 'text' => 'class; object instance'],
                    ['id' => 'b', 'text' => 'object instance (or polymorphic base subobject); class'],
                    ['id' => 'c', 'text' => 'virtual method; object instance'],
                    ['id' => 'd', 'text' => 'thread; compilation unit'],
                ],
                'correct' => ['b'],
                'explanation' => 'Each polymorphic class has static read-only `vtable`(s) emitted once in `.rodata` (per class), while each instantiated object embeds `vptr`(s) pointing to the appropriate vtable for its dynamic type.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q10',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does making a C++ class polymorphic (adding a single `virtual` function) disqualify it from being a `standard-layout` / `trivially copyable` type suitable for `memcpy` serialization?',
                'options' => [
                    ['id' => 'a', 'text' => 'Virtual functions make `sizeof` undefined at compile time.'],
                    ['id' => 'b', 'text' => 'The hidden `vptr` may be corrupted or point to an invalid/wrong-process vtable address across `memcpy` or IPC, and C++ forbids `memcpy`-ing non-trivially-copyable objects (Undefined Behavior).'],
                    ['id' => 'c', 'text' => 'Virtual functions prevent the class from having `public` fields.'],
                    ['id' => 'd', 'text' => 'Adding `virtual` moves all member variables onto the heap.'],
                ],
                'correct' => ['b'],
                'explanation' => 'A `vptr` is an internal pointer managed by constructors/destructors (and affected by ASLR across processes or subobject slicing). `memcpy` over a polymorphic object overwrites `vptr` and invokes Undefined Behavior under C++ object-model rules.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q11',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'During construction of `Derived` (where `Derived : Base`), what is the sequence of `vptr` updates from raw memory allocation until `Derived::Derived()` finishes?',
                'options' => [
                    ['id' => 'a', 'text' => '`vptr` is set directly to `Derived`\'s vtable before `Base::Base()` begins.'],
                    ['id' => 'b', 'text' => '`Base::Base()` sets `vptr` to `Base`\'s vtable; once `Base::Base()` finishes, `Derived::Derived()` overwrites `vptr` to `Derived`\'s vtable before initializing `Derived`\'s members/body.'],
                    ['id' => 'c', 'text' => '`vptr` remains `nullptr` until `Derived::Derived()` exits.'],
                    ['id' => 'd', 'text' => '`vptr` is updated only on the first virtual function call.'],
                ],
                'correct' => ['b'],
                'explanation' => 'In C++, constructors execute base-to-derived, and each constructor sets `vptr` to its own class\'s vtable upon entry (after its own bases finish). Thus virtual calls inside `Base::Base()` see `Base`\'s vtable, and once `Derived::Derived()` starts, `vptr` switches to `Derived`\'s vtable (and during destruction, the exact reverse occurs!).',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q12',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Why does Rust\'s dynamic dispatch (`&dyn Trait` or `Box<dyn Trait>`) use a **fat pointer** (2 pointers: data pointer + vtable pointer) instead of embedding a `vptr` inside every struct instance like C++ and Java?',
                'options' => [
                    ['id' => 'a', 'text' => 'So structs with no trait usage pay zero `vptr` memory overhead, and external traits can be implemented retroactively for existing/primitive types (like `i32`) without modifying their in-memory struct layout.'],
                    ['id' => 'b', 'text' => 'Because Rust structs cannot align pointers to 8 bytes.'],
                    ['id' => 'c', 'text' => 'So `dyn Trait` supports multiple inheritance of struct fields.'],
                    ['id' => 'd', 'text' => 'Because fat pointers eliminate cache misses when reading struct fields.'],
                ],
                'correct' => ['a'],
                'explanation' => 'External fat pointers keep concrete types (`struct`, `i32`) free of hidden `vptr` fields, allowing zero-cost value layout and retroactive `impl MyTrait for ForeignType` without changing `ForeignType`\'s size or ABI.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q13',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In C++, why is `template <typename T> virtual void process(T val)` (a virtual member function template) illegal?',
                'options' => [
                    ['id' => 'a', 'text' => 'Templates cannot accept value parameters.'],
                    ['id' => 'b', 'text' => 'A class\'s vtable must have a fixed size known when the class definition is compiled, whereas a member template can be instantiated with arbitrarily many types `T` across separate translation units.'],
                    ['id' => 'c', 'text' => 'Virtual functions cannot have return type `void`.'],
                    ['id' => 'd', 'text' => 'C++ templates are expanded at runtime after vtables are loaded.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Each virtual function requires a fixed slot index in the class\'s vtable, finalized when the class is defined. Because a member template can be instantiated with new types `T` in downstream translation units that never existed when the base class was compiled, the vtable layout cannot be fixed.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q14',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In a 64-bit JVM (HotSpot with compressed OOPs disabled), every heap object has a 16-byte header (8-byte Mark Word + 8-byte Klass pointer). If `class Base` has `int a;` and `class Sub extends Base` adds `byte b;`, what happens on `Sub` vs C++ `Derived`?',
                'options' => [
                    ['id' => 'a', 'text' => 'Java objects do not store a Klass/vtable pointer because all methods are statically linked.'],
                    ['id' => 'b', 'text' => 'Every Java heap object stores the Klass pointer (analogous to `vptr` + RTTI) inside its object header (and HotSpot can even pack `Sub`\'s `byte b` into alignment gaps of `Base`!), whereas C++ only adds `vptr` if a class has virtual functions.'],
                    ['id' => 'c', 'text' => 'Java allocates one `vptr` per implemented interface inside every object instance.'],
                    ['id' => 'd', 'text' => 'Java forbids fields smaller than 4 bytes inside subclasses.'],
                ],
                'correct' => ['b'],
                'explanation' => 'All Java objects carry a Klass metadata pointer in their object header (used for virtual dispatch, `instanceof`, reflection, and GC), while non-virtual C++ classes pay zero `vptr` cost. Java interface dispatch uses `itable` lookups via the single Klass pointer rather than embedding extra per-interface `vptr`s in each instance.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q15',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'numeric',
                'stem' => 'In C++ on a 64-bit system (`sizeof(vptr) = 8`, `sizeof(long) = 8`), consider:
```cpp
struct A { virtual void f1() {} long a; };
struct B { virtual void f2() {} long b; };
struct C { virtual void f3() {} long c; };
struct D : A, B, C {
    void f1() override {}
    void f2() override {}
    void f3() override {}
    virtual void f4() {}
};
```
How many `vptr` fields are embedded inside a single `D` object?',
                'options' => null,
                'correct' => null,
                'numeric_min' => 3,
                'numeric_max' => 3,
                'explanation' => '`D` inherits non-virtually from three polymorphic base classes `A`, `B`, and `C`. `D` shares `A`\'s `vptr` as its primary `vptr` (adding `f4` to that primary vtable), while `B` and `C` each retain their own subobject `vptr` so `B*` and `C*` pointers work directly. Total `vptr`s in `D` = $3$.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q16',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'What is the fundamental performance difference between **C++ vtable dispatch** and **Java interface (`invokeinterface`) / Go interface** dispatch?',
                'options' => [
                    ['id' => 'a', 'text' => 'C++ virtual calls index a fixed compile-time slot offset in the vtable ($O(1)$ double-dereference), whereas Java `invokeinterface` cannot rely on a single global slot offset across unrelated implementing classes and uses `itable` scanning or polymorphic inline caches.'],
                    ['id' => 'b', 'text' => 'Java `invokeinterface` is always faster because interfaces have no fields.'],
                    ['id' => 'c', 'text' => 'C++ vtable dispatch performs a hash-table lookup by string method name on every call.'],
                    ['id' => 'd', 'text' => 'Go interface calls are statically bound at compile time.'],
                ],
                'correct' => ['a'],
                'explanation' => 'Under single inheritance (`invokevirtual` / single-inheritance C++), a method has a fixed slot index $k$ across all subclasses. For arbitrary interfaces implemented by unrelated classes in any combination, two interfaces could collide at slot $k$, so JVM `invokeinterface` searches an `itable` (accelerated by JIT inline caching), while Go builds per `(concrete_type, interface_type)` `itab`s.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q17',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_multi',
                'stem' => 'Beyond raw function pointers for virtual methods, what additional metadata does an Itanium C++ ABI `vtable` typically store (often at negative indices relative to the address `vptr` points to)?',
                'options' => [
                    ['id' => 'a', 'text' => '`offset-to-top` (used by `dynamic_cast<void*>` to recover the start of the complete object from a secondary base subobject)'],
                    ['id' => 'b', 'text' => 'Pointer to the `type_info` (RTTI) object for `typeid` and `dynamic_cast`'],
                    ['id' => 'c', 'text' => '`vbase_offset` entries for locating virtual base subobjects'],
                    ['id' => 'd', 'text' => 'The heap reference count of every live instance of the class'],
                ],
                'correct' => ['a', 'b', 'c'],
                'explanation' => 'In the Itanium C++ ABI, `vptr` points to the first virtual function slot; negative offsets behind that pointer hold `type_info*` (RTTI), `offset-to-top` (so `dynamic_cast` can locate the complete object from any subobject `vptr`), and `vbase_offset` / `vcall_offset` entries for virtual inheritance. Instance reference counts never live in the shared per-class vtable.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q18',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In C++, why is `sizeof(EmptyWithVirtual)` equal to `8` bytes on 64-bit platforms even if the class declares ZERO data members, whereas `sizeof(EmptyNoVirtual)` is `1` byte?',
                'options' => [
                    ['id' => 'a', 'text' => 'The compiler inserts an 8-byte `vptr` into every instance of a class that has at least one virtual function.'],
                    ['id' => 'b', 'text' => 'Virtual functions increase `char` size from 1 byte to 8 bytes.'],
                    ['id' => 'c', 'text' => 'Every virtual method itself is stored inline inside each object instance.'],
                    ['id' => 'd', 'text' => 'Empty classes with virtual functions are padded to cache-line size (8 bytes).'],
                ],
                'correct' => ['a'],
                'explanation' => 'An empty non-virtual class requires 1 byte solely so distinct objects have distinct addresses. Adding a virtual function injects a hidden `vptr` member (8 bytes on 64-bit) into every instance; the function bodies themselves live once in `.text` and their pointers live once in the class\'s `vtable`.',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q19',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'Look at `Base* arr = new Derived[3];` where `sizeof(Base) = 16` and `sizeof(Derived) = 32`. What happens when executing `arr[1].virtualMethod();`?',
                'options' => [
                    ['id' => 'a', 'text' => 'It cleanly invokes `Derived::virtualMethod()` on the second `Derived` element because `vptr` stores `sizeof(Derived)`.'],
                    ['id' => 'b', 'text' => 'Undefined Behavior! Pointer arithmetic `arr[1]` advances by `sizeof(Base)` (16 bytes) instead of `sizeof(Derived)` (32 bytes), landing inside the middle of `arr[0]` and reading garbage as a `vptr`.'],
                    ['id' => 'c', 'text' => 'It fails to compile because `Derived[]` cannot decay to `Base*`.'],
                    ['id' => 'd', 'text' => 'It safely slices each element during array indexing.'],
                ],
                'correct' => ['b'],
                'explanation' => 'C++ arrays are NOT polymorphic! `new Derived[3]` converts to `Base*` (array-to-pointer decay), and indexing `arr[i]` computes `address(arr) + i * sizeof(Base)`. When `sizeof(Derived) != sizeof(Base)`, `arr[1]` points halfway into `arr[0]`, misaligning `vptr` and causing Undefined Behavior (just like `delete[] arr` on a `Base*`).',
            ],
            [
                'external_id' => 'CSE-OOP-S05-Q20',
                'topic_code' => 'exceptions_and_memory',
                'type' => 'mcq_single',
                'stem' => 'In a C++ class hierarchy with a single virtual method `virtual int f()`, why can an indirect virtual call `p->f()` inside a tight hot loop hurt CPU throughput significantly compared to a devirtualized direct call, even when the branch target predictor predicts the target 100% accurately?',
                'options' => [
                    ['id' => 'a', 'text' => 'Because virtual calls must acquire a global mutex on the vtable before jumping.'],
                    ['id' => 'b', 'text' => 'Because an opaque indirect call prevents the compiler from **inlining** `f()` across the call boundary, blocking constant propagation, loop-invariant code motion, dead-code elimination, and SIMD vectorization.'],
                    ['id' => 'c', 'text' => 'Because `vptr` lookups flush the L1 instruction cache on every iteration.'],
                    ['id' => 'd', 'text' => 'Because virtual functions cannot pass parameters in CPU registers.'],
                ],
                'correct' => ['b'],
                'explanation' => 'Modern CPUs have BTB/indirect branch predictors that handle predictable monomorphic virtual calls well; the main performance penalty of virtual dispatch is the **inlining barrier**—preventing the compiler from optimizing across the callee body.',
            ],
        ],
    ],
];
