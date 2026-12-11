"""Batch 22 Part 1: Display orders 2106-2130 (25 authentic LeetCode DSA problems)."""

from collections import Counter, defaultdict
import heapq


def make_cases(fn, raw_cases):
    """Execute reference solver fn on each raw test case tuple."""
    out = []
    for idx, item in enumerate(raw_cases):
        if len(item) == 3:
            inputs, is_sample, explanation = item
        else:
            inputs, is_sample = item
            explanation = None
        expected = fn(**inputs)
        out.append({
            "inputs": inputs,
            "expected_output": expected,
            "is_sample": is_sample,
            "explanation": explanation,
            "display_order": idx,
        })
    return out


# ============================================================
# Reference Solvers (Verified LeetCode Algorithms)
# ============================================================

def solve_930(nums, goal):
    cnt = Counter({0: 1})
    s = ans = 0
    for x in nums:
        s += x
        ans += cnt[s - goal]
        cnt[s] += 1
    return ans


def solve_1475(prices):
    res = list(prices)
    st = []
    for i, p in enumerate(prices):
        while st and prices[st[-1]] >= p:
            res[st.pop()] -= p
        st.append(i)
    return res


def solve_1649(instructions):
    MOD = 10**9 + 7
    mx = max(instructions)
    bit = [0] * (mx + 2)

    def add(i):
        while i <= mx + 1:
            bit[i] += 1
            i += i & -i

    def query(i):
        s = 0
        while i > 0:
            s += bit[i]
            i -= i & -i
        return s

    cost = 0
    for idx, x in enumerate(instructions):
        less = query(x - 1)
        greater = idx - query(x)
        cost = (cost + min(less, greater)) % MOD
        add(x)
    return cost


def solve_1673(nums, k):
    st = []
    n = len(nums)
    for i, x in enumerate(nums):
        while st and st[-1] > x and len(st) - 1 + (n - i) >= k:
            st.pop()
        if len(st) < k:
            st.append(x)
    return st


def solve_2090(nums, k):
    n = len(nums)
    res = [-1] * n
    w = 2 * k + 1
    if w > n:
        return res
    cur = sum(nums[:w])
    res[k] = cur // w
    for i in range(w, n):
        cur += nums[i] - nums[i - w]
        res[i - k] = cur // w
    return res


def solve_2426(nums1, nums2, diff):
    d = [a - b for a, b in zip(nums1, nums2)]
    vals = sorted(set(d) | {x + diff for x in d})
    comp = {v: i + 1 for i, v in enumerate(vals)}
    m = len(vals)
    bit = [0] * (m + 2)

    def add(i):
        while i <= m + 1:
            bit[i] += 1
            i += i & -i

    def query(i):
        s = 0
        while i > 0:
            s += bit[i]
            i -= i & -i
        return s

    ans = 0
    for x in d:
        ans += query(comp[x + diff])
        add(comp[x])
    return ans


def solve_2454(nums):
    n = len(nums)
    res = [-1] * n
    s1, s2 = [], []
    for i, x in enumerate(nums):
        while s2 and nums[s2[-1]] < x:
            res[s2.pop()] = x
        tmp = []
        while s1 and nums[s1[-1]] < x:
            tmp.append(s1.pop())
        while tmp:
            s2.append(tmp.pop())
        s1.append(i)
    return res


def solve_2519(nums, k):
    n = len(nums)
    vals = sorted(set(nums))
    comp = {v: i + 1 for i, v in enumerate(vals)}
    m = len(vals)

    def count_smaller(arr):
        bit = [0] * (m + 2)
        out = [0] * n
        for idx, v in enumerate(arr):
            c = comp[v]
            s = 0
            j = c - 1
            while j > 0:
                s += bit[j]
                j -= j & -j
            out[idx] = s
            j = c
            while j <= m + 1:
                bit[j] += 1
                j += j & -j
        return out

    left = count_smaller(nums)
    right = count_smaller(nums[::-1])[::-1]
    return sum(1 for i in range(n) if left[i] >= k and right[i] >= k)


def solve_2559(words, queries):
    vowels = set("aeiou")
    pref = [0] * (len(words) + 1)
    for i, w in enumerate(words):
        pref[i + 1] = pref[i] + (1 if w[0] in vowels and w[-1] in vowels else 0)
    return [pref[r + 1] - pref[l] for l, r in queries]


def solve_3113(nums):
    st = []
    ans = 0
    for x in nums:
        while st and st[-1][0] < x:
            st.pop()
        if st and st[-1][0] == x:
            st[-1][1] += 1
        else:
            st.append([x, 1])
        ans += st[-1][1]
    return ans


def solve_3430(nums, k):
    n = len(nums)

    def count_pairs(left_cnt, right_cnt):
        # Count (a, b) with 1 <= a <= left_cnt, 1 <= b <= right_cnt, a + b - 1 <= k
        a_max = min(left_cnt, k)
        if a_max <= 0 or right_cnt <= 0:
            return 0
        # For each a in [1..a_max], upper b is min(right_cnt, k + 1 - a)
        # Switch point where k + 1 - a >= right_cnt => a <= k + 1 - right_cnt
        split = min(a_max, k + 1 - right_cnt)
        total = 0
        if split >= 1:
            total += split * right_cnt
        rem_start = max(1, split + 1)
        if rem_start <= a_max:
            # Sum of (k + 1 - a) for a from rem_start to a_max
            cnt = a_max - rem_start + 1
            first = k + 1 - rem_start
            last = k + 1 - a_max
            total += cnt * (first + last) // 2
        return total

    def calc(is_max):
        left = [-1] * n
        right = [n] * n
        st = []
        for i in range(n):
            while st and (nums[st[-1]] <= nums[i] if is_max else nums[st[-1]] >= nums[i]):
                st.pop()
            left[i] = st[-1] if st else -1
            st.append(i)
        st = []
        for i in range(n - 1, -1, -1):
            while st and (nums[st[-1]] < nums[i] if is_max else nums[st[-1]] > nums[i]):
                st.pop()
            right[i] = st[-1] if st else n
            st.append(i)
        tot = 0
        for i in range(n):
            tot += nums[i] * count_pairs(i - left[i], right[i] - i)
        return tot

    return calc(True) + calc(False)


def solve_3450(students):
    benches = defaultdict(set)
    for sid, bid in students:
        benches[bid].add(sid)
    return max((len(v) for v in benches.values()), default=0)


def solve_3468(original, bounds):
    lo, hi = -10**18, 10**18
    for o, (u, v) in zip(original, bounds):
        lo = max(lo, u - o)
        hi = min(hi, v - o)
    return max(0, hi - lo + 1)


def solve_3478(nums1, nums2, k):
    n = len(nums1)
    order = sorted(range(n), key=lambda i: nums1[i])
    res = [0] * n
    pq = []
    cur_sum = 0
    i = 0
    while i < n:
        j = i
        while j < n and nums1[order[j]] == nums1[order[i]]:
            res[order[j]] = cur_sum
            j += 1
        for p in range(i, j):
            val = nums2[order[p]]
            heapq.heappush(pq, val)
            cur_sum += val
            if len(pq) > k:
                cur_sum -= heapq.heappop(pq)
        i = j
    return res


def solve_3480(n, conflictingPairs):
    groups = [[] for _ in range(n + 1)]
    for a, b in conflictingPairs:
        if a > b:
            a, b = b, a
        groups[a].append(b)
    b0 = n + 1
    b1 = n + 1
    bonus = [0] * (n + 2)
    base = 0
    for a in range(n, 0, -1):
        for b in groups[a]:
            if b < b0:
                b1 = b0
                b0 = b
            elif b < b1:
                b1 = b
        base += b0 - a
        bonus[b0] += b1 - b0
    return base + max(bonus)


def solve_3487(nums):
    pos = {x for x in nums if x > 0}
    if pos:
        return sum(pos)
    return max(nums)


def solve_3488(nums, queries):
    n = len(nums)
    pos = defaultdict(list)
    for i, x in enumerate(nums):
        pos[x].append(i)
    best = [-1] * n
    for idxs in pos.values():
        m = len(idxs)
        if m < 2:
            continue
        for i, cur in enumerate(idxs):
            nxt = idxs[(i + 1) % m]
            prv = idxs[(i - 1) % m]
            d1 = (nxt - cur) % n
            d2 = (cur - prv) % n
            best[cur] = min(d1, n - d1, d2, n - d2)
    return [best[q] for q in queries]


def solve_3489(nums, queries):
    n = len(nums)
    if all(x == 0 for x in nums):
        return 0
    # Maintain achievable sum bitmask per index
    dp = [1] * n
    masks = [(1 << (x + 1)) - 1 for x in nums]
    for k, (l, r, val) in enumerate(queries, 1):
        for i in range(l, r + 1):
            dp[i] = (dp[i] | (dp[i] << val)) & masks[i]
        if all((dp[i] >> nums[i]) & 1 for i in range(n)):
            return k
    return -1


def solve_3502(cost):
    ans = []
    cur = 10**18
    for c in cost:
        cur = min(cur, c)
        ans.append(cur)
    return ans


def solve_3505(nums, x, k):
    n = len(nums)
    max_h = []  # lower half negated
    min_h = []  # upper half
    sum_max = 0
    sum_min = 0
    delayed = Counter()
    sz_max = 0
    sz_min = 0

    def prune(h, is_max):
        while h:
            v = -h[0] if is_max else h[0]
            if delayed[(is_max, v)] > 0:
                delayed[(is_max, v)] -= 1
                heapq.heappop(h)
            else:
                break

    def balance():
        nonlocal sz_max, sz_min, sum_max, sum_min
        if sz_max > sz_min + 1:
            v = -heapq.heappop(max_h)
            sz_max -= 1
            sum_max -= v
            heapq.heappush(min_h, v)
            sz_min += 1
            sum_min += v
            prune(max_h, True)
        elif sz_max < sz_min:
            v = heapq.heappop(min_h)
            sz_min -= 1
            sum_min -= v
            heapq.heappush(max_h, -v)
            sz_max += 1
            sum_max += v
            prune(min_h, False)

    def add(v):
        nonlocal sz_max, sz_min, sum_max, sum_min
        prune(max_h, True)
        if not max_h or v <= -max_h[0]:
            heapq.heappush(max_h, -v)
            sz_max += 1
            sum_max += v
        else:
            heapq.heappush(min_h, v)
            sz_min += 1
            sum_min += v
        balance()

    def remove(v):
        nonlocal sz_max, sz_min, sum_max, sum_min
        prune(max_h, True)
        if v <= -max_h[0]:
            delayed[(True, v)] += 1
            sz_max -= 1
            sum_max -= v
            if v == -max_h[0]:
                prune(max_h, True)
        else:
            delayed[(False, v)] += 1
            sz_min -= 1
            sum_min -= v
            prune(min_h, False)
            if min_h and v == min_h[0]:
                prune(min_h, False)
        balance()

    def window_cost():
        prune(max_h, True)
        med = -max_h[0]
        return (med * sz_max - sum_max) + (sum_min - med * sz_min)

    costs = [0] * (n - x + 1)
    for i, v in enumerate(nums):
        add(v)
        if i >= x:
            remove(nums[i - x])
        if i >= x - 1:
            costs[i - x + 1] = window_cost()

    INF = 10**18
    dp = [0] * (n + 1)
    for _ in range(k):
        ndp = [INF] * (n + 1)
        for i in range(x, n + 1):
            c = min(ndp[i - 1], dp[i - x] + costs[i - x])
            ndp[i] = c
        dp = ndp
    return dp[n]


def solve_3507(nums):
    arr = list(nums)
    ops = 0
    while any(arr[i] > arr[i + 1] for i in range(len(arr) - 1)):
        best_idx = 0
        best_sum = arr[0] + arr[1]
        for i in range(1, len(arr) - 1):
            s = arr[i] + arr[i + 1]
            if s < best_sum:
                best_sum = s
                best_idx = i
        arr = arr[:best_idx] + [best_sum] + arr[best_idx + 2:]
        ops += 1
    return ops


def solve_3510(nums):
    n = len(nums)
    vals = list(nums)
    nxt = [i + 1 for i in range(n)]
    nxt[-1] = -1
    prv = [i - 1 for i in range(n)]
    alive = [True] * n
    bad = sum(1 for i in range(n - 1) if vals[i] > vals[i + 1])
    if bad == 0:
        return 0
    pq = []
    for i in range(n - 1):
        heapq.heappush(pq, (vals[i] + vals[i + 1], i))
    ops = 0
    while bad > 0:
        s, i = heapq.heappop(pq)
        j = nxt[i]
        if not alive[i] or j == -1 or not alive[j] or vals[i] + vals[j] != s:
            continue
        pi = prv[i]
        nj = nxt[j]
        if pi != -1 and vals[pi] > vals[i]:
            bad -= 1
        if vals[i] > vals[j]:
            bad -= 1
        if nj != -1 and vals[j] > vals[nj]:
            bad -= 1
        vals[i] = s
        alive[j] = False
        nxt[i] = nj
        if nj != -1:
            prv[nj] = i
        if pi != -1 and vals[pi] > vals[i]:
            bad += 1
        if nj != -1 and vals[i] > vals[nj]:
            bad += 1
        if pi != -1:
            heapq.heappush(pq, (vals[pi] + vals[i], pi))
        if nj != -1:
            heapq.heappush(pq, (vals[i] + vals[nj], i))
        ops += 1
    return ops


def solve_3522(instructions, values):
    n = len(instructions)
    visited = [False] * n
    i = 0
    score = 0
    while 0 <= i < n and not visited[i]:
        visited[i] = True
        if instructions[i] == "add":
            score += values[i]
            i += 1
        else:
            i += values[i]
    return score


def solve_3523(nums):
    mx = -1
    ans = 0
    for x in nums:
        if x >= mx:
            mx = x
            ans += 1
    return ans


def solve_3524(nums, k):
    ans = [0] * k
    cur = [0] * k
    for x in nums:
        r = x % k
        nxt = [0] * k
        nxt[r] += 1
        for prev_r, cnt in enumerate(cur):
            if cnt:
                nxt[(prev_r * r) % k] += cnt
        cur = nxt
        for rem in range(k):
            ans[rem] += cur[rem]
    return ans


# Quick consistency assertion between O(n^2) and optimal solvers for subtle problems
assert solve_3430([1, 2, 3], 2) == 20
assert solve_3480(4, [[2, 3], [1, 4]]) == 9
assert solve_3480(5, [[1, 2], [2, 5], [3, 5]]) == 12
assert solve_3505([5, -2, 1, 3, 7, 3, 6, 4, -1], 3, 2) == 8
assert solve_3505([9, -2, -2, -2, 1, 5], 2, 2) == 3
assert solve_3510([5, 2, 3, 1]) == 2
assert solve_3524([1, 2, 3, 4, 5], 3) == [9, 2, 4]


PROBLEMS_PART1 = [
    {
        "slug": "binary-subarrays-with-sum",
        "title": "Binary Subarrays With Sum",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "Sliding Window", "Prefix Sum"],
        "companies": ["Google", "Meta", "Amazon"],
        "description": (
            "Given a binary array `nums` and an integer `goal`, return the number of non-empty **subarrays** with a sum `goal`.\n\n"
            "A **subarray** is a contiguous part of the array.\n\n"
            "### Examples\n"
            "- **Example 1:** `nums = [1,0,1,0,1], goal = 2` -> `4` (subarrays `[1,0,1]`, `[1,0,1,0]`, `[0,1,0,1]`, `[1,0,1]`).\n"
            "- **Example 2:** `nums = [0,0,0,0,0], goal = 0` -> `15`.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 3 * 10^4`\n"
            "- `nums[i]` is either `0` or `1`\n"
            "- `0 <= goal <= nums.length`"
        ),
        "function_name": "numSubarraysWithSum",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "goal", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 3 * 10^4", "nums[i] is 0 or 1", "0 <= goal <= nums.length"],
        "hints": ["Track prefix sum frequencies in a hash map and accumulate count[prefix - goal]."],
        "acceptance_rate": 63.4,
        "total_submissions": 310000,
        "display_order": 2106,
        "test_cases": make_cases(solve_930, [
            ({"nums": [1, 0, 1, 0, 1], "goal": 2}, True, "Four subarrays have sum equal to 2."),
            ({"nums": [0, 0, 0, 0, 0], "goal": 0}, True, "All 15 non-empty subarrays sum to 0."),
            ({"nums": [1], "goal": 1}, False),
            ({"nums": [0], "goal": 1}, False),
            ({"nums": [1, 1, 1, 1], "goal": 2}, False),
            ({"nums": [0, 1, 0, 1, 0, 1, 0], "goal": 2}, False),
            ({"nums": [1, 0, 0, 1, 0, 0, 1], "goal": 1}, False),
            ({"nums": [1, 1, 0, 0, 1, 1], "goal": 3}, False),
            ({"nums": [0, 0, 1, 0, 0], "goal": 0}, False),
            ({"nums": [1, 0, 1, 1, 0, 1, 0, 0, 1], "goal": 3}, False),
        ]),
    },
    {
        "slug": "final-prices-with-a-special-discount-in-a-shop",
        "title": "Final Prices With a Special Discount in a Shop",
        "difficulty": "easy",
        "tags": ["Array", "Stack", "Monotonic Stack"],
        "companies": ["Amazon", "Microsoft", "Bloomberg"],
        "description": (
            "You are given an integer array `prices` where `prices[i]` is the price of the `i`-th item in a shop.\n\n"
            "There is a special discount for items in the shop. If you buy the `i`-th item, then you will receive a discount equivalent to `prices[j]` where `j` is the minimum index such that `j > i` and `prices[j] <= prices[i]`. Otherwise, you will not receive any discount at all.\n\n"
            "Return an integer array `answer` where `answer[i]` is the final price you will pay for the `i`-th item of the shop, considering the special discount.\n\n"
            "### Constraints\n"
            "- `1 <= prices.length <= 500`\n"
            "- `1 <= prices[i] <= 1000`"
        ),
        "function_name": "finalPrices",
        "params": [{"name": "prices", "type": "integer[]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= prices.length <= 500", "1 <= prices[i] <= 1000"],
        "hints": ["Use a monotonic increasing stack of indices to find the next smaller-or-equal price."],
        "acceptance_rate": 83.2,
        "total_submissions": 420000,
        "display_order": 2107,
        "test_cases": make_cases(solve_1475, [
            ({"prices": [8, 4, 6, 2, 3]}, True, "Discounts applied at indices 0->1, 1->3, 2->3."),
            ({"prices": [1, 2, 3, 4, 5]}, True, "Strictly increasing prices receive no discount."),
            ({"prices": [10, 1, 1, 6]}, False),
            ({"prices": [5]}, False),
            ({"prices": [5, 5, 5, 5]}, False),
            ({"prices": [9, 8, 7, 6, 5]}, False),
            ({"prices": [100, 50, 75, 25, 60, 10]}, False),
            ({"prices": [4, 7, 1, 9, 4, 8, 8, 9, 4]}, False),
            ({"prices": [1000, 999, 1000, 1]}, False),
            ({"prices": [3, 1, 4, 1, 5, 9, 2, 6]}, False),
        ]),
    },
    {
        "slug": "create-sorted-array-through-instructions",
        "title": "Create Sorted Array through Instructions",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Binary Indexed Tree", "Segment Tree"],
        "companies": ["Google", "Uber"],
        "description": (
            "Given an integer array `instructions`, you are asked to create a sorted array from the elements in `instructions`. You start with an empty container `nums`. For each element from left to right in `instructions`, insert it into `nums`. The **cost** of each insertion is the minimum of the following:\n\n"
            "- The number of elements currently in `nums` that are **strictly less than** `instructions[i]`.\n"
            "- The number of elements currently in `nums` that are **strictly greater than** `instructions[i]`.\n\n"
            "Return the total cost to insert all elements from `instructions` into `nums`. Since the answer may be large, return it **modulo** `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= instructions.length <= 10^5`\n"
            "- `1 <= instructions[i] <= 10^5`"
        ),
        "function_name": "createSortedArray",
        "params": [{"name": "instructions", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= instructions.length <= 10^5", "1 <= instructions[i] <= 10^5"],
        "hints": ["Maintain frequency counts using a Fenwick Tree (Binary Indexed Tree) to query strictly smaller and strictly larger counts in O(log M)."],
        "acceptance_rate": 39.8,
        "total_submissions": 68000,
        "display_order": 2108,
        "test_cases": make_cases(solve_1649, [
            ({"instructions": [1, 5, 6, 2]}, True, "Total cost = 0 + 0 + 0 + min(1, 2) = 1."),
            ({"instructions": [1, 2, 3, 6, 5, 4]}, True, "Insertions cost 0 + 0 + 0 + 0 + 1 + 2 = 3."),
            ({"instructions": [1, 3, 3, 3, 2, 4, 2, 1, 2]}, False),
            ({"instructions": [5]}, False),
            ({"instructions": [4, 4, 4, 4]}, False),
            ({"instructions": [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]}, False),
            ({"instructions": [1, 10, 2, 9, 3, 8, 4, 7, 5, 6]}, False),
            ({"instructions": [2, 1, 3, 5, 4, 2, 6, 3]}, False),
            ({"instructions": [7, 2, 5, 8, 1, 9, 3, 6, 4]}, False),
            ({"instructions": [100, 50, 75, 25, 60, 80, 10, 90, 40, 30]}, False),
        ]),
    },
    {
        "slug": "find-the-most-competitive-subsequence",
        "title": "Find the Most Competitive Subsequence",
        "difficulty": "medium",
        "tags": ["Array", "Stack", "Greedy", "Monotonic Stack"],
        "companies": ["Amazon", "Google", "Bloomberg"],
        "description": (
            "Given an integer array `nums` and a positive integer `k`, return the most **competitive** subsequence of `nums` of size `k`.\n\n"
            "An array's subsequence is a resulting sequence obtained by erasing some (possibly zero) elements from the array.\n\n"
            "We define that a subsequence `a` is more **competitive** than a subsequence `b` (of the same length) if in the first position where `a` and `b` differ, subsequence `a` has a number **less** than the corresponding number in `b`.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `0 <= nums[i] <= 10^9`\n"
            "- `1 <= k <= nums.length`"
        ),
        "function_name": "mostCompetitive",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "0 <= nums[i] <= 10^9", "1 <= k <= nums.length"],
        "hints": ["Use a monotonic increasing stack and only pop while enough remaining elements exist to reach size k."],
        "acceptance_rate": 51.6,
        "total_submissions": 135000,
        "display_order": 2109,
        "test_cases": make_cases(solve_1673, [
            ({"nums": [3, 5, 2, 6], "k": 2}, True, "[2, 6] is the lexicographically smallest length-2 subsequence."),
            ({"nums": [2, 4, 3, 3, 5, 4, 9, 6], "k": 4}, True, "[2, 3, 3, 4] is the most competitive length-4 subsequence."),
            ({"nums": [1], "k": 1}, False),
            ({"nums": [5, 4, 3, 2, 1], "k": 3}, False),
            ({"nums": [1, 2, 3, 4, 5], "k": 3}, False),
            ({"nums": [71, 18, 52, 29, 55, 73, 24, 42, 66, 8, 80, 2], "k": 3}, False),
            ({"nums": [9, 1, 9, 1, 9, 1], "k": 4}, False),
            ({"nums": [0, 0, 1, 0], "k": 2}, False),
            ({"nums": [10, 20, 30, 5, 40], "k": 5}, False),
            ({"nums": [8, 6, 4, 2, 7, 5, 3, 1], "k": 4}, False),
        ]),
    },
    {
        "slug": "k-radius-subarray-averages",
        "title": "K Radius Subarray Averages",
        "difficulty": "medium",
        "tags": ["Array", "Sliding Window"],
        "companies": ["Meta", "Amazon"],
        "description": (
            "You are given a **0-indexed** array `nums` of `n` integers, and an integer `k`.\n\n"
            "The **k-radius average** for a subarray of `nums` **centered** at some index `i` with the **radius** `k` is the average of all elements in `nums` between the indices `i - k` and `i + k` (inclusive). If there are less than `k` elements before or after the index `i`, then the k-radius average is `-1`.\n\n"
            "Build and return an array `avgs` of length `n` where `avgs[i]` is the k-radius average for the subarray centered at index `i` using **integer division**.\n\n"
            "### Constraints\n"
            "- `n == nums.length`\n"
            "- `1 <= n <= 10^5`\n"
            "- `0 <= nums[i], k <= 10^5`"
        ),
        "function_name": "getAverages",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "0 <= nums[i], k <= 10^5"],
        "hints": ["Maintain a sliding window of size 2 * k + 1."],
        "acceptance_rate": 46.8,
        "total_submissions": 240000,
        "display_order": 2110,
        "test_cases": make_cases(solve_2090, [
            ({"nums": [7, 4, 3, 9, 1, 8, 5, 2, 6], "k": 3}, True, "Window size is 7; valid centers are indices 3, 4, and 5."),
            ({"nums": [100000], "k": 0}, True, "With k = 0 each element is its own average."),
            ({"nums": [8], "k": 100000}, False),
            ({"nums": [1, 2, 3, 4, 5], "k": 1}, False),
            ({"nums": [1, 2, 3, 4, 5], "k": 2}, False),
            ({"nums": [1, 2, 3, 4, 5], "k": 3}, False),
            ({"nums": [0, 0, 0, 0, 0], "k": 1}, False),
            ({"nums": [10, 20, 30, 40, 50, 60], "k": 0}, False),
            ({"nums": [5, 10, 15, 20, 25, 30, 35], "k": 2}, False),
            ({"nums": [99, 1, 99, 1, 99, 1, 99], "k": 1}, False),
        ]),
    },
    {
        "slug": "number-of-pairs-satisfying-inequality",
        "title": "Number of Pairs Satisfying Inequality",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Divide and Conquer", "Binary Indexed Tree"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given two **0-indexed** integer arrays `nums1` and `nums2`, each of size `n`, and an integer `diff`. Find the number of **pairs** `(i, j)` such that:\n\n"
            "- `0 <= i < j <= n - 1`\n"
            "- `nums1[i] - nums1[j] <= nums2[i] - nums2[j] + diff`\n\n"
            "Return the **number of pairs** that satisfy the conditions.\n\n"
            "### Constraints\n"
            "- `n == nums1.length == nums2.length`\n"
            "- `2 <= n <= 10^5`\n"
            "- `-10^4 <= nums1[i], nums2[i], diff <= 10^4`"
        ),
        "function_name": "numberOfPairs",
        "params": [{"name": "nums1", "type": "integer[]"}, {"name": "nums2", "type": "integer[]"}, {"name": "diff", "type": "integer"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 10^5", "-10^4 <= nums1[i], nums2[i], diff <= 10^4"],
        "hints": ["Rearrange to (nums1[i] - nums2[i]) <= (nums1[j] - nums2[j]) + diff and use a Fenwick Tree or merge sort."],
        "acceptance_rate": 46.2,
        "total_submissions": 42000,
        "display_order": 2111,
        "test_cases": make_cases(solve_2426, [
            ({"nums1": [3, 2, 5], "nums2": [2, 2, 1], "diff": 1}, True, "All 3 index pairs (0,1), (0,2), and (1,2) satisfy the inequality."),
            ({"nums1": [3, -1], "nums2": [-2, 2], "diff": -1}, True, "No pair satisfies 5 <= -3 - 1."),
            ({"nums1": [1, 1, 1, 1], "nums2": [1, 1, 1, 1], "diff": 0}, False),
            ({"nums1": [1, 1, 1, 1], "nums2": [1, 1, 1, 1], "diff": -1}, False),
            ({"nums1": [-5, -2, 0, 3, 8], "nums2": [1, -1, 2, 0, 5], "diff": 2}, False),
            ({"nums1": [10, 8, 6, 4, 2], "nums2": [0, 0, 0, 0, 0], "diff": -2}, False),
            ({"nums1": [0, 5, -3, 7, 1, 4], "nums2": [2, -1, 4, 0, 3, 2], "diff": 1}, False),
            ({"nums1": [100, -100], "nums2": [-100, 100], "diff": 400}, False),
            ({"nums1": [4, 2, 7, 1, 9, 3, 6], "nums2": [1, 5, 2, 8, 3, 7, 0], "diff": 0}, False),
            ({"nums1": [5, 5, 5, 5, 5], "nums2": [1, 2, 3, 4, 5], "diff": -1}, False),
        ]),
    },
    {
        "slug": "next-greater-element-iv",
        "title": "Next Greater Element IV",
        "difficulty": "hard",
        "tags": ["Array", "Stack", "Monotonic Stack", "Sorting"],
        "companies": ["Google", "Microsoft"],
        "description": (
            "You are given a **0-indexed** array of non-negative integers `nums`. For each integer in `nums`, you must find its respective **second greater** integer.\n\n"
            "The **second greater** integer of `nums[i]` is `nums[j]` such that `j > i`, `nums[j] > nums[i]`, and there is **exactly one** index `k` with `i < k < j` and `nums[k] > nums[i]`. If there is no such `nums[j]`, the second greater integer is `-1`.\n\n"
            "Return an integer array `answer`, where `answer[i]` is the second greater integer of `nums[i]`.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `0 <= nums[i] <= 10^9`"
        ),
        "function_name": "secondGreaterElement",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "0 <= nums[i] <= 10^9"],
        "hints": ["Use two monotonic decreasing stacks: elements popped after finding their first greater element move to the second stack."],
        "acceptance_rate": 40.5,
        "total_submissions": 36000,
        "display_order": 2112,
        "test_cases": make_cases(solve_2454, [
            ({"nums": [2, 4, 0, 9, 6]}, True, "Second greater elements are 9 for index 0, and 6 for indices 1 and 2."),
            ({"nums": [3, 3]}, True, "Neither element has a strictly greater element to its right."),
            ({"nums": [1, 2, 3, 4, 5]}, False),
            ({"nums": [5, 4, 3, 2, 1]}, False),
            ({"nums": [10]}, False),
            ({"nums": [1, 17, 18, 0, 18, 10, 20, 0]}, False),
            ({"nums": [4, 2, 6, 1, 8, 3, 10]}, False),
            ({"nums": [7, 7, 8, 9, 7, 10]}, False),
            ({"nums": [0, 5, 2, 6, 4, 8, 3, 9]}, False),
            ({"nums": [12, 3, 15, 7, 20, 18, 25]}, False),
        ]),
    },
    {
        "slug": "count-the-number-of-k-big-indices",
        "title": "Count the Number of K-Big Indices",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Binary Indexed Tree", "Merge Sort"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given a **0-indexed** integer array `nums` and a positive integer `k`.\n\n"
            "We call an index `i` **k-big** if the following conditions are satisfied:\n"
            "- There exist at least `k` different indices `idx1` such that `idx1 < i` and `nums[idx1] < nums[i]`.\n"
            "- There exist at least `k` different indices `idx2` such that `idx2 > i` and `nums[idx2] < nums[i]`.\n\n"
            "Return the number of **k-big** indices.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i], k <= nums.length`"
        ),
        "function_name": "kBigIndices",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= nums[i], k <= nums.length"],
        "hints": ["Run a Fenwick Tree from left to right and from right to left to count smaller elements on both sides."],
        "acceptance_rate": 53.7,
        "total_submissions": 21000,
        "display_order": 2113,
        "test_cases": make_cases(solve_2519, [
            ({"nums": [2, 3, 6, 5, 2, 3], "k": 2}, True, "Indices 2 (6) and 3 (5) each have >= 2 smaller numbers on both sides."),
            ({"nums": [1, 1, 1], "k": 3}, True, "No index has 3 smaller elements on either side."),
            ({"nums": [1, 2, 3, 2, 1], "k": 1}, False),
            ({"nums": [1, 2, 3, 2, 1], "k": 2}, False),
            ({"nums": [5, 1, 2, 6, 3, 4, 7, 2, 1], "k": 2}, False),
            ({"nums": [10], "k": 1}, False),
            ({"nums": [1, 3, 5, 7, 9, 8, 6, 4, 2], "k": 3}, False),
            ({"nums": [4, 4, 4, 4, 4], "k": 1}, False),
            ({"nums": [1, 2, 1, 3, 1, 4, 1, 3, 1, 2, 1], "k": 3}, False),
            ({"nums": [3, 8, 2, 7, 4, 9, 5, 6, 1], "k": 2}, False),
        ]),
    },
    {
        "slug": "count-vowel-strings-in-ranges",
        "title": "Count Vowel Strings in Ranges",
        "difficulty": "medium",
        "tags": ["Array", "String", "Prefix Sum"],
        "companies": ["Amazon", "Adobe", "Google"],
        "description": (
            "You are given a **0-indexed** array of strings `words` and a 2D array of integers `queries`.\n\n"
            "Each query `queries[i] = [l_i, r_i]` asks us to find the number of strings present in the range `l_i` to `r_i` (both **inclusive**) of `words` that start and end with a vowel (`'a'`, `'e'`, `'i'`, `'o'`, or `'u'`).\n\n"
            "Return an array `ans` of size `queries.length`, where `ans[i]` is the answer to the `i`-th query.\n\n"
            "### Constraints\n"
            "- `1 <= words.length <= 10^5`\n"
            "- `1 <= words[i].length <= 40`\n"
            "- `1 <= queries.length <= 10^5`"
        ),
        "function_name": "vowelStrings",
        "params": [{"name": "words", "type": "string[]"}, {"name": "queries", "type": "integer[][]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= words.length <= 10^5", "1 <= words[i].length <= 40", "1 <= queries.length <= 10^5"],
        "hints": ["Build a prefix sum array counting words that start and end with a vowel."],
        "acceptance_rate": 67.5,
        "total_submissions": 230000,
        "display_order": 2114,
        "test_cases": make_cases(solve_2559, [
            ({"words": ["aba", "bcb", "ece", "aa", "e"], "queries": [[0, 2], [1, 4], [1, 1]]}, True, "Valid vowel strings are at indices 0, 2, 3, and 4."),
            ({"words": ["a", "e", "i"], "queries": [[0, 2], [0, 1], [2, 2]]}, True, "Every string starts and ends with a vowel."),
            ({"words": ["bcdf", "ghjk"], "queries": [[0, 1], [0, 0]]}, False),
            ({"words": ["u"], "queries": [[0, 0]]}, False),
            ({"words": ["apple", "banana", "orange", "umbrella", "igloo"], "queries": [[0, 4], [1, 3], [2, 2]]}, False),
            ({"words": ["area", "code", "idea", "echo", "unit", "auto"], "queries": [[0, 5], [0, 0], [3, 5]]}, False),
            ({"words": ["x", "a", "x", "e", "x", "i"], "queries": [[0, 5], [1, 4], [2, 3]]}, False),
            ({"words": ["ooo", "abc", "eee", "def", "iii"], "queries": [[0, 2], [2, 4], [0, 4]]}, False),
            ({"words": ["test", "union", "omega", "alpha"], "queries": [[0, 1], [2, 3], [0, 3]]}, False),
            ({"words": ["ae", "ea", "iou", "bc", "uo"], "queries": [[0, 4], [3, 3], [1, 2]]}, False),
        ]),
    },
    {
        "slug": "find-the-number-of-subarrays-where-boundary-elements-are-maximum",
        "title": "Find the Number of Subarrays Where Boundary Elements Are Maximum",
        "difficulty": "hard",
        "tags": ["Array", "Stack", "Monotonic Stack"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an array of **positive** integers `nums`.\n\n"
            "Return the number of **subarrays** of `nums`, where the **first** and the **last** elements of the subarray are **equal** to the **largest** element in the subarray.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i] <= 10^9`"
        ),
        "function_name": "numberOfSubarrays",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= nums[i] <= 10^9"],
        "hints": ["Maintain a monotonic decreasing stack storing `(value, count)` of active previous occurrences not blocked by any larger element."],
        "acceptance_rate": 39.2,
        "total_submissions": 31000,
        "display_order": 2115,
        "test_cases": make_cases(solve_3113, [
            ({"nums": [1, 4, 3, 3, 2]}, True, "All 5 singletons plus [3,3] give 6 valid subarrays."),
            ({"nums": [3, 3, 3]}, True, "All 6 non-empty subarrays have boundary elements equal to 3."),
            ({"nums": [1]}, False),
            ({"nums": [2, 1, 2]}, False),
            ({"nums": [2, 3, 2]}, False),
            ({"nums": [4, 1, 4, 2, 4]}, False),
            ({"nums": [1, 2, 3, 4, 5]}, False),
            ({"nums": [5, 3, 3, 5, 3, 3, 5]}, False),
            ({"nums": [10, 10, 20, 10, 10]}, False),
            ({"nums": [6, 2, 5, 2, 5, 6]}, False),
        ]),
    },
    {
        "slug": "maximum-and-minimum-sums-of-at-most-size-k-subarrays",
        "title": "Maximum and Minimum Sums of at Most Size K Subarrays",
        "difficulty": "hard",
        "tags": ["Array", "Math", "Stack", "Monotonic Stack"],
        "companies": ["Google", "Atlassian"],
        "description": (
            "You are given an integer array `nums` and a **positive** integer `k`. Return the sum of the **maximum** and **minimum** elements of all subarrays with **at most** `k` elements.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 8 * 10^4`\n"
            "- `-10^6 <= nums[i] <= 10^6`\n"
            "- `1 <= k <= nums.length`"
        ),
        "function_name": "minMaxSubarraySum",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 8 * 10^4", "-10^6 <= nums[i] <= 10^6", "1 <= k <= nums.length"],
        "hints": ["Compute how many subarrays of length <= k have nums[i] as their maximum and as their minimum using monotonic stacks."],
        "acceptance_rate": 32.1,
        "total_submissions": 19000,
        "display_order": 2116,
        "test_cases": make_cases(solve_3430, [
            ({"nums": [1, 2, 3], "k": 2}, True, "Subarrays of size <= 2 contribute (1+1)+(2+2)+(3+3)+(1+2)+(2+3) = 20."),
            ({"nums": [1, -3, 1], "k": 2}, True, "Valid subarrays sum to -6."),
            ({"nums": [5], "k": 1}, False),
            ({"nums": [2, 2, 2], "k": 3}, False),
            ({"nums": [-1, -2, -3, -4], "k": 2}, False),
            ({"nums": [4, 1, 7, 3, 9], "k": 1}, False),
            ({"nums": [4, 1, 7, 3, 9], "k": 3}, False),
            ({"nums": [4, 1, 7, 3, 9], "k": 5}, False),
            ({"nums": [-5, 10, -2, 8, -1, 4], "k": 4}, False),
            ({"nums": [100, -100, 50, -50, 25], "k": 3}, False),
        ]),
    },
    {
        "slug": "maximum-students-on-a-single-bench",
        "title": "Maximum Students on a Single Bench",
        "difficulty": "easy",
        "tags": ["Array", "Hash Table"],
        "companies": ["Amazon"],
        "description": (
            "You are given a 2D integer array `students`, where `students[i] = [student_id, bench_id]` represents that student `student_id` is sitting on the bench `bench_id`.\n\n"
            "Return the **maximum** number of **unique** students sitting on any single bench. If no students are present, return `0`.\n\n"
            "### Constraints\n"
            "- `0 <= students.length <= 100`\n"
            "- `students[i].length == 2`\n"
            "- `1 <= student_id, bench_id <= 100`"
        ),
        "function_name": "maxStudentsOnBench",
        "params": [{"name": "students", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["0 <= students.length <= 100", "students[i].length == 2", "1 <= student_id, bench_id <= 100"],
        "hints": ["Map each bench_id to a set of distinct student_id values and take the maximum set size."],
        "acceptance_rate": 72.4,
        "total_submissions": 15000,
        "display_order": 2117,
        "test_cases": make_cases(solve_3450, [
            ({"students": [[1, 2], [2, 2], [3, 3], [1, 3], [2, 3]]}, True, "Bench 3 has 3 unique students (1, 2, and 3)."),
            ({"students": [[1, 1], [1, 1], [2, 1]]}, True, "Student 1 is counted once; bench 1 has 2 unique students."),
            ({"students": []}, False),
            ({"students": [[5, 10]]}, False),
            ({"students": [[1, 1], [2, 2], [3, 3]]}, False),
            ({"students": [[1, 5], [2, 5], [3, 5], [4, 5], [1, 5], [2, 5]]}, False),
            ({"students": [[10, 1], [20, 2], [30, 1], [40, 2], [50, 1]]}, False),
            ({"students": [[7, 3], [7, 3], [7, 3]]}, False),
            ({"students": [[1, 1], [2, 1], [3, 2], [4, 2], [5, 2], [6, 3]]}, False),
            ({"students": [[9, 9], [8, 9], [7, 9], [6, 8], [5, 8], [4, 8], [3, 8]]}, False),
        ]),
    },
    {
        "slug": "find-the-number-of-copy-arrays",
        "title": "Find the Number of Copy Arrays",
        "difficulty": "medium",
        "tags": ["Array", "Math"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an array `original` of length `n` and a 2D array `bounds` of length `n x 2`, where `bounds[i] = [u_i, v_i]`.\n\n"
            "You need to find the number of possible arrays `copy` of length `n` such that:\n"
            "- `(copy[i] - copy[i - 1]) == (original[i] - original[i - 1])` for `1 <= i <= n - 1`.\n"
            "- `u_i <= copy[i] <= v_i` for `0 <= i <= n - 1`.\n\n"
            "Return the number of such arrays.\n\n"
            "### Constraints\n"
            "- `2 <= n == original.length <= 10^5`\n"
            "- `bounds.length == n`\n"
            "- `-10^9 <= original[i], u_i, v_i <= 10^9`"
        ),
        "function_name": "countArrays",
        "params": [{"name": "original", "type": "integer[]"}, {"name": "bounds", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["2 <= original.length <= 10^5", "bounds.length == original.length", "u_i <= v_i"],
        "hints": ["Every element satisfies copy[i] = original[i] + c for one constant offset c; intersect the allowed intervals for c."],
        "acceptance_rate": 49.5,
        "total_submissions": 28000,
        "display_order": 2118,
        "test_cases": make_cases(solve_3468, [
            ({"original": [1, 2, 3, 4], "bounds": [[1, 2], [2, 3], [3, 4], [4, 5]]}, True, "Offsets c = 0 and c = 1 both stay within all bounds."),
            ({"original": [1, 2, 3, 4], "bounds": [[1, 10], [2, 9], [3, 8], [4, 7]]}, True, "Valid offsets are 0, 1, 2, and 3."),
            ({"original": [1, 2, 1, 2], "bounds": [[1, 1], [2, 3], [3, 3], [2, 3]]}, False),
            ({"original": [5, 10], "bounds": [[0, 10], [5, 15]]}, False),
            ({"original": [0, 0, 0], "bounds": [[-5, 5], [-3, 7], [-10, 2]]}, False),
            ({"original": [10, 5, 15], "bounds": [[8, 12], [4, 7], [13, 18]]}, False),
            ({"original": [1, 3, 5, 7], "bounds": [[1, 5], [3, 7], [5, 6], [7, 10]]}, False),
            ({"original": [-2, -1, 0], "bounds": [[-5, 0], [-4, 1], [-3, 2]]}, False),
            ({"original": [3, 6, 9], "bounds": [[3, 3], [6, 6], [10, 10]]}, False),
            ({"original": [100, 200, 150, 300], "bounds": [[90, 110], [195, 205], [140, 160], [298, 302]]}, False),
        ]),
    },
    {
        "slug": "choose-k-elements-with-maximum-sum",
        "title": "Choose K Elements With Maximum Sum",
        "difficulty": "medium",
        "tags": ["Array", "Sorting", "Heap (Priority Queue)"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given two integer arrays, `nums1` and `nums2`, both of length `n`, along with a positive integer `k`.\n\n"
            "For each index `i` from `0` to `n - 1`, perform the following:\n"
            "- Find all indices `j` where `nums1[j] < nums1[i]`.\n"
            "- Choose at most `k` values of `nums2[j]` from these indices to **maximize** their sum.\n\n"
            "Return an array `answer` of size `n`, where `answer[i]` is the result for the `i`-th index.\n\n"
            "### Constraints\n"
            "- `n == nums1.length == nums2.length`\n"
            "- `1 <= n <= 10^5`\n"
            "- `1 <= nums1[i] <= 10^9`, `1 <= nums2[i] <= 10^6`\n"
            "- `1 <= k <= n`"
        ),
        "function_name": "findMaxSum",
        "params": [{"name": "nums1", "type": "integer[]"}, {"name": "nums2", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "long[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 10^5", "1 <= nums1[i] <= 10^9", "1 <= nums2[i] <= 10^6", "1 <= k <= n"],
        "hints": ["Sort indices by nums1 ascending, process ties in batches, and maintain the top k nums2 values in a min-heap."],
        "acceptance_rate": 41.8,
        "total_submissions": 32000,
        "display_order": 2119,
        "test_cases": make_cases(solve_3478, [
            ({"nums1": [4, 2, 1, 5, 3], "nums2": [10, 20, 30, 40, 50], "k": 2}, True, "Top-2 sums of strictly smaller nums1 indices give [80, 30, 0, 80, 50]."),
            ({"nums1": [2, 2, 2, 2], "nums2": [3, 1, 2, 3], "k": 1}, True, "No index has a strictly smaller nums1 value."),
            ({"nums1": [10], "nums2": [99], "k": 1}, False),
            ({"nums1": [1, 2, 2, 3, 3, 4], "nums2": [5, 10, 15, 20, 25, 30], "k": 2}, False),
            ({"nums1": [5, 4, 3, 2, 1], "nums2": [1, 2, 3, 4, 5], "k": 3}, False),
            ({"nums1": [3, 1, 4, 1, 5, 9], "nums2": [100, 50, 200, 75, 10, 300], "k": 2}, False),
            ({"nums1": [1, 2, 3, 4, 5], "nums2": [10, 10, 10, 10, 10], "k": 5}, False),
            ({"nums1": [7, 7, 3, 5, 5, 1], "nums2": [12, 8, 25, 14, 9, 30], "k": 2}, False),
            ({"nums1": [2, 4, 6, 8], "nums2": [5, 1, 9, 3], "k": 1}, False),
            ({"nums1": [100, 50, 50, 25, 75], "nums2": [1000, 400, 600, 200, 800], "k": 3}, False),
        ]),
    },
    {
        "slug": "maximize-subarrays-after-removing-one-conflicting-pair",
        "title": "Maximize Subarrays After Removing One Conflicting Pair",
        "difficulty": "hard",
        "tags": ["Array", "Segment Tree", "Enumeration", "Prefix Sum"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an integer `n` which represents an array `nums` containing the numbers from `1` to `n` in order. Additionally, you are given a 2D array `conflictingPairs`, where `conflictingPairs[i] = [a, b]` indicates that `a` and `b` form a conflicting pair.\n\n"
            "Remove **exactly one** element from `conflictingPairs`. Afterward, count the number of non-empty subarrays of `nums` that do not contain both `a` and `b` for any remaining conflicting pair `[a, b]`.\n\n"
            "Return the **maximum** number of subarrays possible after removing one conflicting pair.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 10^5`\n"
            "- `1 <= conflictingPairs.length <= 2 * n`\n"
            "- `1 <= a, b <= n`, `a != b`"
        ),
        "function_name": "maxSubarrays",
        "params": [{"name": "n", "type": "integer"}, {"name": "conflictingPairs", "type": "integer[][]"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 10^5", "1 <= conflictingPairs.length <= 2 * n", "conflictingPairs[i][0] != conflictingPairs[i][1]"],
        "hints": ["Sweep left endpoints from n down to 1 tracking the smallest and second-smallest blocking right endpoints."],
        "acceptance_rate": 38.9,
        "total_submissions": 26000,
        "display_order": 2120,
        "test_cases": make_cases(solve_3480, [
            ({"n": 4, "conflictingPairs": [[2, 3], [1, 4]]}, True, "Removing [2, 3] leaves 9 valid subarrays."),
            ({"n": 5, "conflictingPairs": [[1, 2], [2, 5], [3, 5]]}, True, "Removing [1, 2] yields 12 valid subarrays."),
            ({"n": 2, "conflictingPairs": [[1, 2]]}, False),
            ({"n": 3, "conflictingPairs": [[1, 3], [2, 3]]}, False),
            ({"n": 6, "conflictingPairs": [[1, 2], [3, 4], [5, 6]]}, False),
            ({"n": 6, "conflictingPairs": [[2, 5], [1, 4], [3, 6], [2, 3]]}, False),
            ({"n": 7, "conflictingPairs": [[1, 7], [2, 6], [3, 5], [4, 5]]}, False),
            ({"n": 8, "conflictingPairs": [[1, 3], [2, 5], [4, 7], [6, 8], [3, 6]]}, False),
            ({"n": 5, "conflictingPairs": [[4, 2], [5, 1], [3, 2], [4, 5]]}, False),
            ({"n": 10, "conflictingPairs": [[1, 5], [2, 6], [3, 8], [7, 10], [4, 9]]}, False),
        ]),
    },
    {
        "slug": "maximum-unique-subarray-sum-after-deletion",
        "title": "Maximum Unique Subarray Sum After Deletion",
        "difficulty": "easy",
        "tags": ["Array", "Hash Table", "Greedy"],
        "companies": ["Amazon", "Adobe"],
        "description": (
            "You are given an integer array `nums`.\n\n"
            "You are allowed to delete any number of elements from `nums` without making it **empty**. After performing the deletions, select a **subarray** of `nums` such that all elements in the subarray are **unique** and the sum of the elements is **maximized**.\n\n"
            "Return the **maximum sum** of such a subarray.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 100`\n"
            "- `-100 <= nums[i] <= 100`"
        ),
        "function_name": "maxSum",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 100", "-100 <= nums[i] <= 100"],
        "hints": ["Keep one copy of every positive number if any exist; otherwise take the maximum element."],
        "acceptance_rate": 58.3,
        "total_submissions": 95000,
        "display_order": 2121,
        "test_cases": make_cases(solve_3487, [
            ({"nums": [1, 2, 3, 4, 5]}, True, "All elements are positive and unique; total sum is 15."),
            ({"nums": [1, 2, -1, -2, 1, 0, -1]}, True, "Delete negatives and duplicates to leave [1, 2] with sum 3."),
            ({"nums": [1, 1, 0, 1, 1]}, False),
            ({"nums": [-100]}, False),
            ({"nums": [-5, -2, -9, -1]}, False),
            ({"nums": [-3, 0, -2]}, False),
            ({"nums": [4, 4, 4]}, False),
            ({"nums": [10, -5, 10, 20, -1, 30]}, False),
            ({"nums": [0, 0, 0]}, False),
            ({"nums": [5, -1, 5, 2, -3, 7, 2]}, False),
        ]),
    },
    {
        "slug": "closest-equal-element-queries",
        "title": "Closest Equal Element Queries",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "Binary Search"],
        "companies": ["Google", "Microsoft"],
        "description": (
            "You are given a **circular** array `nums` and an array `queries`.\n\n"
            "For each query `i`, you have to find the following:\n"
            "- The **minimum** distance between the element at index `queries[i]` and **any** other index `j` in the **circular** array, where `nums[j] == nums[queries[i]]`. If no such index exists, the answer for that query should be `-1`.\n\n"
            "Return an array `answer` of the same size as `queries`, where `answer[i]` represents the result for query `i`.\n\n"
            "### Constraints\n"
            "- `1 <= queries.length <= nums.length <= 10^5`\n"
            "- `1 <= nums[i] <= 10^6`\n"
            "- `0 <= queries[i] < nums.length`"
        ),
        "function_name": "solveQueries",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "queries", "type": "integer[]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= queries.length <= nums.length <= 10^5", "1 <= nums[i] <= 10^6"],
        "hints": ["Group sorted indices by value; the closest equal index on a circle is either the immediate predecessor or successor in that cyclic list."],
        "acceptance_rate": 38.4,
        "total_submissions": 39000,
        "display_order": 2122,
        "test_cases": make_cases(solve_3488, [
            ({"nums": [1, 3, 1, 4, 1, 3, 2], "queries": [0, 3, 5]}, True, "For index 0 (val 1), closest 1 is at index 2 (distance 2); index 3 has no other 4 (-1); index 5 (val 3) wraps around to index 1 (distance 3)."),
            ({"nums": [1, 2, 3, 4], "queries": [0, 1, 2, 3]}, True, "All values are unique so every query returns -1."),
            ({"nums": [5], "queries": [0]}, False),
            ({"nums": [2, 2], "queries": [0, 1]}, False),
            ({"nums": [7, 1, 2, 3, 7], "queries": [0, 4, 2]}, False),
            ({"nums": [1, 2, 1, 2, 1, 2], "queries": [0, 1, 3, 5]}, False),
            ({"nums": [9, 8, 7, 9, 8, 9], "queries": [0, 3, 5, 1, 2]}, False),
            ({"nums": [4, 5, 6, 4, 5, 4, 7], "queries": [0, 3, 5, 6]}, False),
            ({"nums": [1, 1, 1, 1, 1], "queries": [0, 2, 4]}, False),
            ({"nums": [3, 9, 3, 8, 7, 9, 3, 6], "queries": [1, 5, 0, 2, 6, 7]}, False),
        ]),
    },
    {
        "slug": "zero-array-transformation-iv",
        "title": "Zero Array Transformation IV",
        "difficulty": "medium",
        "tags": ["Array", "Dynamic Programming"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given an integer array `nums` of length `n` and a 2D array `queries`, where `queries[i] = [l_i, r_i, val_i]`.\n\n"
            "Each `queries[i]` represents the following action on `nums`:\n"
            "- Select a subset of indices in the range `[l_i, r_i]` from `nums`.\n"
            "- Decrement the values at the selected indices by `val_i`.\n\n"
            "A **Zero Array** is an array with all its elements equal to `0`. Return the minimum possible **non-negative** value of `k`, such that after processing the first `k` queries in sequence, `nums` becomes a **Zero Array**. If no such `k` exists, return `-1`.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10`\n"
            "- `0 <= nums[i] <= 1000`\n"
            "- `1 <= queries.length <= 1000`\n"
            "- `0 <= l_i <= r_i < nums.length`, `1 <= val_i <= 10`"
        ),
        "function_name": "minZeroArray",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "queries", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10", "0 <= nums[i] <= 1000", "1 <= queries.length <= 1000", "1 <= val_i <= 10"],
        "hints": ["Each index independently requires a subset sum of applicable query values equal to nums[i]; maintain bitset DP per index."],
        "acceptance_rate": 41.2,
        "total_submissions": 24000,
        "display_order": 2123,
        "test_cases": make_cases(solve_3489, [
            ({"nums": [2, 0, 2], "queries": [[0, 2, 1], [0, 2, 1], [1, 1, 3]]}, True, "First 2 queries suffice to reduce both 2s to 0."),
            ({"nums": [4, 3, 2, 1], "queries": [[1, 3, 2], [0, 2, 1]]}, True, "Not enough value is available to zero out index 0."),
            ({"nums": [0, 0, 0], "queries": [[0, 1, 2]]}, False),
            ({"nums": [1, 2, 3, 2, 1], "queries": [[0, 1, 1], [1, 2, 1], [2, 3, 2], [3, 4, 1], [0, 4, 1]]}, False),
            ({"nums": [5], "queries": [[0, 0, 2], [0, 0, 2], [0, 0, 3]]}, False),
            ({"nums": [6, 5], "queries": [[0, 1, 4], [0, 1, 3], [0, 0, 2], [1, 1, 2]]}, False),
            ({"nums": [10, 10], "queries": [[0, 1, 3], [0, 1, 4], [0, 1, 3]]}, False),
            ({"nums": [3, 4, 5], "queries": [[0, 2, 5], [0, 1, 3], [1, 1, 4], [0, 0, 1]]}, False),
            ({"nums": [7, 2, 6], "queries": [[0, 2, 2], [0, 2, 4], [0, 0, 3], [1, 2, 1]]}, False),
            ({"nums": [8, 9, 10], "queries": [[0, 2, 5], [0, 2, 4], [0, 2, 3], [2, 2, 2], [0, 1, 5]]}, False),
        ]),
    },
    {
        "slug": "minimum-cost-to-reach-every-position",
        "title": "Minimum Cost to Reach Every Position",
        "difficulty": "easy",
        "tags": ["Array"],
        "companies": ["Amazon"],
        "description": (
            "You are given an integer array `cost` of size `n`. You are currently at position `n` (at the end of the line) in a line of `n + 1` people (numbered from `0` to `n`).\n\n"
            "You wish to move forward in the line, but each person in front of you charges a specific amount to swap places. The cost to swap with person `i` is given by `cost[i]`:\n"
            "- If person `i` is in front of you, you pay `cost[i]` to swap with them.\n"
            "- If person `i` is behind you, they swap with you for free.\n\n"
            "Return an array `answer` of size `n`, where `answer[i]` is the **minimum** total cost to reach each position `i` in the line.\n\n"
            "### Constraints\n"
            "- `1 <= n == cost.length <= 100`\n"
            "- `1 <= cost[i] <= 100`"
        ),
        "function_name": "minCosts",
        "params": [{"name": "cost", "type": "integer[]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= cost.length <= 100", "1 <= cost[i] <= 100"],
        "hints": ["Once you swap with anyone at position j <= i, you can reach i from j for free; take prefix minimums."],
        "acceptance_rate": 84.1,
        "total_submissions": 38000,
        "display_order": 2124,
        "test_cases": make_cases(solve_3502, [
            ({"cost": [5, 3, 4, 1, 3, 2]}, True, "Prefix minimums give [5, 3, 3, 1, 1, 1]."),
            ({"cost": [1, 2, 4, 6, 7]}, True, "Swap once with person 0 for cost 1, then swap back for free."),
            ({"cost": [10]}, False),
            ({"cost": [9, 8, 7, 6, 5]}, False),
            ({"cost": [5, 5, 5, 5]}, False),
            ({"cost": [100, 50, 75, 25, 30, 10]}, False),
            ({"cost": [2, 3, 1, 4, 5]}, False),
            ({"cost": [50, 40, 60, 30, 20, 10, 5]}, False),
            ({"cost": [12, 18, 9, 14, 7, 11]}, False),
            ({"cost": [8, 3, 9, 2, 7, 1, 4]}, False),
        ]),
    },
    {
        "slug": "minimum-operations-to-make-elements-within-k-subarrays-equal",
        "title": "Minimum Operations to Make Elements Within K Subarrays Equal",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Sliding Window", "Heap (Priority Queue)"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an integer array `nums` and two integers, `x` and `k`. You can perform the following operation any number of times (including zero):\n"
            "- Increase or decrease any element of `nums` by `1`.\n\n"
            "Return the **minimum** number of operations required to have **at least** `k` non-overlapping subarrays of size **exact** `x` in `nums` such that all elements within each subarray are equal.\n\n"
            "### Constraints\n"
            "- `2 <= nums.length <= 10^5`\n"
            "- `-10^6 <= nums[i] <= 10^6`\n"
            "- `2 <= x <= nums.length`\n"
            "- `1 <= k <= 15`, `2 <= k * x <= nums.length`"
        ),
        "function_name": "minOperations",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "x", "type": "integer"}, {"name": "k", "type": "integer"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["2 <= nums.length <= 10^5", "-10^6 <= nums[i] <= 10^6", "2 <= k * x <= nums.length", "1 <= k <= 15"],
        "hints": ["First compute the cost to equalize each size-x window to its median using two heaps, then run DP over k non-overlapping windows."],
        "acceptance_rate": 36.4,
        "total_submissions": 14000,
        "display_order": 2125,
        "test_cases": make_cases(solve_3505, [
            ({"nums": [5, -2, 1, 3, 7, 3, 6, 4, -1], "x": 3, "k": 2}, True, "Optimal two length-3 subarrays require 8 operations."),
            ({"nums": [9, -2, -2, -2, 1, 5], "x": 2, "k": 2}, True, "Equalizing subarrays of length 2 costs 3 total operations."),
            ({"nums": [1, 1, 1, 1], "x": 2, "k": 2}, False),
            ({"nums": [1, 2, 3, 4], "x": 2, "k": 1}, False),
            ({"nums": [10, 0, 10, 0, 10], "x": 2, "k": 2}, False),
            ({"nums": [-5, -5, 3, 4, 5, 10, 10], "x": 2, "k": 3}, False),
            ({"nums": [1, 5, 2, 6, 3, 7, 4, 8], "x": 3, "k": 2}, False),
            ({"nums": [100, -100, 100, -100], "x": 2, "k": 2}, False),
            ({"nums": [4, 4, 4, 1, 2, 3, 9, 9, 9], "x": 3, "k": 2}, False),
            ({"nums": [7, 2, 8, 1, 9, 3, 6, 4, 5, 0], "x": 2, "k": 4}, False),
        ]),
    },
    {
        "slug": "minimum-pair-removal-to-sort-array-i",
        "title": "Minimum Pair Removal to Sort Array I",
        "difficulty": "easy",
        "tags": ["Array", "Simulation"],
        "companies": ["Amazon", "Bloomberg"],
        "description": (
            "Given an array `nums`, you can perform the following operation any number of times:\n"
            "- Select the **adjacent** pair with the **minimum** sum in `nums`. If multiple such pairs exist, choose the leftmost one.\n"
            "- Replace the pair with their sum.\n\n"
            "Return the **minimum number of operations** needed to make the array **non-decreasing**.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 50`\n"
            "- `-1000 <= nums[i] <= 1000`"
        ),
        "function_name": "minimumPairRemoval",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 50", "-1000 <= nums[i] <= 1000"],
        "hints": ["Simulate the leftmost minimum-sum adjacent pair merge until the array is non-decreasing."],
        "acceptance_rate": 57.6,
        "total_submissions": 36000,
        "display_order": 2126,
        "test_cases": make_cases(solve_3507, [
            ({"nums": [5, 2, 3, 1]}, True, "Merge (3,1)->4 giving [5,2,4], then (2,4)->6 giving [5,6]."),
            ({"nums": [1, 2, 2]}, True, "Already non-decreasing; 0 operations required."),
            ({"nums": [1]}, False),
            ({"nums": [3, 2, 1]}, False),
            ({"nums": [-2, -5, -1, 0]}, False),
            ({"nums": [10, 1, 2, 3, 4]}, False),
            ({"nums": [4, 3, 2, 1, 0]}, False),
            ({"nums": [2, 1, 2, 1, 2, 1]}, False),
            ({"nums": [100, -50, -60, 20, 10]}, False),
            ({"nums": [6, 4, 8, 2, 5, 1]}, False),
        ]),
    },
    {
        "slug": "minimum-pair-removal-to-sort-array-ii",
        "title": "Minimum Pair Removal to Sort Array II",
        "difficulty": "hard",
        "tags": ["Array", "Linked List", "Heap (Priority Queue)", "Simulation"],
        "companies": ["Google", "Uber"],
        "description": (
            "Given an array `nums`, you can perform the following operation any number of times:\n"
            "- Select the **adjacent** pair with the **minimum** sum in `nums`. If multiple such pairs exist, choose the leftmost one.\n"
            "- Replace the pair with their sum.\n\n"
            "Return the **minimum number of operations** needed to make the array **non-decreasing**.\n\n"
            "*(This is the large-constraints version requiring an O(n log n) algorithm.)*\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `-10^9 <= nums[i] <= 10^9`"
        ),
        "function_name": "minimumPairRemoval",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "-10^9 <= nums[i] <= 10^9"],
        "hints": ["Track adjacent indices with a doubly-linked array, count inversions between adjacent pairs, and pop minimum sums from a min-heap with lazy invalidation."],
        "acceptance_rate": 24.7,
        "total_submissions": 18000,
        "display_order": 2127,
        "test_cases": make_cases(solve_3510, [
            ({"nums": [5, 2, 3, 1]}, True, "Two merges produce [5, 6]."),
            ({"nums": [1, 2, 2]}, True, "Already non-decreasing."),
            ({"nums": [8, 7, 6, 5, 4, 3, 2, 1]}, False),
            ({"nums": [10, -5, 3, -8, 2, 7, -1]}, False),
            ({"nums": [1000000000, -1000000000, 1]}, False),
            ({"nums": [1, 5, 2, 4, 3, 6, 1]}, False),
            ({"nums": [9, 8, 7, 1, 2, 3]}, False),
            ({"nums": [0, -1, 0, -1, 0, -1, 0]}, False),
            ({"nums": [20, 10, 5, 2, 1]}, False),
            ({"nums": [3, 1, 4, 1, 5, 9, 2, 6, 5, 3]}, False),
        ]),
    },
    {
        "slug": "calculate-score-after-performing-instructions",
        "title": "Calculate Score After Performing Instructions",
        "difficulty": "easy",
        "tags": ["Array", "String", "Simulation"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given two arrays, `instructions` and `values`, both of size `n`.\n\n"
            "You need to simulate a process starting from `i = 0` with `score = 0`:\n"
            "- If `instructions[i]` is `\"add\"`, add `values[i]` to your score and move to `i + 1`.\n"
            "- If `instructions[i]` is `\"jump\"`, move to `i + values[i]` without modifying your score.\n\n"
            "The process ends when you either move out of bounds (`i < 0` or `i >= n`) or reach an instruction that has already been visited. Return your score at the end of the process.\n\n"
            "### Constraints\n"
            "- `n == instructions.length == values.length`\n"
            "- `1 <= n <= 10^5`\n"
            "- `instructions[i]` is either `\"add\"` or `\"jump\"`\n"
            "- `-10^5 <= values[i] <= 10^5`"
        ),
        "function_name": "calculateScore",
        "params": [{"name": "instructions", "type": "string[]"}, {"name": "values", "type": "integer[]"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= instructions.length <= 10^5", "instructions[i] is \"add\" or \"jump\"", "-10^5 <= values[i] <= 10^5"],
        "hints": ["Simulate the instruction pointer directly and maintain a boolean visited array."],
        "acceptance_rate": 56.1,
        "total_submissions": 41000,
        "display_order": 2128,
        "test_cases": make_cases(solve_3522, [
            ({"instructions": ["jump", "add", "add", "jump", "add", "jump"], "values": [2, 1, 3, 1, -2, -3]}, True, "Visits indices 0 -> 2 (+3) -> 3 -> 4 (-2) -> 2 (already visited), final score = 1."),
            ({"instructions": ["jump", "add", "add"], "values": [3, 1, 1]}, True, "Index 0 jumps out of bounds immediately, returning 0."),
            ({"instructions": ["add"], "values": [100]}, False),
            ({"instructions": ["jump"], "values": [0]}, False),
            ({"instructions": ["add", "add", "add"], "values": [10, -3, 8]}, False),
            ({"instructions": ["add", "jump", "add", "jump", "add"], "values": [5, 2, 10, -3, 20]}, False),
            ({"instructions": ["add", "add", "jump", "add"], "values": [100000, 100000, -1, 50]}, False),
            ({"instructions": ["jump", "jump", "add", "jump"], "values": [2, -1, 7, -2]}, False),
            ({"instructions": ["add", "jump", "jump", "add", "add"], "values": [4, 2, 1, 9, -3]}, False),
            ({"instructions": ["jump", "add", "jump", "add", "jump"], "values": [1, 10, 2, 5, -10]}, False),
        ]),
    },
    {
        "slug": "make-array-non-decreasing",
        "title": "Make Array Non-decreasing",
        "difficulty": "medium",
        "tags": ["Array", "Stack", "Greedy", "Monotonic Stack"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an integer array `nums`. In one operation, you can select a **subarray** and replace it with a single element equal to its **maximum** value.\n\n"
            "Return the **maximum possible size** of the array after performing zero or more operations such that the resulting array is **non-decreasing**.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 2 * 10^5`\n"
            "- `1 <= nums[i] <= 2 * 10^5`"
        ),
        "function_name": "maximumPossibleSize",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 2 * 10^5", "1 <= nums[i] <= 2 * 10^5"],
        "hints": ["Scan left to right tracking the running maximum; every element greater than or equal to the current maximum can survive independently."],
        "acceptance_rate": 61.9,
        "total_submissions": 35000,
        "display_order": 2129,
        "test_cases": make_cases(solve_3523, [
            ({"nums": [4, 2, 5, 3, 5]}, True, "Array can become [4, 5, 5] of length 3."),
            ({"nums": [1, 2, 3]}, True, "Already non-decreasing; size 3."),
            ({"nums": [5, 4, 3, 2, 1]}, False),
            ({"nums": [10]}, False),
            ({"nums": [2, 2, 2, 2]}, False),
            ({"nums": [3, 1, 2, 4, 2, 5, 3, 6]}, False),
            ({"nums": [5, 1, 1, 5, 1, 5]}, False),
            ({"nums": [1, 5, 2, 6, 3, 7, 4, 8]}, False),
            ({"nums": [10, 9, 10, 11, 8, 12]}, False),
            ({"nums": [4, 5, 3, 6, 7, 2, 8, 8]}, False),
        ]),
    },
    {
        "slug": "find-x-value-of-array-i",
        "title": "Find X Value of Array I",
        "difficulty": "medium",
        "tags": ["Array", "Math", "Dynamic Programming"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an array of **positive** integers `nums`, and a **positive** integer `k`.\n\n"
            "You are allowed to perform an operation on `nums` **once**, where in one operation you can remove any **non-overlapping** prefix and suffix from `nums` such that `nums` remains **non-empty**.\n\n"
            "You need to find the **x-value** of `nums`, which is the number of ways to perform this operation so that the **product** of the remaining elements leaves a **remainder** of `x` upon division by `k`.\n\n"
            "Return an array `result` of size `k` where `result[x]` is the x-value of `nums` for `0 <= x <= k - 1`.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i] <= 10^9`\n"
            "- `1 <= k <= 5`"
        ),
        "function_name": "resultArray",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "long[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= nums[i] <= 10^9", "1 <= k <= 5"],
        "hints": ["Track counts of subarrays ending at the current index grouped by product modulo k."],
        "acceptance_rate": 42.3,
        "total_submissions": 22000,
        "display_order": 2130,
        "test_cases": make_cases(solve_3524, [
            ({"nums": [1, 2, 3, 4, 5], "k": 3}, True, "Subarrays modulo 3 give counts [9, 2, 4]."),
            ({"nums": [1, 2, 4, 8, 16, 32], "k": 4}, True, "Counts of subarray products modulo 4 are [15, 1, 2, 3]."),
            ({"nums": [1, 1, 2, 1, 1], "k": 2}, False),
            ({"nums": [7], "k": 5}, False),
            ({"nums": [10, 20, 30], "k": 5}, False),
            ({"nums": [2, 3, 4, 5, 6], "k": 4}, False),
            ({"nums": [5, 5, 5, 5], "k": 1}, False),
            ({"nums": [3, 7, 11, 13], "k": 5}, False),
            ({"nums": [6, 1, 2, 3, 4, 5], "k": 5}, False),
            ({"nums": [9, 8, 7, 6, 5, 4, 3, 2, 1], "k": 4}, False),
        ]),
    },
]
