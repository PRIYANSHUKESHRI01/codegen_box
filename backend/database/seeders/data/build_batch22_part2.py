"""Batch 22 Part 2: Display orders 2131-2155 (25 authentic LeetCode DSA problems)."""

from collections import Counter, deque
from functools import lru_cache
import math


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

def solve_3525(nums, k, queries):
    n = len(nums)
    # Segment tree where each node stores (prod_mod_k, cnt_tuple_of_length_k)
    size = 1
    while size < n:
        size <<= 1
    ident = (1, [0] * k)
    tree = [ident] * (2 * size)

    def make_leaf(val):
        r = val % k
        cnt = [0] * k
        cnt[r] = 1
        return (r, cnt)

    def merge(left, right):
        lp, lcnt = left
        rp, rcnt = right
        if lp == 1 and sum(lcnt) == 0:
            return right
        if rp == 1 and sum(rcnt) == 0:
            return left
        cnt = list(lcnt)
        for rem, c in enumerate(rcnt):
            if c:
                cnt[(lp * rem) % k] += c
        return ((lp * rp) % k, cnt)

    for i, v in enumerate(nums):
        tree[size + i] = make_leaf(v)
    for i in range(size - 1, 0, -1):
        tree[i] = merge(tree[2 * i], tree[2 * i + 1])

    def update(idx, val):
        p = size + idx
        tree[p] = make_leaf(val)
        p >>= 1
        while p:
            tree[p] = merge(tree[2 * p], tree[2 * p + 1])
            p >>= 1

    def query_range(l, r):
        res_l = ident
        res_r = ident
        l += size
        r += size + 1
        while l < r:
            if l & 1:
                res_l = merge(res_l, tree[l])
                l += 1
            if r & 1:
                r -= 1
                res_r = merge(tree[r], res_r)
            l >>= 1
            r >>= 1
        return merge(res_l, res_r)

    ans = []
    for idx, val, start, x in queries:
        update(idx, val)
        _, cnt = query_range(start, n - 1)
        ans.append(cnt[x])
    return ans


def solve_3550(nums):
    for i, x in enumerate(nums):
        if sum(int(d) for d in str(x)) == i:
            return i
    return -1


def solve_3551(nums):
    n = len(nums)
    ds = [sum(int(c) for c in str(x)) for x in nums]
    order = sorted(range(n), key=lambda i: (ds[i], nums[i]))
    visited = [False] * n
    swaps = 0
    for i in range(n):
        if visited[i] or order[i] == i:
            visited[i] = True
            continue
        cycle = 0
        j = i
        while not visited[j]:
            visited[j] = True
            j = order[j]
            cycle += 1
        swaps += cycle - 1
    return swaps


def solve_395(s, k):
    def helper(sub):
        if len(sub) < k:
            return 0
        cnt = Counter(sub)
        for ch, c in cnt.items():
            if c < k:
                return max((helper(part) for part in sub.split(ch)), default=0)
        return len(sub)

    return helper(s)


def solve_600(n):
    fib = [0] * 32
    fib[0] = 1
    fib[1] = 2
    for i in range(2, 32):
        fib[i] = fib[i - 1] + fib[i - 2]
    ans = 0
    prev_bit = 0
    for i in range(30, -1, -1):
        if (n >> i) & 1:
            ans += fib[i]
            if prev_bit == 1:
                return ans
            prev_bit = 1
        else:
            prev_bit = 0
    return ans + 1


def solve_1062(s):
    n = len(s)
    lo, hi = 1, n - 1
    ans = 0
    while lo <= hi:
        mid = (lo + hi) // 2
        seen = set()
        found = False
        for i in range(n - mid + 1):
            sub = s[i:i + mid]
            if sub in seen:
                found = True
                break
            seen.add(sub)
        if found:
            ans = mid
            lo = mid + 1
        else:
            hi = mid - 1
    return ans


def solve_2014(s, k):
    cnt = Counter(s)
    hot = sorted([c for c, v in cnt.items() if v >= k], reverse=True)

    def is_subseq(target):
        it = iter(s)
        return all(ch in it for ch in target * k)

    q = deque([""])
    ans = ""
    while q:
        cur = q.popleft()
        if len(cur) > len(ans) or (len(cur) == len(ans) and cur > ans):
            ans = cur
        for ch in hot:
            nxt = cur + ch
            if len(nxt) * k <= len(s) and is_subseq(nxt):
                q.append(nxt)
    return ans


def solve_2223(s):
    n = len(s)
    z = [0] * n
    l = r = 0
    for i in range(1, n):
        if i <= r:
            z[i] = min(r - i + 1, z[i - l])
        while i + z[i] < n and s[z[i]] == s[i + z[i]]:
            z[i] += 1
        if i + z[i] - 1 > r:
            l, r = i, i + z[i] - 1
    return sum(z) + n


def solve_2376(n):
    digits = list(map(int, str(n)))
    m = len(digits)
    ans = 0
    # Fewer digits than m
    for length in range(1, m):
        cur = 9
        avail = 9
        for _ in range(length - 1):
            cur *= avail
            avail -= 1
        ans += cur
    # Same number of digits m
    used = set()
    for i, d in enumerate(digits):
        start = 1 if i == 0 else 0
        for x in range(start, d):
            if x in used:
                continue
            ways = 1
            avail = 10 - (i + 1)
            for _ in range(m - i - 1):
                ways *= avail
                avail -= 1
            ans += ways
        if d in used:
            break
        used.add(d)
    else:
        ans += 1
    return ans


def solve_2430(s):
    n = len(s)
    if len(set(s)) == 1:
        return n
    lcp = [[0] * (n + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(n - 1, -1, -1):
            if s[i] == s[j]:
                lcp[i][j] = 1 + lcp[i + 1][j + 1]
    dp = [1] * (n + 1)
    dp[n] = 0
    for i in range(n - 1, -1, -1):
        best = 1
        max_len = (n - i) // 2
        for l in range(1, max_len + 1):
            if lcp[i][i + l] >= l:
                if 1 + dp[i + l] > best:
                    best = 1 + dp[i + l]
        dp[i] = best
    return dp[0]


def solve_2719(num1, num2, min_sum, max_sum):
    MOD = 10**9 + 7

    def count_le(s):
        n = len(s)
        digits = [int(c) for c in s]

        @lru_cache(None)
        def dp(pos, cur_sum, tight):
            if cur_sum > max_sum:
                return 0
            if pos == n:
                return 1 if min_sum <= cur_sum <= max_sum else 0
            limit = digits[pos] if tight else 9
            res = 0
            for d in range(limit + 1):
                res = (res + dp(pos + 1, cur_sum + d, tight and d == limit)) % MOD
            return res

        return dp(0, 0, True)

    def ok(s):
        tot = sum(int(c) for c in s)
        return 1 if min_sum <= tot <= max_sum else 0

    return (count_le(num2) - count_le(num1) + ok(num1)) % MOD


def solve_2827(low, high, k):
    def count_le(x):
        if x <= 0:
            return 0
        s = str(x)
        n = len(s)
        digits = [int(c) for c in s]

        @lru_cache(None)
        def dp(pos, diff, mod, tight, started):
            # diff = even_cnt - odd_cnt
            if pos == n:
                return 1 if (started and diff == 0 and mod == 0) else 0
            limit = digits[pos] if tight else 9
            res = 0
            for d in range(limit + 1):
                nt = tight and d == limit
                if not started and d == 0:
                    res += dp(pos + 1, 0, 0, nt, False)
                else:
                    nd = diff + (1 if d % 2 == 0 else -1)
                    nm = (mod * 10 + d) % k
                    res += dp(pos + 1, nd, nm, nt, True)
            return res

        return dp(0, 0, 0, True, False)

    return count_le(high) - count_le(low - 1)


def solve_2999(start, finish, limit, s):
    def count_le(n_int):
        ns = str(n_int)
        if len(ns) < len(s):
            return 0
        if len(ns) == len(s):
            return 1 if ns >= s else 0
        pref_len = len(ns) - len(s)
        suf = ns[pref_len:]
        ans = 0
        for i in range(pref_len):
            d = int(ns[i])
            if limit < d:
                ans += (limit + 1) ** (pref_len - i)
                return ans
            ans += d * ((limit + 1) ** (pref_len - 1 - i))
        if suf >= s:
            ans += 1
        return ans

    return count_le(finish) - count_le(start - 1)


def solve_3043(arr1, arr2):
    prefs = set()
    for x in arr1:
        sx = str(x)
        for i in range(1, len(sx) + 1):
            prefs.add(sx[:i])
    best = 0
    for y in arr2:
        sy = str(y)
        for i in range(len(sy), best, -1):
            if sy[:i] in prefs:
                best = i
                break
    return best


def solve_3045(words):
    root = {}
    ans = 0
    for w in words:
        cur = root
        m = len(w)
        for i in range(m):
            key = (w[i], w[m - 1 - i])
            if key not in cur:
                cur[key] = {}
            cur = cur[key]
            ans += cur.get("#", 0)
        cur["#"] = cur.get("#", 0) + 1
    return ans


def solve_3121(word):
    last_lower = {}
    first_upper = {}
    for i, ch in enumerate(word):
        if ch.islower():
            last_lower[ch] = i
        else:
            lc = ch.lower()
            if lc not in first_upper:
                first_upper[lc] = i
    return sum(
        1 for c in last_lower
        if c in first_upper and last_lower[c] < first_upper[c]
    )


def solve_3352(s, k):
    MOD = 10**9 + 7
    n = len(s)
    steps = [0] * (n + 1)
    for c in range(2, n + 1):
        steps[c] = 1 + steps[c.bit_count()]

    @lru_cache(None)
    def dp(pos, ones, tight):
        if pos == n:
            if not tight and ones > 0 and steps[ones] <= k - 1:
                return 1
            return 0
        limit = int(s[pos]) if tight else 1
        res = 0
        for b in range(limit + 1):
            res = (res + dp(pos + 1, ones + b, tight and b == limit)) % MOD
        return res

    return dp(0, 0, True)


def solve_3399(s, numOps):
    n = len(s)
    runs = []
    i = 0
    while i < n:
        j = i
        while j < n and s[j] == s[i]:
            j += 1
        runs.append(j - i)
        i = j

    def can(L):
        if L == 1:
            cost0 = sum(1 for idx, c in enumerate(s) if int(c) != idx % 2)
            cost1 = n - cost0
            return min(cost0, cost1) <= numOps
        ops = sum(r // (L + 1) for r in runs)
        return ops <= numOps

    lo, hi = 1, n
    while lo < hi:
        mid = (lo + hi) // 2
        if can(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo


def solve_3405(n, m, k):
    MOD = 10**9 + 7
    comb = math.comb(n - 1, k) % MOD
    return comb * m % MOD * pow(m - 1, n - 1 - k, MOD) % MOD


def solve_1559(grid):
    R, C = len(grid), len(grid[0])
    vis = [[False] * C for _ in range(R)]
    for sr in range(R):
        for sc in range(C):
            if vis[sr][sc]:
                continue
            ch = grid[sr][sc]
            vis[sr][sc] = True
            q = deque([(sr, sc, -1, -1)])
            while q:
                r, c, pr, pc = q.popleft()
                for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == ch:
                        if nr == pr and nc == pc:
                            continue
                        if vis[nr][nc]:
                            return True
                        vis[nr][nc] = True
                        q.append((nr, nc, r, c))
    return False


def solve_3474(str1, str2):
    n, m = len(str1), len(str2)
    L = n + m - 1
    ans = [""] * L
    fixed = [False] * L
    for i in range(n):
        if str1[i] == "T":
            for j in range(m):
                idx = i + j
                if fixed[idx] and ans[idx] != str2[j]:
                    return ""
                ans[idx] = str2[j]
                fixed[idx] = True
    for i in range(L):
        if ans[i] == "":
            ans[i] = "a"
    for i in range(n):
        if str1[i] == "F":
            if all(ans[i + j] == str2[j] for j in range(m)):
                changed = False
                for j in range(m - 1, -1, -1):
                    idx = i + j
                    if not fixed[idx]:
                        ans[idx] = "b"
                        changed = True
                        break
                if not changed:
                    return ""
    res = "".join(ans)
    for i in range(n):
        sub = res[i:i + m]
        if str1[i] == "T" and sub != str2:
            return ""
        if str1[i] == "F" and sub == str2:
            return ""
    return res


def solve_3485(words, k):
    n = len(words)
    if n - 1 < k:
        return [0] * n
    root = {"cnt": 0, "ch": {}, "w": []}
    for idx, w in enumerate(words):
        node = root
        node["cnt"] += 1
        for ch in w:
            nxt = node["ch"].get(ch)
            if nxt is None:
                nxt = {"cnt": 0, "ch": {}, "w": []}
                node["ch"][ch] = nxt
            node = nxt
            node["cnt"] += 1
        node["w"].append(idx)

    # First compute max depth of any node with cnt >= k + 1
    best_always = 0
    nodes_eq_k = []

    def scan(node, depth):
        nonlocal best_always
        if node["cnt"] >= k + 1:
            if depth > best_always:
                best_always = depth
        if node["cnt"] == k:
            nodes_eq_k.append((node, depth))
        for nxt in node["ch"].values():
            if nxt["cnt"] >= k:
                scan(nxt, depth + 1)

    scan(root, 0)
    ans = [best_always] * n

    # Every node with cnt == k makes depth valid for every word OUTSIDE its subtree.
    # Notice if there are >= 2 distinct nodes of max depth d with cnt == k, every word is outside at least one of them!
    if nodes_eq_k:
        nodes_eq_k.sort(key=lambda x: x[1], reverse=True)
        # Collect deepest level nodes with cnt == k; also second best depth if only 1 deepest node
        top_depth = nodes_eq_k[0][1]
        top_nodes = [nd for nd, d in nodes_eq_k if d == top_depth]
        # Actually check directly via subtree word lists: collect words under any node
        def collect(node):
            out = list(node["w"])
            for c in node["ch"].values():
                out.extend(collect(c))
            return out

        if len(top_nodes) >= 2:
            # At least two disjoint subtrees have cnt == k at depth top_depth -> every word outside >=1 of them!
            for i in range(n):
                if top_depth > ans[i]:
                    ans[i] = top_depth
        else:
            # Only 1 node at top_depth has cnt == k; mark words inside its subtree, everyone else gets top_depth,
            # and words inside its subtree fall back to next deepest non-ancestor node with cnt == k.
            in_top = set(collect(top_nodes[0]))
            for i in range(n):
                if i not in in_top and top_depth > ans[i]:
                    ans[i] = top_depth
            # For words in in_top, find deepest node in nodes_eq_k that does not contain i
            for idx in in_top:
                for nd, d in nodes_eq_k[1:]:
                    if d <= ans[idx]:
                        break
                    # Check if idx's word is NOT in nd subtree
                    cur = root
                    w = words[idx]
                    inside = (cur is nd)
                    for ch in w:
                        if ch in cur["ch"]:
                            cur = cur["ch"][ch]
                            if cur is nd:
                                inside = True
                                break
                        else:
                            break
                    if not inside:
                        ans[idx] = d
                        break
    return ans


def solve_3490(l, r):
    def count_le(n_int):
        s = str(n_int)
        m = len(s)
        digits = [int(c) for c in s]

        @lru_cache(None)
        def dp(pos, cur_sum, cur_prod, tight, started, has_zero):
            if pos == m:
                if not started:
                    return 0
                if has_zero:
                    return 1
                return 1 if cur_prod % cur_sum == 0 else 0
            limit = digits[pos] if tight else 9
            res = 0
            for d in range(limit + 1):
                nt = tight and d == limit
                if not started and d == 0:
                    res += dp(pos + 1, 0, 1, nt, False, False)
                elif has_zero or d == 0:
                    res += dp(pos + 1, cur_sum + d, 0, nt, True, True)
                else:
                    res += dp(pos + 1, cur_sum + d, cur_prod * d, nt, True, False)
            return res

        return dp(0, 0, 1, True, False, False)

    return count_le(r) - count_le(l - 1)


def solve_pal_concat(s, t):
    n, m = len(s), len(t)
    rt = t[::-1]

    def max_pal_starts(st):
        k = len(st)
        pal_start = [1] * (k + 1)
        pal_start[k] = 0
        dp = [[False] * k for _ in range(k)]
        for i in range(k - 1, -1, -1):
            for j in range(i, k):
                if st[i] == st[j] and (j - i < 3 or dp[i + 1][j - 1]):
                    dp[i][j] = True
                    if j - i + 1 > pal_start[i]:
                        pal_start[i] = j - i + 1
        return pal_start

    pal_s = max_pal_starts(s)
    pal_rt = max_pal_starts(rt)
    ans = max(max(pal_s), max(pal_rt))

    lcp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            if s[i] == rt[j]:
                l = 1 + lcp[i + 1][j + 1]
                lcp[i][j] = l
                cand = 2 * l + max(pal_s[i + l], pal_rt[j + l])
                if cand > ans:
                    ans = cand
    return ans


assert solve_3525([1, 2, 3, 4, 5], 3, [[2, 2, 0, 2], [3, 3, 3, 0], [0, 1, 0, 1]]) == [2, 2, 2]
assert solve_3551([37, 100]) == 1
assert solve_2014("letsleetcode", 2) == "let"
assert solve_2223("babab") == 9
assert solve_2719("1", "12", 1, 8) == 11
assert solve_2999(1, 6000, 4, "124") == 5
assert solve_1559(["aaaa", "abba", "abba", "aaaa"]) is True
assert solve_1559(["abb", "bba", "bab"]) is False
assert solve_3474("TFTF", "ab") == "ababa"
assert solve_3485(["jump", "run", "run", "jump", "run"], 2) == [3, 4, 4, 3, 4]
assert solve_3490(10, 20) == 2
assert solve_3490(1, 15) == 10
assert solve_pal_concat("abcde", "ecdba") == 5


PROBLEMS_PART2 = [
    {
        "slug": "find-x-value-of-array-ii",
        "title": "Find X Value of Array II",
        "difficulty": "hard",
        "tags": ["Array", "Math", "Segment Tree"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an array of **positive** integers `nums` and a **positive** integer `k`. You are also given a 2D array `queries`, where `queries[i] = [index_i, value_i, start_i, x_i]`.\n\n"
            "You are allowed to perform an operation once on `nums`, where you can remove any **prefix** and any **suffix** from `nums` such that `nums` remains **non-empty**.\n\n"
            "For query `i`:\n"
            "1. Update `nums[index_i]` to `value_i` (persistent across queries).\n"
            "2. Determine the number of ways to remove a **suffix** (possibly empty) from `nums[start_i .. n-1]` such that the product of the remaining elements modulo `k` equals `x_i`.\n\n"
            "Return an array of answers for all queries.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`, `1 <= nums[i] <= 10^9`, `1 <= k <= 5`\n"
            "- `1 <= queries.length <= 2 * 10^4`"
        ),
        "function_name": "resultArray",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}, {"name": "queries", "type": "integer[][]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= k <= 5", "1 <= queries.length <= 2 * 10^4"],
        "hints": ["Store total product mod k and counts of prefix products mod k inside each Segment Tree node."],
        "acceptance_rate": 29.8,
        "total_submissions": 15000,
        "display_order": 2131,
        "test_cases": make_cases(solve_3525, [
            ({"nums": [1, 2, 3, 4, 5], "k": 3, "queries": [[2, 2, 0, 2], [3, 3, 3, 0], [0, 1, 0, 1]]}, True, "After each point update, count prefixes of nums[start..n-1] with product mod 3 equal to x."),
            ({"nums": [1, 2, 4, 8, 16, 32], "k": 4, "queries": [[0, 2, 0, 2], [0, 2, 2, 0]]}, True, "Suffix removals yield [1, 4]."),
            ({"nums": [1, 1, 2, 1, 1], "k": 2, "queries": [[2, 1, 0, 1]]}, False),
            ({"nums": [5], "k": 3, "queries": [[0, 2, 0, 2], [0, 3, 0, 0]]}, False),
            ({"nums": [2, 3, 4, 5], "k": 5, "queries": [[0, 5, 0, 0], [1, 2, 1, 2], [3, 1, 0, 2]]}, False),
            ({"nums": [3, 3, 3, 3], "k": 4, "queries": [[1, 2, 0, 2], [2, 4, 1, 0], [0, 1, 2, 0]]}, False),
            ({"nums": [1, 2, 3, 4, 5, 6], "k": 5, "queries": [[5, 5, 0, 0], [0, 3, 1, 2], [2, 2, 2, 1]]}, False),
            ({"nums": [4, 2, 1, 3], "k": 3, "queries": [[0, 1, 0, 1], [1, 1, 0, 1], [2, 3, 0, 0]]}, False),
            ({"nums": [7, 8, 9, 10, 11], "k": 4, "queries": [[4, 4, 0, 0], [1, 3, 1, 3], [2, 2, 1, 2]]}, False),
            ({"nums": [10, 20, 30, 40], "k": 5, "queries": [[0, 1, 0, 0], [1, 2, 1, 0], [2, 3, 2, 0]]}, False),
        ]),
    },
    {
        "slug": "smallest-index-with-digit-sum-equal-to-index",
        "title": "Smallest Index With Digit Sum Equal to Index",
        "difficulty": "easy",
        "tags": ["Array", "Math"],
        "companies": ["Amazon"],
        "description": (
            "You are given an integer array `nums`.\n\n"
            "Return the **smallest** index `i` such that the **sum of the digits** of `nums[i]` is equal to `i`. If no such index exists, return `-1`.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 100`\n"
            "- `0 <= nums[i] <= 1000`"
        ),
        "function_name": "smallestIndex",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 100", "0 <= nums[i] <= 1000"],
        "hints": ["Scan indices from 0 upwards and compute each element's decimal digit sum."],
        "acceptance_rate": 81.2,
        "total_submissions": 52000,
        "display_order": 2132,
        "test_cases": make_cases(solve_3550, [
            ({"nums": [1, 3, 2]}, True, "At index 2, nums[2] = 2 has digit sum 2 == 2."),
            ({"nums": [1, 10, 11]}, True, "Index 1 matches digit sum 1 + 0 = 1."),
            ({"nums": [1, 2, 3]}, False),
            ({"nums": [0]}, False),
            ({"nums": [999]}, False),
            ({"nums": [9, 9, 9, 12]}, False),
            ({"nums": [10, 11, 12, 13, 14]}, False),
            ({"nums": [5, 4, 3, 2, 1, 5]}, False),
            ({"nums": [100, 100, 100, 100]}, False),
            ({"nums": [8, 7, 6, 5, 4, 3, 2, 1, 80]}, False),
        ]),
    },
    {
        "slug": "minimum-swaps-to-sort-by-digit-sum",
        "title": "Minimum Swaps to Sort by Digit Sum",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "Sorting"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an array `nums` of **distinct** positive integers. Sort the array in increasing order based on the **sum of the digits** of each number. If two numbers have the same digit sum, the **smaller** number appears first.\n\n"
            "Return the **minimum number of swaps** required to rearrange `nums` into this sorted order.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i] <= 10^9`\n"
            "- `nums` consists of distinct positive integers."
        ),
        "function_name": "minSwaps",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= nums[i] <= 10^9", "All elements are distinct"],
        "hints": ["Sort indices by (digit_sum(nums[i]), nums[i]) and count permutation cycle lengths: sum(cycle_len - 1)."],
        "acceptance_rate": 52.3,
        "total_submissions": 31000,
        "display_order": 2133,
        "test_cases": make_cases(solve_3551, [
            ({"nums": [37, 100]}, True, "100 (digit sum 1) precedes 37 (digit sum 10), taking 1 swap."),
            ({"nums": [22, 14, 33, 7]}, True, "Sorted order [22, 14, 33, 7] -> [22, 14, 33, 7] sorted by (4, 5, 6, 7) requires 0 swaps."),
            ({"nums": [18, 43, 34, 16]}, False),
            ({"nums": [1]}, False),
            ({"nums": [99, 10, 29, 11]}, False),
            ({"nums": [1000, 999, 111, 22]}, False),
            ({"nums": [45, 54, 19, 91, 28]}, False),
            ({"nums": [5, 14, 23, 32, 41]}, False),
            ({"nums": [88, 79, 16, 25, 34]}, False),
            ({"nums": [123, 456, 789, 12, 34, 56]}, False),
        ]),
    },
    {
        "slug": "longest-substring-with-at-least-k-repeating-characters",
        "title": "Longest Substring with At Least K Repeating Characters",
        "difficulty": "medium",
        "tags": ["Hash Table", "String", "Divide and Conquer", "Sliding Window"],
        "companies": ["Meta", "Amazon", "Google"],
        "description": (
            "Given a string `s` and an integer `k`, return the length of the longest substring of `s` such that the frequency of each character in this substring is greater than or equal to `k`.\n\n"
            "If no such substring exists, return `0`.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 10^4`\n"
            "- `s` consists of only lowercase English letters.\n"
            "- `1 <= k <= 10^5`"
        ),
        "function_name": "longestSubstring",
        "params": [{"name": "s", "type": "string"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 10^4", "s consists of lowercase letters", "1 <= k <= 10^5"],
        "hints": ["Split the string at any character whose total frequency is less than k and recursively solve each segment."],
        "acceptance_rate": 45.4,
        "total_submissions": 520000,
        "display_order": 2134,
        "test_cases": make_cases(solve_395, [
            ({"s": "aaabb", "k": 3}, True, "The substring \"aaa\" has 3 'a's."),
            ({"s": "ababbc", "k": 2}, True, "The substring \"ababb\" has 2 'a's and 3 'b's."),
            ({"s": "abcdef", "k": 2}, False),
            ({"s": "a", "k": 1}, False),
            ({"s": "ababacb", "k": 3}, False),
            ({"s": "bbaaacbd", "k": 3}, False),
            ({"s": "zzzzzzzzzz", "k": 5}, False),
            ({"s": "aaabbbccc", "k": 3}, False),
            ({"s": "abccbaabccba", "k": 2}, False),
            ({"s": "xyzzzyxababa", "k": 3}, False),
        ]),
    },
    {
        "slug": "non-negative-integers-without-consecutive-ones",
        "title": "Non-negative Integers without Consecutive Ones",
        "difficulty": "hard",
        "tags": ["Dynamic Programming"],
        "companies": ["Amazon", "Google"],
        "description": (
            "Given a positive integer `n`, return the number of the integers in the range `[0, n]` whose binary representations **do not** contain consecutive ones.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 10^9`"
        ),
        "function_name": "findIntegers",
        "params": [{"name": "n", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 10^9"],
        "hints": ["Precompute Fibonacci counts for i-bit prefixes and scan n from the highest bit down to bit 0."],
        "acceptance_rate": 40.3,
        "total_submissions": 95000,
        "display_order": 2135,
        "test_cases": make_cases(solve_600, [
            ({"n": 5}, True, "Numbers 0, 1, 2, 4, 5 do not have consecutive 1s in binary (3 is 11)."),
            ({"n": 1}, True, "Both 0 and 1 are valid."),
            ({"n": 2}, False),
            ({"n": 3}, False),
            ({"n": 7}, False),
            ({"n": 15}, False),
            ({"n": 100}, False),
            ({"n": 1000}, False),
            ({"n": 65535}, False),
            ({"n": 1000000000}, False),
        ]),
    },
    {
        "slug": "longest-repeating-substring",
        "title": "Longest Repeating Substring",
        "difficulty": "medium",
        "tags": ["String", "Binary Search", "Dynamic Programming", "Rolling Hash"],
        "companies": ["Amazon", "Google", "Meta"],
        "description": (
            "Given a string `s`, return the length of the longest **repeating** substrings. If no repeating substring exists, return `0`.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 2000`\n"
            "- `s` consists of lowercase English letters."
        ),
        "function_name": "longestRepeatingSubstring",
        "params": [{"name": "s", "type": "string"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 2000", "s consists of lowercase English letters"],
        "hints": ["Binary search the candidate length L and check if any length-L substring appears at least twice."],
        "acceptance_rate": 61.8,
        "total_submissions": 79000,
        "display_order": 2136,
        "test_cases": make_cases(solve_1062, [
            ({"s": "abcd"}, True, "All characters are distinct, so no substring repeats."),
            ({"s": "abbaba"}, True, "Longest repeating substrings are \"ab\" and \"ba\" of length 2."),
            ({"s": "aabcaabdaab"}, False),
            ({"s": "aaaaa"}, False),
            ({"s": "banana"}, False),
            ({"s": "mississippi"}, False),
            ({"s": "abcabcabc"}, False),
            ({"s": "xyz"}, False),
            ({"s": "abacabaabacaba"}, False),
            ({"s": "qwerttyuioplkjhgfdsazxcvbnm"}, False),
        ]),
    },
    {
        "slug": "longest-subsequence-repeated-k-times",
        "title": "Longest Subsequence Repeated k Times",
        "difficulty": "hard",
        "tags": ["String", "Backtracking", "Breadth-First Search", "Counting"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given a string `s` of length `n`, and an integer `k`. You are tasked to find the **longest subsequence repeated `k` times** in string `s`.\n\n"
            "A **subsequence** is a string that can be derived from another string by deleting some or no characters without changing the order of the remaining characters. A subsequence `seq` is **repeated `k` times** in `s` if `seq * k` is a subsequence of `s`.\n\n"
            "Return the **longest subsequence repeated `k` times** in `s`. If multiple such subsequences are found, return the **lexicographically largest** one. If there is no such subsequence, return `\"\"`.\n\n"
            "### Constraints\n"
            "- `n == s.length`, `2 <= k <= 2000`, `2 <= n < k * 8`\n"
            "- `s` consists of lowercase English letters."
        ),
        "function_name": "longestSubsequenceRepeatedK",
        "params": [{"name": "s", "type": "string"}, {"name": "k", "type": "integer"}],
        "return_type": "string",
        "comparison_mode": "exact",
        "constraints": ["2 <= k <= 2000", "2 <= s.length < 8 * k", "s consists of lowercase English letters"],
        "hints": ["Only characters appearing at least k times can be used; BFS candidate strings ordered by length and reverse alphabet."],
        "acceptance_rate": 53.9,
        "total_submissions": 28000,
        "display_order": 2137,
        "test_cases": make_cases(solve_2014, [
            ({"s": "letsleetcode", "k": 2}, True, "\"let\" appears twice as a subsequence, and is longest."),
            ({"s": "bb", "k": 2}, True, "\"b\" appears twice."),
            ({"s": "ab", "k": 2}, False),
            ({"s": "babababa", "k": 2}, False),
            ({"s": "aaabbbccc", "k": 3}, False),
            ({"s": "kexfdhnkexfdhn", "k": 2}, False),
            ({"s": "zzzzzz", "k": 3}, False),
            ({"s": "abcabcabc", "k": 3}, False),
            ({"s": "dcbadcbadcba", "k": 3}, False),
            ({"s": "xyyxxyyx", "k": 2}, False),
        ]),
    },
    {
        "slug": "sum-of-scores-of-built-strings",
        "title": "Sum of Scores of Built Strings",
        "difficulty": "hard",
        "tags": ["String", "Binary Search", "Rolling Hash", "String Matching"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are **building** a string `s` of length `n` **one** character at a time, **prepending** each new character to the **front** of the string. The strings are labeled from `1` to `n`, where the string with length `i` is labeled `s_i`.\n\n"
            "The **score** of `s_i` is the length of the **longest common prefix** between `s_i` and `s_n` (`s` itself).\n\n"
            "Given the final string `s`, return the **sum of the score** of every `s_i`.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 10^5`\n"
            "- `s` consists of lowercase English letters."
        ),
        "function_name": "sumScores",
        "params": [{"name": "s", "type": "string"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 10^5", "s consists of lowercase English letters"],
        "hints": ["Run the Z-algorithm on s; Z[i] is the LCP of s[i:] with s, and add len(s) for i = 0."],
        "acceptance_rate": 41.2,
        "total_submissions": 34000,
        "display_order": 2138,
        "test_cases": make_cases(solve_2223, [
            ({"s": "babab"}, True, "Scores of suffixes are 5 + 0 + 3 + 0 + 1 = 9."),
            ({"s": "azbazbzaz"}, True, "Sum of LCP scores across all 9 suffixes is 14."),
            ({"s": "a"}, False),
            ({"s": "aaaaaa"}, False),
            ({"s": "abcdef"}, False),
            ({"s": "abababab"}, False),
            ({"s": "abcababcab"}, False),
            ({"s": "abaaba"}, False),
            ({"s": "xyxyxzxyxy"}, False),
            ({"s": "mississippi"}, False),
        ]),
    },
    {
        "slug": "count-special-integers",
        "title": "Count Special Integers",
        "difficulty": "hard",
        "tags": ["Math", "Dynamic Programming"],
        "companies": ["Google", "Microsoft"],
        "description": (
            "We call a positive integer **special** if all of its digits are **distinct**.\n\n"
            "Given a **positive** integer `n`, return the number of special integers that belong to the interval `[1, n]`.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 2 * 10^9`"
        ),
        "function_name": "countSpecialNumbers",
        "params": [{"name": "n", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 2 * 10^9"],
        "hints": ["Count shorter-length special numbers combinatorially, then iterate digits of n left to right tracking used digits."],
        "acceptance_rate": 38.7,
        "total_submissions": 54000,
        "display_order": 2139,
        "test_cases": make_cases(solve_2376, [
            ({"n": 20}, True, "Every number 1..20 except 11 has distinct digits."),
            ({"n": 5}, True, "All 5 integers 1..5 are special."),
            ({"n": 135}, False),
            ({"n": 1}, False),
            ({"n": 99}, False),
            ({"n": 100}, False),
            ({"n": 999}, False),
            ({"n": 12345}, False),
            ({"n": 1000000}, False),
            ({"n": 2000000000}, False),
        ]),
    },
    {
        "slug": "maximum-deletions-on-a-string",
        "title": "Maximum Deletions on a String",
        "difficulty": "hard",
        "tags": ["String", "Dynamic Programming", "Rolling Hash", "String Matching"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given a string `s` consisting of only lowercase English letters. In one operation, you can:\n"
            "- Delete **the entire string** `s`, or\n"
            "- Delete the **first `i` letters** of `s` if the first `i` letters of `s` are **equal** to the following `i` letters in `s`, for any `i` in the range `1 <= i <= s.length / 2`.\n\n"
            "Return the **maximum** number of operations needed to delete all of `s`.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 4000`\n"
            "- `s` consists only of lowercase English letters."
        ),
        "function_name": "deleteString",
        "params": [{"name": "s", "type": "string"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 4000", "s consists only of lowercase English letters"],
        "hints": ["Compute LCP[i][j] backwards so you can test prefix repetition s[i:i+L] == s[i+L:i+2L] in O(1) inside DP."],
        "acceptance_rate": 33.4,
        "total_submissions": 29000,
        "display_order": 2140,
        "test_cases": make_cases(solve_2430, [
            ({"s": "abcabcdabc"}, True, "Delete \"abc\" first, leaving \"abcdabc\", then delete all."),
            ({"s": "aaabaab"}, True, "Perform 4 deletions step by step."),
            ({"s": "aaaaa"}, True, "Delete 1 char at a time for 5 operations."),
            ({"s": "a"}, False),
            ({"s": "abababab"}, False),
            ({"s": "abcdefg"}, False),
            ({"s": "aabbccdd"}, False),
            ({"s": "abcabcabcabc"}, False),
            ({"s": "aabbaabb"}, False),
            ({"s": "xyxyxyababa"}, False),
        ]),
    },
    {
        "slug": "count-of-integers",
        "title": "Count of Integers",
        "difficulty": "hard",
        "tags": ["Math", "String", "Dynamic Programming"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given two numeric strings `num1` and `num2` and two integers `min_sum` and `max_sum`. We denote an integer `x` to be **good** if:\n"
            "- `num1 <= x <= num2`\n"
            "- `min_sum <= digit_sum(x) <= max_sum`\n\n"
            "Return the **number of good integers**. Since the answer may be large, return it modulo `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= num1 <= num2 <= 10^22`\n"
            "- `1 <= min_sum <= max_sum <= 400`"
        ),
        "function_name": "count",
        "params": [
            {"name": "num1", "type": "string"},
            {"name": "num2", "type": "string"},
            {"name": "min_sum", "type": "integer"},
            {"name": "max_sum", "type": "integer"},
        ],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= num1 <= num2 <= 10^22", "1 <= min_sum <= max_sum <= 400"],
        "hints": ["Use Digit DP with state (pos, cur_sum, tight) to count integers <= s with digit sum in [min_sum, max_sum]."],
        "acceptance_rate": 36.8,
        "total_submissions": 31000,
        "display_order": 2141,
        "test_cases": make_cases(solve_2719, [
            ({"num1": "1", "num2": "12", "min_sum": 1, "max_sum": 8}, True, "Every integer 1..12 except 9 has digit sum in [1, 8]."),
            ({"num1": "1", "num2": "5", "min_sum": 1, "max_sum": 5}, True, "All 5 integers satisfy 1 <= sum <= 5."),
            ({"num1": "10", "num2": "25", "min_sum": 5, "max_sum": 10}, False),
            ({"num1": "100", "num2": "200", "min_sum": 1, "max_sum": 3}, False),
            ({"num1": "1", "num2": "1000", "min_sum": 10, "max_sum": 15}, False),
            ({"num1": "4179205230", "num2": "7748704426", "min_sum": 8, "max_sum": 46}, False),
            ({"num1": "99", "num2": "99", "min_sum": 18, "max_sum": 18}, False),
            ({"num1": "1", "num2": "999999999999999", "min_sum": 1, "max_sum": 50}, False),
            ({"num1": "12345", "num2": "67890", "min_sum": 20, "max_sum": 25}, False),
            ({"num1": "1", "num2": "100", "min_sum": 19, "max_sum": 25}, False),
        ]),
    },
    {
        "slug": "number-of-beautiful-integers-in-the-range",
        "title": "Number of Beautiful Integers in the Range",
        "difficulty": "hard",
        "tags": ["Math", "Dynamic Programming"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given positive integers `low`, `high`, and `k`.\n\n"
            "A number is **beautiful** if it meets both of the following conditions:\n"
            "- The count of even digits in the number is equal to the count of odd digits.\n"
            "- The number is divisible by `k`.\n\n"
            "Return the number of beautiful integers in the range `[low, high]`.\n\n"
            "### Constraints\n"
            "- `0 < low <= high <= 10^9`\n"
            "- `0 < k <= 20`"
        ),
        "function_name": "numberOfBeautifulIntegers",
        "params": [{"name": "low", "type": "integer"}, {"name": "high", "type": "integer"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["0 < low <= high <= 10^9", "0 < k <= 20"],
        "hints": ["Digit DP tracking (pos, even_minus_odd, value_mod_k, tight, started)."],
        "acceptance_rate": 38.2,
        "total_submissions": 26000,
        "display_order": 2142,
        "test_cases": make_cases(solve_2827, [
            ({"low": 10, "high": 20, "k": 3}, True, "Numbers 12 and 18 each have 1 even digit, 1 odd digit, and are divisible by 3."),
            ({"low": 1, "high": 10, "k": 1}, True, "Only 10 has equal counts of even and odd digits."),
            ({"low": 5, "high": 5, "k": 2}, False),
            ({"low": 1, "high": 100, "k": 5}, False),
            ({"low": 10, "high": 9999, "k": 7}, False),
            ({"low": 1000, "high": 5000, "k": 11}, False),
            ({"low": 123, "high": 98765, "k": 13}, False),
            ({"low": 1, "high": 1000000, "k": 17}, False),
            ({"low": 50000, "high": 250000, "k": 19}, False),
            ({"low": 100, "high": 1000000000, "k": 20}, False),
        ]),
    },
    {
        "slug": "count-the-number-of-powerful-integers",
        "title": "Count the Number of Powerful Integers",
        "difficulty": "hard",
        "tags": ["Math", "String", "Dynamic Programming"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given three integers `start`, `finish`, and `limit`. You are also given a **0-indexed** string `s` representing a **positive** integer.\n\n"
            "A **positive** integer `x` is called **powerful** if it ends with `s` (in other words, `s` is a **suffix** of `x`) and each digit in `x` is **at most** `limit`.\n\n"
            "Return the **total** number of powerful integers in the range `[start..finish]`.\n\n"
            "### Constraints\n"
            "- `1 <= start <= finish <= 10^15`\n"
            "- `1 <= limit <= 9`\n"
            "- `1 <= s.length <= floor(log10(finish)) + 1`, each digit in `s` is at most `limit`"
        ),
        "function_name": "numberOfPowerfulInt",
        "params": [
            {"name": "start", "type": "long"},
            {"name": "finish", "type": "long"},
            {"name": "limit", "type": "integer"},
            {"name": "s", "type": "string"},
        ],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= start <= finish <= 10^15", "1 <= limit <= 9", "Each digit of s <= limit"],
        "hints": ["Fix the suffix s and count valid bounded prefixes of digits in [0..limit] combinatorially."],
        "acceptance_rate": 41.9,
        "total_submissions": 68000,
        "display_order": 2143,
        "test_cases": make_cases(solve_2999, [
            ({"start": 1, "finish": 6000, "limit": 4, "s": "124"}, True, "Valid powerful integers are 124, 1124, 2124, 3124, and 4124."),
            ({"start": 15, "finish": 215, "limit": 6, "s": "10"}, True, "Powerful integers are 110 and 210."),
            ({"start": 1000, "finish": 2000, "limit": 4, "s": "3000"}, False),
            ({"start": 1, "finish": 9, "limit": 9, "s": "5"}, False),
            ({"start": 10, "finish": 10000, "limit": 2, "s": "12"}, False),
            ({"start": 100, "finish": 1000000, "limit": 5, "s": "45"}, False),
            ({"start": 500, "finish": 555555, "limit": 5, "s": "123"}, False),
            ({"start": 1000000, "finish": 999999999, "limit": 7, "s": "77"}, False),
            ({"start": 1, "finish": 1000000000000000, "limit": 8, "s": "1234"}, False),
            ({"start": 250, "finish": 9876543210, "limit": 6, "s": "56"}, False),
        ]),
    },
    {
        "slug": "find-the-length-of-the-longest-common-prefix",
        "title": "Find the Length of the Longest Common Prefix",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "String", "Trie"],
        "companies": ["Amazon", "Google", "Meta"],
        "description": (
            "You are given two arrays with **positive** integers `arr1` and `arr2`.\n\n"
            "A **prefix** of a positive integer is an integer formed by one or more of its digits, starting from its **leftmost** digit.\n\n"
            "Find the length of the **longest common prefix** among all pairs of integers `(x, y)` such that `x` belongs to `arr1` and `y` belongs to `arr2`. Return the length of the longest common prefix among all pairs, or `0` if none exists.\n\n"
            "### Constraints\n"
            "- `1 <= arr1.length, arr2.length <= 5 * 10^4`\n"
            "- `1 <= arr1[i], arr2[i] <= 10^8`"
        ),
        "function_name": "longestCommonPrefix",
        "params": [{"name": "arr1", "type": "integer[]"}, {"name": "arr2", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= arr1.length, arr2.length <= 5 * 10^4", "1 <= arr1[i], arr2[i] <= 10^8"],
        "hints": ["Store every decimal prefix of elements in arr1 into a hash set, then test prefixes of arr2."],
        "acceptance_rate": 56.4,
        "total_submissions": 195000,
        "display_order": 2144,
        "test_cases": make_cases(solve_3043, [
            ({"arr1": [1, 10, 100], "arr2": [1000]}, True, "100 is a prefix of 1000 with length 3."),
            ({"arr1": [1, 2, 3], "arr2": [4, 4, 4]}, True, "No shared starting digit exists."),
            ({"arr1": [123456], "arr2": [123789]}, False),
            ({"arr1": [999, 888], "arr2": [99, 8888]}, False),
            ({"arr1": [10, 20, 30], "arr2": [10, 200, 3000]}, False),
            ({"arr1": [5, 56, 567], "arr2": [5678, 569]}, False),
            ({"arr1": [42, 421, 4219], "arr2": [9, 8, 7]}, False),
            ({"arr1": [100000000], "arr2": [100000000]}, False),
            ({"arr1": [71, 72, 73], "arr2": [729, 7381]}, False),
            ({"arr1": [13, 27, 45], "arr2": [274, 4591]}, False),
        ]),
    },
    {
        "slug": "count-prefix-and-suffix-pairs-ii",
        "title": "Count Prefix and Suffix Pairs II",
        "difficulty": "hard",
        "tags": ["Array", "String", "Trie", "Rolling Hash", "String Matching"],
        "companies": ["Google", "Uber"],
        "description": (
            "You are given a **0-indexed** string array `words`.\n\n"
            "Let's define a **boolean** function `isPrefixAndSuffix(str1, str2)` that returns `true` if `str1` is **both** a prefix and a suffix of `str2`, and `false` otherwise.\n\n"
            "Return an integer denoting the **number of index pairs** `(i, j)` such that `i < j`, and `isPrefixAndSuffix(words[i], words[j])` is `true`.\n\n"
            "### Constraints\n"
            "- `1 <= words.length <= 10^5`\n"
            "- `1 <= words[i].length <= 10^5`\n"
            "- `words[i]` consists only of lowercase English letters.\n"
            "- Total characters across `words` does not exceed `5 * 10^5`."
        ),
        "function_name": "countPrefixSuffixPairs",
        "params": [{"name": "words", "type": "string[]"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= words.length <= 10^5", "Sum of words[i].length <= 5 * 10^5"],
        "hints": ["Insert each word into a Trie keyed by character pairs (w[i], w[n - 1 - i])."],
        "acceptance_rate": 27.6,
        "total_submissions": 31000,
        "display_order": 2145,
        "test_cases": make_cases(solve_3045, [
            ({"words": ["a", "aba", "ababa", "aa"]}, True, "Four pairs satisfy both prefix and suffix."),
            ({"words": ["pa", "papa", "ma", "mama"]}, True, "Pairs (0, 1) and (2, 3) qualify."),
            ({"words": ["abab", "ab"]}, False),
            ({"words": ["abc"]}, False),
            ({"words": ["a", "a", "a", "a"]}, False),
            ({"words": ["ab", "abab", "ababab", "ab"]}, False),
            ({"words": ["x", "xyx", "xyzyx", "x", "xyx"]}, False),
            ({"words": ["race", "racecar", "car"]}, False),
            ({"words": ["aba", "ababa", "abababa", "aba"]}, False),
            ({"words": ["aa", "aaa", "aaaa", "a"]}, False),
        ]),
    },
    {
        "slug": "count-the-number-of-special-characters-ii",
        "title": "Count the Number of Special Characters II",
        "difficulty": "medium",
        "tags": ["Hash Table", "String"],
        "companies": ["Amazon"],
        "description": (
            "You are given a string `word`. A letter `c` is called **special** if it appears **both** in lowercase and uppercase in `word`, and **every** lowercase occurrence of `c` appears before the **first** uppercase occurrence of `c`.\n\n"
            "Return the number of **special** letters in `word`.\n\n"
            "### Constraints\n"
            "- `1 <= word.length <= 2 * 10^5`\n"
            "- `word` consists of lowercase and uppercase English letters."
        ),
        "function_name": "numberOfSpecialChars",
        "params": [{"name": "word", "type": "string"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= word.length <= 2 * 10^5", "word contains lowercase and uppercase English letters"],
        "hints": ["Track the last index of each lowercase letter and the first index of each uppercase letter."],
        "acceptance_rate": 41.5,
        "total_submissions": 59000,
        "display_order": 2146,
        "test_cases": make_cases(solve_3121, [
            ({"word": "aaAbcBC"}, True, "Letters 'a', 'b', and 'c' satisfy last_lower < first_upper."),
            ({"word": "abc"}, True, "No uppercase letters exist."),
            ({"word": "AbBCab"}, False),
            ({"word": "cCceDC"}, False),
            ({"word": "aAbBcCdDeE"}, False),
            ({"word": "AaBbCc"}, False),
            ({"word": "zzZZaaAAbbBBa"}, False),
            ({"word": "xyzXYZ"}, False),
            ({"word": "AbcDeFgH"}, False),
            ({"word": "abABcdCDeeEEab"}, False),
        ]),
    },
    {
        "slug": "count-k-reducible-numbers-less-than-n",
        "title": "Count K-Reducible Numbers Less Than N",
        "difficulty": "hard",
        "tags": ["Math", "String", "Dynamic Programming", "Combinatorics"],
        "companies": ["Google"],
        "description": (
            "You are given a binary string `s` representing a number `n` in its binary form.\n\n"
            "You are also given an integer `k`. An integer `x` is called **k-reducible** if performing the following operation **at most** `k` times reduces it to `1`:\n"
            "- Replace `x` with the **count of set bits** in its binary representation.\n\n"
            "Return the number of positive integers **strictly less than** `n` that are **k-reducible**. Since the answer may be large, return it modulo `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 800`\n"
            "- `s` has no leading zeros.\n"
            "- `1 <= k <= 5`"
        ),
        "function_name": "countKReducibleNumbers",
        "params": [{"name": "s", "type": "string"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 800", "s[0] == '1'", "1 <= k <= 5"],
        "hints": ["First step replaces x with its popcount c <= len(s); count binary strings < s whose popcount c reduces to 1 in <= k - 1 steps."],
        "acceptance_rate": 32.6,
        "total_submissions": 12000,
        "display_order": 2147,
        "test_cases": make_cases(solve_3352, [
            ({"s": "111", "k": 1}, True, "Positive integers < 7 reducible in 1 step are 1, 2, 4 (powers of 2)."),
            ({"s": "1000", "k": 2}, True, "Positive integers < 8 reducible in <= 2 steps are 1..6 (excluding 7 -> 3 -> 2 -> 1 needing 3 steps)."),
            ({"s": "1", "k": 3}, False),
            ({"s": "10", "k": 1}, False),
            ({"s": "1111", "k": 1}, False),
            ({"s": "11111111", "k": 2}, False),
            ({"s": "1010101010", "k": 3}, False),
            ({"s": "110011001100", "k": 4}, False),
            ({"s": "111111111111111", "k": 1}, False),
            ({"s": "100000000000000000", "k": 5}, False),
        ]),
    },
    {
        "slug": "smallest-substring-with-identical-characters-ii",
        "title": "Smallest Substring With Identical Characters II",
        "difficulty": "hard",
        "tags": ["String", "Binary Search", "Greedy"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given a binary string `s` of length `n` and an integer `numOps`.\n\n"
            "You are allowed to perform the following operation on `s` **at most** `numOps` times:\n"
            "- Select any index `i` and **flip** `s[i]` (`'0'` to `'1'` or `'1'` to `'0'`).\n\n"
            "Return the **minimum** length of the longest substring of `s` consisting of **identical** characters after at most `numOps` operations.\n\n"
            "### Constraints\n"
            "- `1 <= n == s.length <= 10^5`\n"
            "- `s` consists only of `'0'` and `'1'`.\n"
            "- `0 <= numOps <= n`"
        ),
        "function_name": "minLength",
        "params": [{"name": "s", "type": "string"}, {"name": "numOps", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 10^5", "s consists of '0' and '1'", "0 <= numOps <= s.length"],
        "hints": ["Binary search the maximum allowed run length L; handle L = 1 via alternating target patterns and L >= 2 via floor(run_len / (L + 1))."],
        "acceptance_rate": 37.9,
        "total_submissions": 19000,
        "display_order": 2148,
        "test_cases": make_cases(solve_3399, [
            ({"s": "000001", "numOps": 1}, True, "Flip index 2 to '1' giving \"001001\" with max identical run 2."),
            ({"s": "0000", "numOps": 2}, True, "Flip indices 1 and 3 to make \"0101\" with max run 1."),
            ({"s": "0101", "numOps": 0}, False),
            ({"s": "11111111", "numOps": 1}, False),
            ({"s": "11111111", "numOps": 2}, False),
            ({"s": "000111000", "numOps": 2}, False),
            ({"s": "1", "numOps": 0}, False),
            ({"s": "000000000000", "numOps": 3}, False),
            ({"s": "10111000111100", "numOps": 3}, False),
            ({"s": "001100110011", "numOps": 0}, False),
        ]),
    },
    {
        "slug": "count-the-number-of-arrays-with-k-matching-adjacent-elements",
        "title": "Count the Number of Arrays with K Matching Adjacent Elements",
        "difficulty": "hard",
        "tags": ["Math", "Combinatorics"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given three integers `n`, `m`, and `k`. A **good array** `arr` of size `n` is defined as follows:\n"
            "- Each element in `arr` is in the **inclusive** range `[1, m]`.\n"
            "- **Exactly** `k` indices `i` (where `1 <= i < n`) satisfy the condition `arr[i - 1] == arr[i]`.\n\n"
            "Return the number of **good arrays** that can be formed modulo `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 10^5`\n"
            "- `1 <= m <= 10^5`\n"
            "- `0 <= k <= n - 1`"
        ),
        "function_name": "countGoodArrays",
        "params": [{"name": "n", "type": "integer"}, {"name": "m", "type": "integer"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n, m <= 10^5", "0 <= k <= n - 1"],
        "hints": ["Choose which k adjacent pairs are equal out of n - 1 pairs: C(n - 1, k) * m * (m - 1)^(n - 1 - k)."],
        "acceptance_rate": 41.4,
        "total_submissions": 21000,
        "display_order": 2149,
        "test_cases": make_cases(solve_3405, [
            ({"n": 3, "m": 2, "k": 1}, True, "Good arrays of length 3 from {1, 2} with 1 equal pair are 4."),
            ({"n": 4, "m": 2, "k": 2}, True, "Answer is C(3,2) * 2 * 1 = 6."),
            ({"n": 5, "m": 2, "k": 0}, False),
            ({"n": 1, "m": 10, "k": 0}, False),
            ({"n": 5, "m": 1, "k": 4}, False),
            ({"n": 6, "m": 5, "k": 2}, False),
            ({"n": 10, "m": 4, "k": 3}, False),
            ({"n": 50, "m": 100, "k": 20}, False),
            ({"n": 1000, "m": 500, "k": 333}, False),
            ({"n": 100000, "m": 100000, "k": 50000}, False),
        ]),
    },
    {
        "slug": "detect-cycles-in-2d-grid",
        "title": "Detect Cycles in 2D Grid",
        "difficulty": "medium",
        "tags": ["Array", "Depth-First Search", "Breadth-First Search", "Union Find", "Matrix"],
        "companies": ["Google", "Meta", "Amazon"],
        "description": (
            "Given a 2D matrix of characters `grid` of size `m x n` (passed as `m` row strings), return `true` if there is any **cycle** consisting of the same character in `grid`, otherwise `false`.\n\n"
            "A **cycle** is a path of **length 4 or more** in the grid that starts and ends at the same cell, moving only to 4-directionally adjacent cells without immediately stepping backward to the cell you just came from.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 500`\n"
            "- `grid` contains only lowercase English letters."
        ),
        "function_name": "containsCycle",
        "params": [{"name": "grid", "type": "string[]"}],
        "return_type": "boolean",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 500", "grid consists of lowercase English letters"],
        "hints": ["Run BFS or DFS keeping track of each cell's predecessor; revisiting a same-character neighbor other than the parent indicates a cycle."],
        "acceptance_rate": 50.6,
        "total_submissions": 98000,
        "display_order": 2150,
        "test_cases": make_cases(solve_1559, [
            ({"grid": ["aaaa", "abba", "abba", "aaaa"]}, True, "The outer ring of 'a's forms a closed cycle."),
            ({"grid": ["ccca", "cdcc", "ccdc", "fccc"]}, True, "Connected component of 'c' contains a 2x2 / closed loop."),
            ({"grid": ["abb", "bba", "bab"]}, False),
            ({"grid": ["a"]}, False),
            ({"grid": ["aa", "aa"]}, False),
            ({"grid": ["ab", "ba"]}, False),
            ({"grid": ["abc", "def", "ghi"]}, False),
            ({"grid": ["bbba", "baaa", "abba", "aaaa"]}, False),
            ({"grid": ["xxxx", "xoxx", "xxxx"]}, False),
            ({"grid": ["ababab", "bababa", "ababab"]}, False),
        ]),
    },
    {
        "slug": "lexicographically-smallest-generated-string",
        "title": "Lexicographically Smallest Generated String",
        "difficulty": "hard",
        "tags": ["String", "Greedy", "String Matching"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given two strings, `str1` of length `n` and `str2` of length `m`.\n\n"
            "A string `word` of length `n + m - 1` is defined to be **generated** by `str1` and `str2` if for every index `0 <= i <= n - 1`:\n"
            "- If `str1[i] == 'T'`, the substring of `word` starting at `i` of length `m` equals `str2`.\n"
            "- If `str1[i] == 'F'`, the substring of `word` starting at `i` of length `m` does **not** equal `str2`.\n\n"
            "Return the **lexicographically smallest** string that can be generated by `str1` and `str2`. If no string can be generated, return `\"\"`.\n\n"
            "### Constraints\n"
            "- `1 <= n == str1.length <= 10^4`, `1 <= m == str2.length <= 500`\n"
            "- `str1` consists only of `'T'` or `'F'`.\n"
            "- `str2` consists only of lowercase English letters."
        ),
        "function_name": "generateString",
        "params": [{"name": "str1", "type": "string"}, {"name": "str2", "type": "string"}],
        "return_type": "string",
        "comparison_mode": "exact",
        "constraints": ["1 <= str1.length <= 10^4", "1 <= str2.length <= 500"],
        "hints": ["Lock all 'T' positions first, fill unassigned slots with 'a', then break accidental 'F' matches at the rightmost non-fixed slot using 'b'."],
        "acceptance_rate": 34.8,
        "total_submissions": 18000,
        "display_order": 2151,
        "test_cases": make_cases(solve_3474, [
            ({"str1": "TFTF", "str2": "ab"}, True, "Placing \"ab\" at indices 0 and 2 creates \"ababa\"."),
            ({"str1": "TFTF", "str2": "abc"}, True, "Overlapping 'T' constraints require conflicting characters."),
            ({"str1": "F", "str2": "d"}, False),
            ({"str1": "F", "str2": "a"}, False),
            ({"str1": "T", "str2": "xyz"}, False),
            ({"str1": "FFF", "str2": "aa"}, False),
            ({"str1": "TTFT", "str2": "aba"}, False),
            ({"str1": "FTF", "str2": "a"}, False),
            ({"str1": "TFFFT", "str2": "ab"}, False),
            ({"str1": "FFFF", "str2": "aaa"}, False),
        ]),
    },
    {
        "slug": "longest-common-prefix-of-k-strings-after-removal",
        "title": "Longest Common Prefix of K Strings After Removal",
        "difficulty": "hard",
        "tags": ["Array", "String", "Trie"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an array of strings `words` and an integer `k`.\n\n"
            "Your task is to find, for each index `i` in the range `[0, words.length - 1]`, the **length** of the **longest common prefix** among any `k` strings (selected at **distinct** indices) from the remaining array after removing the `i`-th element.\n\n"
            "Return an array `answer`, where `answer[i]` is the answer for the `i`-th element. If there are fewer than `k` remaining strings, `answer[i]` is `0`.\n\n"
            "### Constraints\n"
            "- `1 <= k <= words.length <= 10^5`\n"
            "- `1 <= words[i].length <= 10^4`, total length <= `10^5`"
        ),
        "function_name": "longestCommonPrefix",
        "params": [{"name": "words", "type": "string[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= k <= words.length <= 10^5", "Sum of words[i].length <= 10^5"],
        "hints": ["Build a Trie counting prefixes: nodes with count >= k + 1 survive any single removal; handle nodes with count == k."],
        "acceptance_rate": 36.2,
        "total_submissions": 16000,
        "display_order": 2152,
        "test_cases": make_cases(solve_3485, [
            ({"words": ["jump", "run", "run", "jump", "run"], "k": 2}, True, "Removing a \"jump\" leaves \"run\" (length 3); removing a \"run\" leaves \"jump\" (length 4)."),
            ({"words": ["dog", "racer", "car"], "k": 2}, True, "No two strings share a non-empty prefix."),
            ({"words": ["a"], "k": 1}, False),
            ({"words": ["apple", "app", "application", "apt"], "k": 2}, False),
            ({"words": ["abc", "abc", "abc"], "k": 2}, False),
            ({"words": ["prefix", "preface", "prepare", "present"], "k": 3}, False),
            ({"words": ["hello", "world", "help", "word", "hero"], "k": 2}, False),
            ({"words": ["aaaa", "aaab", "aabb", "abbb"], "k": 2}, False),
            ({"words": ["code", "coder", "coding", "test", "testing"], "k": 2}, False),
            ({"words": ["x", "xy", "xyz", "xyzw"], "k": 3}, False),
        ]),
    },
    {
        "slug": "count-beautiful-numbers",
        "title": "Count Beautiful Numbers",
        "difficulty": "hard",
        "tags": ["Math", "Dynamic Programming"],
        "companies": ["Google"],
        "description": (
            "You are given two positive integers, `l` and `r`. A positive integer is called **beautiful** if the **product** of its digits is divisible by the **sum** of its digits.\n\n"
            "Return the count of **beautiful** numbers between `l` and `r`, inclusive.\n\n"
            "### Constraints\n"
            "- `1 <= l <= r < 10^9`"
        ),
        "function_name": "beautifulNumbers",
        "params": [{"name": "l", "type": "integer"}, {"name": "r", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= l <= r < 10^9"],
        "hints": ["Digit DP memoizing (pos, sum, prod, tight, started, has_zero); any number containing 0 has product 0 and is automatically beautiful."],
        "acceptance_rate": 29.4,
        "total_submissions": 11000,
        "display_order": 2153,
        "test_cases": make_cases(solve_3490, [
            ({"l": 10, "r": 20}, True, "Only 10 and 20 have digit product divisible by digit sum in [10, 20]."),
            ({"l": 1, "r": 15}, True, "All single-digit numbers 1..9 and 10 qualify."),
            ({"l": 21, "r": 30}, False),
            ({"l": 100, "r": 150}, False),
            ({"l": 1, "r": 1}, False),
            ({"l": 500, "r": 1000}, False),
            ({"l": 1000, "r": 5000}, False),
            ({"l": 1234, "r": 9876}, False),
            ({"l": 100000, "r": 500000}, False),
            ({"l": 1, "r": 10000000}, False),
        ]),
    },
    {
        "slug": "longest-palindrome-after-substring-concatenation-i",
        "title": "Longest Palindrome After Substring Concatenation I",
        "difficulty": "medium",
        "tags": ["Two Pointers", "String", "Dynamic Programming"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given two strings, `s` and `t`.\n\n"
            "You can create a new string by selecting a substring from `s` (possibly empty) and a substring from `t` (possibly empty), then concatenating them **in order**.\n\n"
            "Return the length of the **longest** palindrome that can be formed this way.\n\n"
            "### Constraints\n"
            "- `1 <= s.length, t.length <= 30`\n"
            "- `s` and `t` consist of lowercase English letters."
        ),
        "function_name": "longestPalindrome",
        "params": [{"name": "s", "type": "string"}, {"name": "t", "type": "string"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length, t.length <= 30", "s and t consist of lowercase letters"],
        "hints": ["Reverse t and match longest common prefix with s, then extend by the longest palindrome in either remaining side."],
        "acceptance_rate": 47.6,
        "total_submissions": 31000,
        "display_order": 2154,
        "test_cases": make_cases(solve_pal_concat, [
            ({"s": "a", "t": "a"}, True, "Concatenating \"a\" + \"a\" produces \"aa\"."),
            ({"s": "abc", "t": "def"}, True, "No matching characters across s and t, so max palindrome length is 1."),
            ({"s": "b", "t": "aaaa"}, False),
            ({"s": "abcde", "t": "ecdba"}, False),
            ({"s": "race", "t": "car"}, False),
            ({"s": "abacaba", "t": "xyz"}, False),
            ({"s": "madam", "t": "imadam"}, False),
            ({"s": "xab", "t": "bay"}, False),
            ({"s": "noon", "t": "noon"}, False),
            ({"s": "abcc", "t": "ba"}, False),
        ]),
    },
    {
        "slug": "longest-palindrome-after-substring-concatenation-ii",
        "title": "Longest Palindrome After Substring Concatenation II",
        "difficulty": "hard",
        "tags": ["String", "Dynamic Programming"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given two strings, `s` and `t`.\n\n"
            "You can create a new string by selecting a substring from `s` (possibly empty) and a substring from `t` (possibly empty), then concatenating them **in order**.\n\n"
            "Return the length of the **longest** palindrome that can be formed this way.\n\n"
            "*(Large-constraints version requiring O(|s| * |t| + |s|^2 + |t|^2) DP.)*\n\n"
            "### Constraints\n"
            "- `1 <= s.length, t.length <= 1000`\n"
            "- `s` and `t` consist of lowercase English letters."
        ),
        "function_name": "longestPalindrome",
        "params": [{"name": "s", "type": "string"}, {"name": "t", "type": "string"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length, t.length <= 1000", "s and t consist of lowercase letters"],
        "hints": ["Precompute longest palindrome starting at each index in s and reversed(t), plus LCP table between s and reversed(t)."],
        "acceptance_rate": 31.8,
        "total_submissions": 15000,
        "display_order": 2155,
        "test_cases": make_cases(solve_pal_concat, [
            ({"s": "abcde", "t": "ecdba"}, True, "Combine \"abc\" from s and \"ba\" from t into \"abcba\" of length 5."),
            ({"s": "b", "t": "aaaa"}, True, "Taking the whole t gives palindrome \"aaaa\" of length 4."),
            ({"s": "abcdef", "t": "fedcba"}, False),
            ({"s": "abacdfgdcaba", "t": "abacaba"}, False),
            ({"s": "xyzabcba", "t": "zyx"}, False),
            ({"s": "banana", "t": "ananab"}, False),
            ({"s": "level", "t": "noon"}, False),
            ({"s": "aaaaaa", "t": "bbbbbb"}, False),
            ({"s": "pqrst", "t": "tsrqp"}, False),
            ({"s": "forgeeksskeeg", "t": "rof"}, False),
        ]),
    },
]
