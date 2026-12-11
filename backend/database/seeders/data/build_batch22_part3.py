"""Batch 22 Part 3: Display orders 2156-2180 (25 authentic LeetCode DSA problems)."""

from collections import Counter, defaultdict, deque
from functools import lru_cache
from bisect import bisect_left, bisect_right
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

def solve_3517(s):
    n = len(s)
    half = sorted(s[:n // 2])
    mid = s[n // 2] if n % 2 == 1 else ""
    left = "".join(half)
    return left + mid + left[::-1]


def solve_3518(s, k):
    n = len(s)
    mid = s[n // 2] if n % 2 == 1 else ""
    cnt = [0] * 26
    for ch in s[:n // 2]:
        cnt[ord(ch) - 97] += 1
    half_len = n // 2

    def multinomial(counts, total):
        res = 1
        rem = total
        for c in counts:
            if c > 0:
                res *= math.comb(rem, c)
                rem -= c
                if res > k:
                    return k + 1
        return res

    if multinomial(cnt, half_len) < k:
        return ""

    rem_k = k
    left_chars = []
    for pos in range(half_len):
        for c in range(26):
            if cnt[c] == 0:
                continue
            cnt[c] -= 1
            ways = multinomial(cnt, half_len - 1 - pos)
            if ways >= rem_k:
                left_chars.append(chr(97 + c))
                break
            rem_k -= ways
            cnt[c] += 1
    left = "".join(left_chars)
    return left + mid + left[::-1]


def solve_3519(l, r, b):
    MOD = 10**9 + 7

    def to_base_digits(num_int):
        if num_int == 0:
            return [0]
        ds = []
        while num_int > 0:
            ds.append(num_int % b)
            num_int //= b
        return ds[::-1]

    def count_le(num_int):
        if num_int < 0:
            return 0
        digits = to_base_digits(num_int)
        m = len(digits)

        @lru_cache(None)
        def dp(pos, prev, tight):
            if pos == m:
                return 1
            limit = digits[pos] if tight else b - 1
            res = 0
            for d in range(prev, limit + 1):
                res = (res + dp(pos + 1, d, tight and d == limit)) % MOD
            return res

        return dp(0, 0, True)

    return (count_le(int(r)) - count_le(int(l) - 1)) % MOD


def solve_3545(s, k):
    freqs = sorted(Counter(s).values())
    if len(freqs) <= k:
        return 0
    return sum(freqs[:len(freqs) - k])


def solve_464(maxChoosableInteger, desiredTotal):
    if desiredTotal <= 0:
        return True
    if maxChoosableInteger * (maxChoosableInteger + 1) // 2 < desiredTotal:
        return False

    @lru_cache(None)
    def can_win(mask, rem):
        for x in range(1, maxChoosableInteger + 1):
            bit = 1 << (x - 1)
            if mask & bit:
                continue
            if x >= rem or not can_win(mask | bit, rem - x):
                return True
        return False

    return can_win(0, desiredTotal)


def solve_546(boxes):
    @lru_cache(None)
    def dp(l, r, k):
        if l > r:
            return 0
        while r > l and boxes[r] == boxes[r - 1]:
            r -= 1
            k += 1
        res = dp(l, r - 1, 0) + (k + 1) * (k + 1)
        for i in range(l, r):
            if boxes[i] == boxes[r]:
                res = max(res, dp(l, i, k + 1) + dp(i + 1, r - 1, 0))
        return res

    return dp(0, len(boxes) - 1, 0)


def solve_668(m, n, k):
    lo, hi = 1, m * n
    while lo < hi:
        mid = (lo + hi) // 2
        cnt = sum(min(mid // i, n) for i in range(1, m + 1))
        if cnt >= k:
            hi = mid
        else:
            lo = mid + 1
    return lo


def solve_1681(nums, k):
    n = len(nums)
    g = n // k
    if g == 1:
        return 0
    if any(c > k for c in Counter(nums).values()):
        return -1

    valid = {}
    for mask in range(1, 1 << n):
        if mask.bit_count() == g:
            vals = [nums[i] for i in range(n) if (mask >> i) & 1]
            if len(set(vals)) == g:
                valid[mask] = max(vals) - min(vals)

    INF = 10**9
    full = (1 << n) - 1
    dp = [INF] * (1 << n)
    dp[0] = 0
    for mask in range(full):
        if dp[mask] == INF:
            continue
        rem = full ^ mask
        first = rem & -rem
        # Enumerate subsets of rem containing lowest unset bit 'first'
        sub = rem
        while sub:
            if (sub & first) and sub in valid:
                nm = mask | sub
                cand = dp[mask] + valid[sub]
                if cand < dp[nm]:
                    dp[nm] = cand
            sub = (sub - 1) & rem
    return dp[full] if dp[full] < INF else -1


def solve_1723(jobs, k):
    jobs = sorted(jobs, reverse=True)
    n = len(jobs)

    def can(limit):
        loads = [0] * k

        def dfs(idx):
            if idx == n:
                return True
            w = jobs[idx]
            for j in range(k):
                if loads[j] + w <= limit:
                    loads[j] += w
                    if dfs(idx + 1):
                        return True
                    loads[j] -= w
                if loads[j] == 0:
                    break
            return False

        return dfs(0)

    lo, hi = jobs[0], sum(jobs)
    while lo < hi:
        mid = (lo + hi) // 2
        if can(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo


def solve_1879(nums1, nums2):
    n = len(nums1)
    INF = 10**18
    dp = [INF] * (1 << n)
    dp[0] = 0
    for mask in range(1, 1 << n):
        i = mask.bit_count() - 1
        for j in range(n):
            if (mask >> j) & 1:
                dp[mask] = min(dp[mask], dp[mask ^ (1 << j)] + (nums1[i] ^ nums2[j]))
    return dp[(1 << n) - 1]


def solve_1964(obstacles):
    tails = []
    ans = []
    for h in obstacles:
        idx = bisect_right(tails, h)
        if idx == len(tails):
            tails.append(h)
        else:
            tails[idx] = h
        ans.append(idx + 1)
    return ans


def solve_2354(nums, k):
    cnt = Counter(x.bit_count() for x in set(nums))
    ans = 0
    for b1, c1 in cnt.items():
        for b2, c2 in cnt.items():
            if b1 + b2 >= k:
                ans += c1 * c2
    return ans


def solve_2400(startPos, endPos, k):
    MOD = 10**9 + 7
    d = abs(endPos - startPos)
    if d > k or (k - d) % 2 != 0:
        return 0
    return math.comb(k, (k + d) // 2) % MOD


def solve_2407(nums, k):
    mx = max(nums)
    size = 1
    while size <= mx:
        size <<= 1
    tree = [0] * (2 * size)

    def update(idx, val):
        p = size + idx
        if val > tree[p]:
            tree[p] = val
            p >>= 1
            while p:
                tree[p] = max(tree[2 * p], tree[2 * p + 1])
                p >>= 1

    def query(l, r):
        if l > r:
            return 0
        res = 0
        l += size
        r += size + 1
        while l < r:
            if l & 1:
                if tree[l] > res:
                    res = tree[l]
                l += 1
            if r & 1:
                r -= 1
                if tree[r] > res:
                    res = tree[r]
            l >>= 1
            r >>= 1
        return res

    ans = 0
    for x in nums:
        best = query(max(1, x - k), x - 1) + 1
        update(x, best)
        if best > ans:
            ans = best
    return ans


def solve_3363(fruits):
    n = len(fruits)
    diag = sum(fruits[i][i] for i in range(n))
    NEG = -(10**15)

    # Bottom-left child: starts at (n-1, 0), moves (i-1, j+1), (i, j+1), (i+1, j+1) strictly i > j before last step
    prev = [NEG] * n
    prev[n - 1] = fruits[n - 1][0]
    for c in range(1, n - 1):
        cur = [NEG] * n
        for r in range(c + 1, n):
            best = max(prev[r - 1], prev[r], prev[r + 1] if r + 1 < n else NEG)
            if best > NEG // 2:
                cur[r] = best + fruits[r][c]
        prev = cur
    bl = prev[n - 1]

    # Top-right child: starts at (0, n-1), symmetric rows->cols
    prev = [NEG] * n
    prev[n - 1] = fruits[0][n - 1]
    for r in range(1, n - 1):
        cur = [NEG] * n
        for c in range(r + 1, n):
            best = max(prev[c - 1], prev[c], prev[c + 1] if c + 1 < n else NEG)
            if best > NEG // 2:
                cur[c] = best + fruits[r][c]
        prev = cur
    tr = prev[n - 1]

    return diag + bl + tr


def solve_1730(grid):
    R, C = len(grid), len(grid[0])
    q = deque()
    vis = [[False] * C for _ in range(R)]
    for r in range(R):
        for c in range(C):
            if grid[r][c] == "*":
                q.append((r, c, 0))
                vis[r][c] = True
                break
    while q:
        r, c, d = q.popleft()
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < R and 0 <= nc < C and not vis[nr][nc] and grid[nr][nc] != "X":
                if grid[nr][nc] == "#":
                    return d + 1
                vis[nr][nc] = True
                q.append((nr, nc, d + 1))
    return -1


def solve_1926(maze, entrance):
    R, C = len(maze), len(maze[0])
    sr, sc = entrance
    q = deque([(sr, sc, 0)])
    vis = [[False] * C for _ in range(R)]
    vis[sr][sc] = True
    while q:
        r, c, d = q.popleft()
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < R and 0 <= nc < C and not vis[nr][nc] and maze[nr][nc] == ".":
                if nr == 0 or nr == R - 1 or nc == 0 or nc == C - 1:
                    return d + 1
                vis[nr][nc] = True
                q.append((nr, nc, d + 1))
    return -1


def solve_1820(grid):
    m, n = len(grid), len(grid[0])
    match_girl = [-1] * n

    def dfs(boy, seen):
        for girl in range(n):
            if grid[boy][girl] == 1 and not seen[girl]:
                seen[girl] = True
                if match_girl[girl] == -1 or dfs(match_girl[girl], seen):
                    match_girl[girl] = boy
                    return True
        return False

    ans = 0
    for boy in range(m):
        if dfs(boy, [False] * n):
            ans += 1
    return ans


def solve_1923(n, paths):
    B1, M1 = 100003, (1 << 61) - 1
    B2, M2 = 100007, 10**9 + 9

    def check(L):
        if L == 0:
            return True
        common = None
        for path in paths:
            m = len(path)
            if m < L:
                return False
            p1 = pow(B1, L, M1)
            p2 = pow(B2, L, M2)
            h1 = h2 = 0
            for i in range(L):
                v = path[i] + 1
                h1 = (h1 * B1 + v) % M1
                h2 = (h2 * B2 + v) % M2
            cur = {(h1, h2)}
            for i in range(L, m):
                out_v = path[i - L] + 1
                in_v = path[i] + 1
                h1 = (h1 * B1 - out_v * p1 + in_v) % M1
                h2 = (h2 * B2 - out_v * p2 + in_v) % M2
                cur.add((h1, h2))
            common = cur if common is None else (common & cur)
            if not common:
                return False
        return True

    lo, hi = 0, min(len(p) for p in paths)
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if check(mid):
            lo = mid
        else:
            hi = mid - 1
    return lo


def solve_3288(coordinates, k):
    tx, ty = coordinates[k]
    left = [(x, y) for x, y in coordinates if x < tx and y < ty]
    right = [(x, y) for x, y in coordinates if x > tx and y > ty]

    def lis(pts):
        pts.sort(key=lambda p: (p[0], -p[1]))
        tails = []
        for _, y in pts:
            idx = bisect_left(tails, y)
            if idx == len(tails):
                tails.append(y)
            else:
                tails[idx] = y
        return len(tails)

    return lis(left) + 1 + lis(right)


def solve_3453(squares):
    total = sum(l * l for _, _, l in squares)
    half = total / 2.0
    lo = min(y for _, y, _ in squares) * 1.0
    hi = max(y + l for _, y, l in squares) * 1.0
    for _ in range(90):
        mid = (lo + hi) / 2.0
        below = 0.0
        for _, y, l in squares:
            if y < mid:
                below += l * min(l, mid - y)
        if below >= half:
            hi = mid
        else:
            lo = mid
    return round(hi, 6)


def solve_3454(squares):
    xs = sorted({x for x, _, l in squares for x in (x, x + l)})
    x_idx = {x: i for i, x in enumerate(xs)}
    m = len(xs) - 1
    # Segment tree over [0..m-1] x intervals
    cnt = [0] * (4 * max(1, m))
    covered = [0] * (4 * max(1, m))

    def update(node, l, r, ql, qr, delta):
        if ql <= l and r <= qr:
            cnt[node] += delta
        else:
            mid = (l + r) // 2
            if ql < mid:
                update(2 * node, l, mid, ql, qr, delta)
            if qr > mid:
                update(2 * node + 1, mid, r, ql, qr, delta)
        if cnt[node] > 0:
            covered[node] = xs[r] - xs[l]
        elif l + 1 == r:
            covered[node] = 0
        else:
            covered[node] = covered[2 * node] + covered[2 * node + 1]

    events = []
    for x, y, l in squares:
        events.append((y, 1, x, x + l))
        events.append((y + l, -1, x, x + l))
    events.sort()

    strips = []
    prev_y = events[0][0]
    i = 0
    total_area = 0
    while i < len(events):
        y = events[i][0]
        if y > prev_y:
            w = covered[1]
            area = w * (y - prev_y)
            strips.append((prev_y, y, w, area))
            total_area += area
            prev_y = y
        while i < len(events) and events[i][0] == y:
            _, d, x1, x2 = events[i]
            update(1, 0, m, x_idx[x1], x_idx[x2], d)
            i += 1

    half = total_area / 2.0
    acc = 0.0
    for y0, y1, w, area in strips:
        if acc + area >= half:
            if w == 0:
                return float(y0)
            return round(y0 + (half - acc) / w, 6)
        acc += area
    return round(float(prev_y), 6)


def solve_3367(edges, k):
    n = len(edges) + 1
    adj = [[] for _ in range(n)]
    for u, v, w in edges:
        adj[u].append((v, w))
        adj[v].append((u, w))

    parent = [-1] * n
    parent_w = [0] * n
    order = []
    q = deque([0])
    vis = [False] * n
    vis[0] = True
    while q:
        u = q.popleft()
        order.append(u)
        for v, w in adj[u]:
            if not vis[v]:
                vis[v] = True
                parent[v] = u
                parent_w[v] = w
                q.append(v)

    dp0 = [0] * n
    dp1 = [0] * n
    for u in reversed(order):
        base = 0
        gains = []
        for v, w in adj[u]:
            if v == parent[u]:
                continue
            base += dp0[v]
            g = w + dp1[v] - dp0[v]
            if g > 0:
                gains.append(g)
        gains.sort(reverse=True)
        dp0[u] = base + sum(gains[:k])
        dp1[u] = base + sum(gains[:max(0, k - 1)])
    return dp0[0]


def solve_3459(grid):
    R, C = len(grid), len(grid[0])
    DIRS = [(-1, 1), (1, 1), (1, -1), (-1, -1)]

    @lru_cache(None)
    def dfs(r, c, d, turned, target):
        dr, dc = DIRS[d]
        nr, nc = r + dr, c + dc
        best = 0
        if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == target:
            best = max(best, 1 + dfs(nr, nc, d, turned, 2 - target))
        if turned == 0:
            nd = (d + 1) % 4
            ndr, ndc = DIRS[nd]
            tr, tc = r + ndr, c + ndc
            if 0 <= tr < R and 0 <= tc < C and grid[tr][tc] == target:
                best = max(best, 1 + dfs(tr, tc, nd, 1, 2 - target))
        return best

    ans = 0
    for r in range(R):
        for c in range(C):
            if grid[r][c] == 1:
                for d in range(4):
                    ans = max(ans, 1 + dfs(r, c, d, 0, 2))
    dfs.cache_clear()
    return ans


def solve_3373(edges1, edges2):
    def color_counts(edges):
        n = len(edges) + 1
        adj = [[] for _ in range(n)]
        for u, v in edges:
            adj[u].append(v)
            adj[v].append(u)
        col = [-1] * n
        col[0] = 0
        q = deque([0])
        while q:
            u = q.popleft()
            for v in adj[u]:
                if col[v] == -1:
                    col[v] = 1 - col[u]
                    q.append(v)
        c0 = col.count(0)
        c1 = n - c0
        return col, c0, c1

    col1, c1_0, c1_1 = color_counts(edges1)
    _, c2_0, c2_1 = color_counts(edges2)
    best2 = max(c2_0, c2_1)
    return [(c1_0 if col1[i] == 0 else c1_1) + best2 for i in range(len(edges1) + 1)]


assert solve_3518("abba", 2) == "baab"
assert solve_3518("aa", 2) == ""
assert solve_3519("23", "28", 8) == 3
assert solve_3519("2", "7", 2) == 2
assert solve_546([1, 3, 2, 2, 2, 3, 4, 3, 1]) == 23
assert solve_1681([6, 3, 8, 1, 3, 1, 2, 2], 4) == 6
assert solve_3363([[1, 2, 3, 4], [5, 6, 8, 7], [9, 10, 11, 12], [13, 14, 15, 16]]) == 100
assert solve_1820([[1, 1, 1], [1, 0, 1], [0, 0, 1]]) == 3
assert solve_1923(5, [[0, 1, 2, 3, 4], [2, 3, 4], [4, 0, 1, 2, 3]]) == 2
assert solve_3288([[3, 1], [2, 2], [4, 1], [0, 0], [5, 3]], 1) == 3
assert solve_3288([[2, 1], [7, 0], [5, 6]], 2) == 2
assert abs(solve_3453([[0, 0, 1], [2, 2, 1]]) - 1.0) < 1e-5
assert abs(solve_3454([[0, 0, 2], [1, 1, 1]]) - 1.0) < 1e-5
assert solve_3367([[0, 1, 4], [0, 2, 2], [2, 3, 12], [2, 4, 6]], 2) == 22
assert solve_3367([[0, 1, 5], [1, 2, 10], [0, 3, 15], [3, 4, 20], [3, 5, 5], [0, 6, 10]], 3) == 65
assert solve_3459([[2, 2, 1, 2, 2], [2, 0, 2, 2, 0], [2, 0, 1, 1, 0], [1, 0, 2, 2, 2], [2, 0, 0, 2, 2]]) == 5
assert solve_3373([[0, 1], [0, 2], [2, 3], [2, 4]], [[0, 1], [0, 2], [0, 3], [2, 7], [1, 4], [4, 5], [4, 6]]) == [8, 7, 7, 8, 8]


PROBLEMS_PART3 = [
    {
        "slug": "smallest-palindromic-rearrangement-i",
        "title": "Smallest Palindromic Rearrangement I",
        "difficulty": "medium",
        "tags": ["String", "Sorting", "Counting Sort"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given a **palindromic** string `s`.\n\n"
            "Return the **lexicographically smallest** palindromic permutation of `s`.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 10^5`\n"
            "- `s` consists of lowercase English letters.\n"
            "- `s` is guaranteed to be palindromic."
        ),
        "function_name": "smallestPalindrome",
        "params": [{"name": "s", "type": "string"}],
        "return_type": "string",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 10^5", "s is a valid palindrome of lowercase letters"],
        "hints": ["Sort the first floor(n / 2) characters ascending and mirror them around any middle character."],
        "acceptance_rate": 61.3,
        "total_submissions": 42000,
        "display_order": 2156,
        "test_cases": make_cases(solve_3517, [
            ({"s": "z"}, True, "Single character palindrome remains unchanged."),
            ({"s": "babab"}, True, "Sorting the half \"ba\" yields \"abbba\"."),
            ({"s": "daccad"}, False),
            ({"s": "racecar"}, False),
            ({"s": "abcba"}, False),
            ({"s": "zzzbbzzz"}, False),
            ({"s": "madam"}, False),
            ({"s": "cbabc"}, False),
            ({"s": "noon"}, False),
            ({"s": "xyzzyx"}, False),
        ]),
    },
    {
        "slug": "smallest-palindromic-rearrangement-ii",
        "title": "Smallest Palindromic Rearrangement II",
        "difficulty": "hard",
        "tags": ["Math", "String", "Combinatorics"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given a **palindromic** string `s` and an integer `k`.\n\n"
            "Return the `k`-th **lexicographically smallest** palindromic permutation of `s`. If there are fewer than `k` distinct palindromic permutations, return an empty string `\"\"`.\n\n"
            "*(Different rearrangements yielding the same palindrome string count once.)*\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 10^4`\n"
            "- `s` is guaranteed to be palindromic.\n"
            "- `1 <= k <= 10^6`"
        ),
        "function_name": "smallestPalindrome",
        "params": [{"name": "s", "type": "string"}, {"name": "k", "type": "integer"}],
        "return_type": "string",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 10^4", "1 <= k <= 10^6"],
        "hints": ["Fix characters position by position in the first half by counting remaining multinomial permutations capped at k."],
        "acceptance_rate": 29.1,
        "total_submissions": 15000,
        "display_order": 2157,
        "test_cases": make_cases(solve_3518, [
            ({"s": "abba", "k": 2}, True, "Distinct palindromes are \"abba\" and \"baab\"; 2nd is \"baab\"."),
            ({"s": "aa", "k": 2}, True, "Only 1 distinct palindrome exists."),
            ({"s": "bacab", "k": 1}, False),
            ({"s": "bacab", "k": 2}, False),
            ({"s": "aabbccbbaa", "k": 5}, False),
            ({"s": "aabbccbbaa", "k": 30}, False),
            ({"s": "abcddcba", "k": 12}, False),
            ({"s": "abcddcba", "k": 25}, False),
            ({"s": "z", "k": 1}, False),
            ({"s": "xyzzzyx", "k": 4}, False),
        ]),
    },
    {
        "slug": "count-numbers-with-non-decreasing-digits",
        "title": "Count Numbers with Non-Decreasing Digits",
        "difficulty": "hard",
        "tags": ["Math", "String", "Dynamic Programming"],
        "companies": ["Google"],
        "description": (
            "You are given two integers `l` and `r`, as strings, and an integer `b`. Return the count of integers in the inclusive range `[l, r]` whose digits are in **non-decreasing order** when represented in base `b`.\n\n"
            "An integer has non-decreasing digits if, read from left to right, each digit is greater than or equal to the previous one. Return the result modulo `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= l <= r < 10^100`\n"
            "- `2 <= b <= 10`"
        ),
        "function_name": "countNumbers",
        "params": [{"name": "l", "type": "string"}, {"name": "r", "type": "string"}, {"name": "b", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= l <= r < 10^100", "2 <= b <= 10"],
        "hints": ["Convert l - 1 and r to base-b digit arrays and apply Digit DP enforcing d >= prev_digit."],
        "acceptance_rate": 38.6,
        "total_submissions": 13000,
        "display_order": 2158,
        "test_cases": make_cases(solve_3519, [
            ({"l": "23", "r": "28", "b": 8}, True, "In base 8, 27, 33, and 34 have non-decreasing digits."),
            ({"l": "2", "r": "7", "b": 2}, True, "In base 2, 11 (3) and 111 (7) are non-decreasing."),
            ({"l": "1", "r": "100", "b": 10}, False),
            ({"l": "10", "r": "50", "b": 5}, False),
            ({"l": "1", "r": "1000", "b": 3}, False),
            ({"l": "500", "r": "99999", "b": 7}, False),
            ({"l": "1", "r": "1000000000000", "b": 10}, False),
            ({"l": "123456789", "r": "9876543210", "b": 9}, False),
            ({"l": "100", "r": "200", "b": 2}, False),
            ({"l": "123", "r": "456", "b": 6}, False),
        ]),
    },
    {
        "slug": "minimum-deletions-for-at-most-k-distinct-characters",
        "title": "Minimum Deletions for At Most K Distinct Characters",
        "difficulty": "easy",
        "tags": ["Hash Table", "String", "Greedy", "Sorting"],
        "companies": ["Amazon", "Microsoft"],
        "description": (
            "You are given a string `s` consisting of lowercase English letters, and an integer `k`.\n\n"
            "Your task is to delete some (possibly none) of the characters in the string so that the number of **distinct** characters in the resulting string is **at most** `k`.\n\n"
            "Return the **minimum** number of deletions required to achieve this.\n\n"
            "### Constraints\n"
            "- `1 <= s.length <= 16`\n"
            "- `1 <= k <= 16`\n"
            "- `s` consists only of lowercase English letters."
        ),
        "function_name": "minDeletion",
        "params": [{"name": "s", "type": "string"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= s.length <= 16", "1 <= k <= 16"],
        "hints": ["Count character frequencies, sort them ascending, and delete the least frequent characters until at most k remain."],
        "acceptance_rate": 79.4,
        "total_submissions": 44000,
        "display_order": 2159,
        "test_cases": make_cases(solve_3545, [
            ({"s": "abc", "k": 2}, True, "Deleting any 1 character leaves 2 distinct characters."),
            ({"s": "aabb", "k": 2}, True, "Already has only 2 distinct characters."),
            ({"s": "yyyzz", "k": 1}, False),
            ({"s": "aabcc", "k": 2}, False),
            ({"s": "abcdefgh", "k": 3}, False),
            ({"s": "zzzz", "k": 1}, False),
            ({"s": "abababcc", "k": 1}, False),
            ({"s": "aaabbcdddeee", "k": 2}, False),
            ({"s": "x", "k": 1}, False),
            ({"s": "pqrpqrssstt", "k": 3}, False),
        ]),
    },
    {
        "slug": "can-i-win",
        "title": "Can I Win",
        "difficulty": "medium",
        "tags": ["Math", "Dynamic Programming", "Bit Manipulation", "Game Theory"],
        "companies": ["Google", "LinkedIn", "Amazon"],
        "description": (
            "In the \"100 game\" two players take turns adding, to a running total, any integer from `1` to `10`. The player who first causes the running total to **reach or exceed** `100` wins.\n\n"
            "What if we change the game so that players **cannot** re-use integers?\n\n"
            "Given two integers `maxChoosableInteger` and `desiredTotal`, return `true` if the first player to move can force a win, assuming both players play **optimally**. Otherwise, return `false`.\n\n"
            "### Constraints\n"
            "- `1 <= maxChoosableInteger <= 20`\n"
            "- `0 <= desiredTotal <= 300`"
        ),
        "function_name": "canIWin",
        "params": [{"name": "maxChoosableInteger", "type": "integer"}, {"name": "desiredTotal", "type": "integer"}],
        "return_type": "boolean",
        "comparison_mode": "exact",
        "constraints": ["1 <= maxChoosableInteger <= 20", "0 <= desiredTotal <= 300"],
        "hints": ["Memoize game state solely by the bitmask of chosen integers since remaining total is uniquely determined by the mask."],
        "acceptance_rate": 30.2,
        "total_submissions": 185000,
        "display_order": 2160,
        "test_cases": make_cases(solve_464, [
            ({"maxChoosableInteger": 10, "desiredTotal": 11}, True, "Whatever the first player picks, the second player can reach >= 11."),
            ({"maxChoosableInteger": 10, "desiredTotal": 0}, True, "Total 0 is already reached before any move."),
            ({"maxChoosableInteger": 10, "desiredTotal": 1}, False),
            ({"maxChoosableInteger": 4, "desiredTotal": 6}, False),
            ({"maxChoosableInteger": 5, "desiredTotal": 16}, False),
            ({"maxChoosableInteger": 5, "desiredTotal": 15}, False),
            ({"maxChoosableInteger": 7, "desiredTotal": 16}, False),
            ({"maxChoosableInteger": 10, "desiredTotal": 40}, False),
            ({"maxChoosableInteger": 8, "desiredTotal": 17}, False),
            ({"maxChoosableInteger": 6, "desiredTotal": 12}, False),
        ]),
    },
    {
        "slug": "remove-boxes",
        "title": "Remove Boxes",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Memoization"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given several `boxes` with different colors represented by different positive numbers.\n\n"
            "You may experience several rounds to remove boxes until there is no box left. Each time you can choose some continuous boxes with the same color (i.e., composed of `k` boxes, `k >= 1`), remove them and get `k * k` points.\n\n"
            "Return the maximum points you can get.\n\n"
            "### Constraints\n"
            "- `1 <= boxes.length <= 100`\n"
            "- `1 <= boxes[i] <= 100`"
        ),
        "function_name": "removeBoxes",
        "params": [{"name": "boxes", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= boxes.length <= 100", "1 <= boxes[i] <= 100"],
        "hints": ["Use 3D DP state dp(l, r, k) where k is the count of boxes matching boxes[r] trailing immediately after index r."],
        "acceptance_rate": 48.2,
        "total_submissions": 96000,
        "display_order": 2161,
        "test_cases": make_cases(solve_546, [
            ({"boxes": [1, 3, 2, 2, 2, 3, 4, 3, 1]}, True, "Grouping matching colors before merging outer 1s yields 23 points."),
            ({"boxes": [1, 1, 1]}, True, "Remove all three together for 3 * 3 = 9 points."),
            ({"boxes": [1]}, False),
            ({"boxes": [1, 2, 1, 2, 1]}, False),
            ({"boxes": [1, 2, 3, 4, 5]}, False),
            ({"boxes": [2, 2, 1, 2, 2, 3, 2, 2]}, False),
            ({"boxes": [3, 8, 8, 5, 8, 3, 9, 6, 6, 3]}, False),
            ({"boxes": [1, 1, 2, 1, 1, 2, 1, 1]}, False),
            ({"boxes": [4, 2, 4, 1, 4, 2, 4]}, False),
            ({"boxes": [5, 5, 6, 7, 6, 5, 5, 8, 5, 5]}, False),
        ]),
    },
    {
        "slug": "kth-smallest-number-in-multiplication-table",
        "title": "Kth Smallest Number in Multiplication Table",
        "difficulty": "hard",
        "tags": ["Math", "Binary Search"],
        "companies": ["Google", "Amazon"],
        "description": (
            "Nearly everyone has used the Multiplication Table. The multiplication table of size `m x n` is an integer matrix `mat` where `mat[i][j] == i * j` (**1-indexed**).\n\n"
            "Given three integers `m`, `n`, and `k`, return the `k`-th smallest element in the `m x n` multiplication table.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 3 * 10^4`\n"
            "- `1 <= k <= m * n`"
        ),
        "function_name": "findKthNumber",
        "params": [{"name": "m", "type": "integer"}, {"name": "n", "type": "integer"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 3 * 10^4", "1 <= k <= m * n"],
        "hints": ["Binary search candidate value x and count entries <= x by summing min(x // i, n) across rows 1..m."],
        "acceptance_rate": 52.3,
        "total_submissions": 150000,
        "display_order": 2162,
        "test_cases": make_cases(solve_668, [
            ({"m": 3, "n": 3, "k": 5}, True, "Sorted entries: [1, 2, 2, 3, 3, 4, 6, 6, 9]; 5th is 3."),
            ({"m": 2, "n": 3, "k": 6}, True, "The largest value in a 2x3 table is 6."),
            ({"m": 1, "n": 1, "k": 1}, False),
            ({"m": 1, "n": 10, "k": 7}, False),
            ({"m": 10, "n": 10, "k": 50}, False),
            ({"m": 45, "n": 12, "k": 471}, False),
            ({"m": 100, "n": 100, "k": 2500}, False),
            ({"m": 9895, "n": 28405, "k": 100787757}, False),
            ({"m": 500, "n": 300, "k": 75000}, False),
            ({"m": 30000, "n": 30000, "k": 450000000}, False),
        ]),
    },
    {
        "slug": "minimum-incompatibility",
        "title": "Minimum Incompatibility",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Bit Manipulation", "Bitmask"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an integer array `nums` and an integer `k`. You are asked to distribute this array into `k` subsets of **equal size** such that there are no two equal elements in the same subset.\n\n"
            "A subset's **incompatibility** is the difference between the maximum and minimum elements in that array.\n\n"
            "Return the **minimum possible sum of incompatibilities** of the `k` subsets after distributing the array optimally, or return `-1` if it is not possible.\n\n"
            "### Constraints\n"
            "- `1 <= k <= nums.length <= 16`, `nums.length` is divisible by `k`\n"
            "- `1 <= nums[i] <= nums.length`"
        ),
        "function_name": "minimumIncompatibility",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= k <= nums.length <= 16", "nums.length % k == 0"],
        "hints": ["Precompute valid subsets of size n/k with distinct values, then run bitmask DP extending by subsets that include the lowest unset bit."],
        "acceptance_rate": 39.5,
        "total_submissions": 36000,
        "display_order": 2163,
        "test_cases": make_cases(solve_1681, [
            ({"nums": [1, 2, 1, 4], "k": 2}, True, "Subsets [1, 2] (incomp 1) and [1, 4] (incomp 3) sum to 4."),
            ({"nums": [6, 3, 8, 1, 3, 1, 2, 2], "k": 4}, True, "Optimal 4 pairs achieve total incompatibility 6."),
            ({"nums": [5, 3, 3, 6, 3, 3], "k": 3}, False),
            ({"nums": [1, 2, 3, 4], "k": 4}, False),
            ({"nums": [1, 2, 3, 4], "k": 1}, False),
            ({"nums": [1, 1, 2, 2, 3, 3], "k": 2}, False),
            ({"nums": [1, 3, 4, 7, 5, 2, 3, 8], "k": 4}, False),
            ({"nums": [7, 3, 16, 15, 1, 13, 1, 2, 14, 5, 3, 10, 6, 2, 7, 15], "k": 8}, False),
            ({"nums": [2, 2, 2, 1, 3, 4], "k": 2}, False),
            ({"nums": [4, 1, 2, 3, 5, 6, 7, 8], "k": 2}, False),
        ]),
    },
    {
        "slug": "find-minimum-time-to-finish-all-jobs",
        "title": "Find Minimum Time to Finish All Jobs",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Backtracking", "Bitmask"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an integer array `jobs`, where `jobs[i]` is the amount of time it takes to complete the `i`-th job.\n\n"
            "There are `k` workers that you can assign jobs to. Each job should be assigned to **exactly** one worker. The **working time** of a worker is the sum of the time it takes to complete all jobs assigned to them. Your goal is to devise an optimal assignment such that the **maximum working time** of any worker is **minimized**.\n\n"
            "Return the **minimum** possible **maximum working time** of any assignment.\n\n"
            "### Constraints\n"
            "- `1 <= k <= jobs.length <= 12`\n"
            "- `1 <= jobs[i] <= 10^7`"
        ),
        "function_name": "minimumTimeRequired",
        "params": [{"name": "jobs", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= k <= jobs.length <= 12", "1 <= jobs[i] <= 10^7"],
        "hints": ["Sort jobs descending, binary search the target max workload, and prune empty-worker symmetry during backtracking."],
        "acceptance_rate": 43.8,
        "total_submissions": 98000,
        "display_order": 2164,
        "test_cases": make_cases(solve_1723, [
            ({"jobs": [3, 2, 3], "k": 3}, True, "Assign one job to each of the 3 workers for max load 3."),
            ({"jobs": [1, 2, 4, 7, 8], "k": 2}, True, "Split into {1, 2, 8} and {4, 7} both totaling 11."),
            ({"jobs": [5], "k": 1}, False),
            ({"jobs": [5, 5, 4, 4, 4], "k": 2}, False),
            ({"jobs": [10, 10, 10, 10], "k": 3}, False),
            ({"jobs": [9899456, 8291115, 9477657, 9288480, 5146275, 7697968, 8573153, 3582365], "k": 3}, False),
            ({"jobs": [1, 3, 5, 7, 9, 11, 13], "k": 4}, False),
            ({"jobs": [12, 8, 7, 5, 4, 3], "k": 3}, False),
            ({"jobs": [20, 15, 10, 8, 7, 6, 4], "k": 4}, False),
            ({"jobs": [100, 99, 98, 1, 2, 3], "k": 2}, False),
        ]),
    },
    {
        "slug": "minimum-xor-sum-of-two-arrays",
        "title": "Minimum XOR Sum of Two Arrays",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Bit Manipulation", "Bitmask"],
        "companies": ["Google", "Bloomberg"],
        "description": (
            "You are given two integer arrays `nums1` and `nums2` of length `n`.\n\n"
            "The **XOR sum** of the two integer arrays is `(nums1[0] XOR nums2[0]) + (nums1[1] XOR nums2[1]) + ... + (nums1[n - 1] XOR nums2[n - 1])`.\n\n"
            "Rearrange the elements of `nums2` such that the resulting **XOR sum** is **minimized**.\n\n"
            "Return the **XOR sum** after the rearrangement.\n\n"
            "### Constraints\n"
            "- `n == nums1.length == nums2.length`\n"
            "- `1 <= n <= 14`\n"
            "- `0 <= nums1[i], nums2[i] <= 10^7`"
        ),
        "function_name": "minimumXORSum",
        "params": [{"name": "nums1", "type": "integer[]"}, {"name": "nums2", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 14", "0 <= nums1[i], nums2[i] <= 10^7"],
        "hints": ["Bitmask DP where dp[mask] is the minimum cost pairing the first popcount(mask) elements of nums1 with mask's selected nums2 elements."],
        "acceptance_rate": 49.6,
        "total_submissions": 39000,
        "display_order": 2165,
        "test_cases": make_cases(solve_1879, [
            ({"nums1": [1, 2], "nums2": [2, 3]}, True, "Rearrange nums2 to [3, 2]: (1^3) + (2^2) = 2."),
            ({"nums1": [1, 0, 3], "nums2": [5, 3, 4]}, True, "Rearrange nums2 to [5, 4, 3]: (1^5)+(0^4)+(3^3) = 8."),
            ({"nums1": [7], "nums2": [7]}, False),
            ({"nums1": [0, 1, 2, 3], "nums2": [3, 2, 1, 0]}, False),
            ({"nums1": [10, 20, 30, 40], "nums2": [41, 29, 19, 11]}, False),
            ({"nums1": [5, 10, 15, 20, 25], "nums2": [24, 19, 14, 9, 4]}, False),
            ({"nums1": [72, 97, 8, 32, 15], "nums2": [63, 97, 57, 60, 83]}, False),
            ({"nums1": [1023, 511, 255, 127], "nums2": [126, 254, 510, 1022]}, False),
            ({"nums1": [1, 2, 4, 8, 16, 32], "nums2": [32, 16, 8, 4, 2, 1]}, False),
            ({"nums1": [13, 27, 41, 55, 69], "nums2": [70, 54, 40, 26, 12]}, False),
        ]),
    },
    {
        "slug": "find-the-longest-valid-obstacle-course-at-position-in-each-track",
        "title": "Find the Longest Valid Obstacle Course at Position in Each Track",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Binary Indexed Tree"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You want to build some obstacle courses. You are given a **0-indexed** integer array `obstacles` of length `n`, where `obstacles[i]` describes the height of the `i`-th obstacle.\n\n"
            "For every index `i` between `0` and `n - 1` (**inclusive**), find the length of the **longest obstacle course** in `obstacles` such that:\n"
            "- You choose any number of obstacles between `0` and `i` **inclusive**.\n"
            "- You must include the `i`-th obstacle in the course.\n"
            "- Every obstacle you chose must be at least as tall as the obstacle before it (`obstacles[a] <= obstacles[b]`).\n\n"
            "Return an array `ans` of length `n`, where `ans[i]` is the length of the longest obstacle course for index `i`.\n\n"
            "### Constraints\n"
            "- `n == obstacles.length`, `1 <= n <= 10^5`\n"
            "- `1 <= obstacles[i] <= 10^7`"
        ),
        "function_name": "longestObstacleCourseAtEachPosition",
        "params": [{"name": "obstacles", "type": "integer[]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= obstacles.length <= 10^5", "1 <= obstacles[i] <= 10^7"],
        "hints": ["Maintain patience-sorting tails using upper bound (bisect_right) for non-decreasing subsequences."],
        "acceptance_rate": 63.4,
        "total_submissions": 91000,
        "display_order": 2166,
        "test_cases": make_cases(solve_1964, [
            ({"obstacles": [1, 2, 3, 2]}, True, "Longest non-decreasing ending at each position gives [1, 2, 3, 3]."),
            ({"obstacles": [2, 2, 1]}, True, "[2, 2] gives length 2 at index 1."),
            ({"obstacles": [3, 1, 5, 6, 4, 2]}, False),
            ({"obstacles": [5]}, False),
            ({"obstacles": [5, 4, 3, 2, 1]}, False),
            ({"obstacles": [5, 5, 5, 5]}, False),
            ({"obstacles": [1, 3, 2, 4, 3, 5, 4, 6]}, False),
            ({"obstacles": [10, 20, 10, 20, 30, 15, 25]}, False),
            ({"obstacles": [7, 8, 9, 1, 2, 3, 4, 10]}, False),
            ({"obstacles": [4, 10, 4, 3, 8, 9]}, False),
        ]),
    },
    {
        "slug": "number-of-excellent-pairs",
        "title": "Number of Excellent Pairs",
        "difficulty": "hard",
        "tags": ["Array", "Hash Table", "Binary Search", "Bit Manipulation"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given a **0-indexed** positive integer array `nums` and a positive integer `k`.\n\n"
            "A pair of numbers `(num1, num2)` is called **excellent** if the following conditions are satisfied:\n"
            "- **Both** `num1` and `num2` exist in `nums` (they may be equal).\n"
            "- The sum of the number of set bits in `num1 OR num2` and `num1 AND num2` is greater than or equal to `k`.\n\n"
            "Return the number of **distinct** excellent pairs.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i] <= 10^9`\n"
            "- `1 <= k <= 60`"
        ),
        "function_name": "countExcellentPairs",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= nums[i] <= 10^9", "1 <= k <= 60"],
        "hints": ["Use the identity popcount(a | b) + popcount(a & b) == popcount(a) + popcount(b), deduplicating nums first."],
        "acceptance_rate": 48.9,
        "total_submissions": 31000,
        "display_order": 2167,
        "test_cases": make_cases(solve_2354, [
            ({"nums": [1, 2, 3, 1], "k": 3}, True, "Distinct values {1, 2, 3} yield 5 excellent ordered pairs."),
            ({"nums": [5, 1, 1], "k": 10}, True, "Maximum bit sum is 4 < 10."),
            ({"nums": [7, 15, 31], "k": 6}, False),
            ({"nums": [1, 2, 4, 8, 16], "k": 2}, False),
            ({"nums": [1, 2, 4, 8, 16], "k": 3}, False),
            ({"nums": [3, 3, 3, 7, 7], "k": 4}, False),
            ({"nums": [1023], "k": 20}, False),
            ({"nums": [1023], "k": 21}, False),
            ({"nums": [1, 3, 7, 15, 31, 63], "k": 7}, False),
            ({"nums": [5, 9, 17, 33, 65, 129], "k": 4}, False),
        ]),
    },
    {
        "slug": "number-of-ways-to-reach-a-position-after-exactly-k-steps",
        "title": "Number of Ways to Reach a Position After Exactly k Steps",
        "difficulty": "medium",
        "tags": ["Math", "Dynamic Programming", "Combinatorics"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given two **positive** integers `startPos` and `endPos`. Initially, you are standing at position `startPos` on an **infinite** number line. With one step, you can move either one position to the left, or one position to the right.\n\n"
            "Given a positive integer `k`, return the number of **different** ways to reach the position `endPos` starting from `startPos`, such that you perform **exactly** `k` steps. Since the answer may be very large, return it **modulo** `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= startPos, endPos, k <= 1000`"
        ),
        "function_name": "numberOfWays",
        "params": [{"name": "startPos", "type": "integer"}, {"name": "endPos", "type": "integer"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= startPos, endPos, k <= 1000"],
        "hints": ["If total displacement d <= k and (k - d) is even, the count is simply C(k, (k + d) / 2)."],
        "acceptance_rate": 35.7,
        "total_submissions": 68000,
        "display_order": 2168,
        "test_cases": make_cases(solve_2400, [
            ({"startPos": 1, "endPos": 2, "k": 3}, True, "Three valid 3-step paths from 1 to 2 exist."),
            ({"startPos": 2, "endPos": 5, "k": 10}, True, "Parity mismatch: displacement 3 cannot be reached in 10 steps."),
            ({"startPos": 1, "endPos": 1, "k": 2}, False),
            ({"startPos": 5, "endPos": 10, "k": 3}, False),
            ({"startPos": 1, "endPos": 10, "k": 9}, False),
            ({"startPos": 100, "endPos": 110, "k": 20}, False),
            ({"startPos": 50, "endPos": 50, "k": 50}, False),
            ({"startPos": 1, "endPos": 1000, "k": 999}, False),
            ({"startPos": 200, "endPos": 250, "k": 100}, False),
            ({"startPos": 1, "endPos": 1, "k": 1000}, False),
        ]),
    },
    {
        "slug": "longest-increasing-subsequence-ii",
        "title": "Longest Increasing Subsequence II",
        "difficulty": "hard",
        "tags": ["Array", "Divide and Conquer", "Dynamic Programming", "Segment Tree"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an integer array `nums` and an integer `k`.\n\n"
            "Find the longest subsequence of `nums` that meets the following requirements:\n"
            "- The subsequence is **strictly increasing**, and\n"
            "- The difference between adjacent elements in the subsequence is **at most** `k`.\n\n"
            "Return the length of the **longest subsequence** that meets the requirements.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i], k <= 10^5`"
        ),
        "function_name": "lengthOfLIS",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "1 <= nums[i], k <= 10^5"],
        "hints": ["Use a Segment Tree indexed by value to query max DP on [max(1, v - k), v - 1] and update v."],
        "acceptance_rate": 24.5,
        "total_submissions": 54000,
        "display_order": 2169,
        "test_cases": make_cases(solve_2407, [
            ({"nums": [4, 2, 1, 4, 3, 4, 5, 8, 15], "k": 3}, True, "[1, 3, 4, 5, 8] has length 5 with step differences <= 3."),
            ({"nums": [7, 4, 5, 1, 8, 12, 4, 7], "k": 5}, True, "[4, 5, 8, 12] has length 4."),
            ({"nums": [1, 5], "k": 1}, False),
            ({"nums": [1, 2, 3, 4, 5], "k": 1}, False),
            ({"nums": [5, 4, 3, 2, 1], "k": 5}, False),
            ({"nums": [1, 10, 2, 9, 3, 8, 4, 7], "k": 2}, False),
            ({"nums": [2, 4, 6, 8, 10, 12], "k": 2}, False),
            ({"nums": [3, 3, 3, 3], "k": 1}, False),
            ({"nums": [10, 3, 5, 7, 9, 2, 4, 6, 8, 10], "k": 2}, False),
            ({"nums": [1, 4, 7, 10, 13, 14, 15], "k": 3}, False),
        ]),
    },
    {
        "slug": "find-the-maximum-number-of-fruits-collected",
        "title": "Find the Maximum Number of Fruits Collected",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Matrix"],
        "companies": ["Google", "Meta"],
        "description": (
            "There is a game played on an `n x n` grid `fruits` where `fruits[i][j]` is the number of fruits in room `(i, j)`.\n\n"
            "Three children start at `(0, 0)`, `(0, n - 1)`, and `(n - 1, 0)` simultaneously and each makes **exactly** `n - 1` moves to reach `(n - 1, n - 1)`:\n"
            "- From `(0, 0)`: moves right, down, or down-right (`(i+1, j)`, `(i, j+1)`, `(i+1, j+1)`).\n"
            "- From `(0, n - 1)`: moves down-left, down, or down-right (`(i+1, j-1)`, `(i+1, j)`, `(i+1, j+1)`).\n"
            "- From `(n - 1, 0)`: moves up-right, right, or down-right (`(i-1, j+1)`, `(i, j+1)`, `(i+1, j+1)`).\n\n"
            "Fruits in a room are collected once regardless of how many children enter it. Return the **maximum** number of fruits they can collect.\n\n"
            "### Constraints\n"
            "- `2 <= n == fruits.length == fruits[i].length <= 1000`\n"
            "- `0 <= fruits[i][j] <= 1000`"
        ),
        "function_name": "maxCollectedFruits",
        "params": [{"name": "fruits", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 1000", "0 <= fruits[i][j] <= 1000"],
        "hints": ["In n - 1 steps, child 1 must walk the main diagonal; children 2 and 3 stay on opposite sides and optimize independent triangle DPs."],
        "acceptance_rate": 41.3,
        "total_submissions": 24000,
        "display_order": 2170,
        "test_cases": make_cases(solve_3363, [
            ({"fruits": [[1, 2, 3, 4], [5, 6, 8, 7], [9, 10, 11, 12], [13, 14, 15, 16]]}, True, "Optimal paths collect 100 fruits total."),
            ({"fruits": [[1, 1], [1, 1]]}, True, "All 4 cells are collected once."),
            ({"fruits": [[1, 2, 3], [4, 5, 6], [7, 8, 9]]}, False),
            ({"fruits": [[0, 0, 0], [0, 0, 0], [0, 0, 0]]}, False),
            ({"fruits": [[10, 1, 5, 2], [2, 10, 3, 8], [6, 4, 10, 9], [7, 12, 5, 10]]}, False),
            ({"fruits": [[1, 9, 9, 9], [1, 1, 9, 9], [9, 1, 1, 9], [9, 9, 1, 1]]}, False),
            ({"fruits": [[5, 3], [2, 7]]}, False),
            ({"fruits": [[2, 4, 6, 8, 10], [1, 3, 5, 7, 9], [10, 8, 6, 4, 2], [9, 7, 5, 3, 1], [1, 2, 3, 4, 5]]}, False),
            ({"fruits": [[100, 200, 300], [400, 500, 600], [700, 800, 900]]}, False),
            ({"fruits": [[3, 1, 4, 1], [5, 9, 2, 6], [5, 3, 5, 8], [9, 7, 9, 3]]}, False),
        ]),
    },
    {
        "slug": "shortest-path-to-get-food",
        "title": "Shortest Path to Get Food",
        "difficulty": "medium",
        "tags": ["Array", "Breadth-First Search", "Matrix"],
        "companies": ["Amazon", "Google", "DoorDash"],
        "description": (
            "You are starving and want to eat food as quickly as possible. You are given an `m x n` grid `grid` (passed as `m` row strings) where:\n"
            "- `'*'` is your starting location (there is exactly one).\n"
            "- `'#'` is a food cell (there may be multiple).\n"
            "- `'O'` is free space.\n"
            "- `'X'` is an obstacle.\n\n"
            "Return the length of the **shortest path** for you to reach **any** food cell. If there is no path to reach food, return `-1`.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 200`"
        ),
        "function_name": "getFood",
        "params": [{"name": "grid", "type": "string[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 200", "Exactly one '*' cell"],
        "hints": ["Run BFS from '*' avoiding 'X' until encountering the first '#' cell."],
        "acceptance_rate": 54.8,
        "total_submissions": 91000,
        "display_order": 2171,
        "test_cases": make_cases(solve_1730, [
            ({"grid": ["XXXXXX", "X*OOOX", "XOO#OX", "XXXXXX"]}, True, "Shortest path takes 3 steps: right, down, right."),
            ({"grid": ["XXXXX", "X*XOX", "XOX#X", "XXXXX"]}, True, "Food is blocked behind obstacles."),
            ({"grid": ["*#"]}, False),
            ({"grid": ["*X#"]}, False),
            ({"grid": ["*OO#", "OOOO", "#OOO"]}, False),
            ({"grid": ["XXXXXXXX", "X*OXO#OX", "XOOXOOOX", "XOOOXOOX", "XXXXXXXX"]}, False),
            ({"grid": ["*OOOO", "XXXXX", "OOOO#"]}, False),
            ({"grid": ["#O*", "OOO", "OX#"]}, False),
            ({"grid": ["X*X", "O#O", "XOX"]}, False),
            ({"grid": ["OOOOO", "OO*OO", "OOXOO", "OOOO#"]}, False),
        ]),
    },
    {
        "slug": "nearest-exit-from-entrance-in-maze",
        "title": "Nearest Exit from Entrance in Maze",
        "difficulty": "medium",
        "tags": ["Array", "Breadth-First Search", "Matrix"],
        "companies": ["Amazon", "Google", "Meta"],
        "description": (
            "You are given an `m x n` matrix `maze` (passed as `m` row strings) with empty cells `'.'` and walls `'+'`, and your starting coordinates `entrance = [entrance_row, entrance_col]`.\n\n"
            "An **exit** is defined as an **empty cell** at the **border** of `maze`. The `entrance` does **not** count as an exit.\n\n"
            "Return the number of steps in the **shortest path** from `entrance` to the nearest exit, or `-1` if no such path exists.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 100`\n"
            "- `maze[entrance[0]][entrance[1]] == '.'`"
        ),
        "function_name": "nearestExit",
        "params": [{"name": "maze", "type": "string[]"}, {"name": "entrance", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 100", "Entrance starts on an empty cell"],
        "hints": ["Run BFS from entrance; return steps immediately upon stepping onto any other border '.' cell."],
        "acceptance_rate": 46.9,
        "total_submissions": 215000,
        "display_order": 2172,
        "test_cases": make_cases(solve_1926, [
            ({"maze": ["++.+", "...+", "+++."], "entrance": [1, 2]}, True, "Reach exit at [1, 0] in 2 steps or [0, 2] in 1 step -> 1 step."),
            ({"maze": ["+++", "...", "+++"], "entrance": [1, 0]}, True, "Nearest other exit [1, 2] is 2 steps away."),
            ({"maze": [".+"], "entrance": [0, 0]}, False),
            ({"maze": ["++++", "+..+", "+..+", "++++"], "entrance": [1, 1]}, False),
            ({"maze": [".+.+", "....", "+.+.", "...+"], "entrance": [1, 1]}, False),
            ({"maze": ["+..+", "+.+.", "+...", "++++"], "entrance": [2, 1]}, False),
            ({"maze": [".....", "++++.", "...+.", ".+.+.", ".+..."], "entrance": [0, 0]}, False),
            ({"maze": ["+.", ".+"], "entrance": [0, 1]}, False),
            ({"maze": ["...", ".+.", "..."], "entrance": [0, 1]}, False),
            ({"maze": ["+++++", "+...+", "+.+.+", "+..+.", "+++++"], "entrance": [1, 1]}, False),
        ]),
    },
    {
        "slug": "maximum-number-of-accepted-invitations",
        "title": "Maximum Number of Accepted Invitations",
        "difficulty": "medium",
        "tags": ["Array", "Depth-First Search", "Graph", "Matrix"],
        "companies": ["Google", "Amazon"],
        "description": (
            "There are `m` boys and `n` girls in a class attending an upcoming party.\n\n"
            "You are given an `m x n` integer matrix `grid`, where `grid[i][j]` is `1` if the `i`-th boy can invite the `j`-th girl, and `0` otherwise. Each boy can invite at most one girl, and each girl can accept at most one invitation.\n\n"
            "Return the **maximum** possible number of accepted invitations.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 200`\n"
            "- `grid[i][j]` is either `0` or `1`."
        ),
        "function_name": "maximumInvitations",
        "params": [{"name": "grid", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 200", "grid[i][j] in {0, 1}"],
        "hints": ["Find the maximum bipartite matching between boys and girls using Kuhn's DFS augmenting path algorithm."],
        "acceptance_rate": 49.8,
        "total_submissions": 31000,
        "display_order": 2173,
        "test_cases": make_cases(solve_1820, [
            ({"grid": [[1, 1, 1], [1, 0, 1], [0, 0, 1]]}, True, "Pair (0->1), (1->0), (2->2) for 3 invitations."),
            ({"grid": [[1, 0, 1, 0], [1, 0, 0, 0], [0, 0, 1, 0], [1, 1, 1, 0]]}, True, "At most 3 girls have edges, all 3 can be matched."),
            ({"grid": [[0, 0], [0, 0]]}, False),
            ({"grid": [[1]]}, False),
            ({"grid": [[1, 1], [1, 1]]}, False),
            ({"grid": [[1, 0, 0], [1, 0, 0], [1, 0, 0]]}, False),
            ({"grid": [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 1, 1], [1, 0, 0, 1]]}, False),
            ({"grid": [[1, 0, 1], [0, 1, 0], [1, 0, 1], [0, 1, 0]]}, False),
            ({"grid": [[1, 1, 1, 1, 1]]}, False),
            ({"grid": [[1, 1, 0], [1, 0, 0], [0, 1, 1], [0, 0, 1]]}, False),
        ]),
    },
    {
        "slug": "longest-common-subpath",
        "title": "Longest Common Subpath",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Rolling Hash"],
        "companies": ["Google", "Amazon"],
        "description": (
            "There is a country of `n` cities numbered from `0` to `n - 1`. You are given a 2D integer array `paths`, where `paths[i]` is an integer array of cities visited by the `i`-th friend.\n\n"
            "Return the length of the **longest common subpath** that is shared by **every** friend's path, or `0` if there is no common subpath at all.\n\n"
            "A **subpath** of a path is a contiguous sequence of cities within that path.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 10^5`, `2 <= paths.length <= 10^5`\n"
            "- `sum(paths[i].length) <= 10^5`"
        ),
        "function_name": "longestCommonSubpath",
        "params": [{"name": "n", "type": "integer"}, {"name": "paths", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 10^5", "2 <= paths.length <= 10^5", "Total path lengths <= 10^5"],
        "hints": ["Binary search candidate subpath length L and check intersection of double rolling hashes across all paths."],
        "acceptance_rate": 28.4,
        "total_submissions": 32000,
        "display_order": 2174,
        "test_cases": make_cases(solve_1923, [
            ({"n": 5, "paths": [[0, 1, 2, 3, 4], [2, 3, 4], [4, 0, 1, 2, 3]]}, True, "[2, 3] of length 2 appears in all 3 paths."),
            ({"n": 3, "paths": [[0], [1], [2]]}, True, "No city is common to all paths."),
            ({"n": 5, "paths": [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0]]}, False),
            ({"n": 4, "paths": [[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3]]}, False),
            ({"n": 6, "paths": [[1, 2, 3, 4, 5], [0, 2, 3, 4, 5], [2, 3, 4, 1, 0]]}, False),
            ({"n": 10, "paths": [[1, 2, 3, 1, 2, 3], [3, 1, 2, 3, 4]]}, False),
            ({"n": 5, "paths": [[0, 1, 2], [2, 3, 4], [0, 2, 4]]}, False),
            ({"n": 8, "paths": [[5, 6, 7, 0, 1], [7, 0, 1, 2], [6, 7, 0, 1]]}, False),
            ({"n": 4, "paths": [[0, 1, 0, 1], [1, 0, 1, 0], [0, 1, 2]]}, False),
            ({"n": 7, "paths": [[1, 2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 0], [0, 2, 3, 4, 5]]}, False),
        ]),
    },
    {
        "slug": "length-of-the-longest-increasing-path",
        "title": "Length of the Longest Increasing Path",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Sorting"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given a 2D array of integers `coordinates` of length `n` and an integer `k`, where `0 <= k < n`. `coordinates[i] = [x_i, y_i]` indicates the point `(x_i, y_i)` in a 2D plane.\n\n"
            "An **increasing path** is a sequence of points `(x_1, y_1), ..., (x_m, y_m)` where `x_i < x_{i+1}` and `y_i < y_{i+1}` for all valid `i`.\n\n"
            "Return the **maximum** length of an increasing path that contains `coordinates[k]`.\n\n"
            "### Constraints\n"
            "- `1 <= coordinates.length <= 10^5`, `coordinates[i].length == 2`\n"
            "- `0 <= x_i, y_i <= 10^9`, all points are distinct, `0 <= k < n`."
        ),
        "function_name": "maxPathLength",
        "params": [{"name": "coordinates", "type": "integer[][]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= coordinates.length <= 10^5", "All points distinct", "0 <= k < n"],
        "hints": ["Split points into strictly lower-left and strictly upper-right of coordinates[k], sort by (x asc, y desc), and compute 1D LIS on y."],
        "acceptance_rate": 39.2,
        "total_submissions": 21000,
        "display_order": 2175,
        "test_cases": make_cases(solve_3288, [
            ({"coordinates": [[3, 1], [2, 2], [4, 1], [0, 0], [5, 3]], "k": 1}, True, "(0, 0) -> (2, 2) -> (5, 3) passes through coordinates[1] = [2, 2]."),
            ({"coordinates": [[2, 1], [7, 0], [5, 6]], "k": 2}, True, "(2, 1) -> (5, 6) has length 2."),
            ({"coordinates": [[5, 5]], "k": 0}, False),
            ({"coordinates": [[1, 1], [2, 2], [3, 3], [4, 4]], "k": 2}, False),
            ({"coordinates": [[1, 5], [2, 4], [3, 3], [4, 2], [5, 1]], "k": 2}, False),
            ({"coordinates": [[0, 0], [1, 3], [2, 1], [3, 2], [4, 4], [5, 5]], "k": 3}, False),
            ({"coordinates": [[10, 10], [1, 2], [3, 4], [5, 6], [12, 15], [14, 12], [16, 16]], "k": 0}, False),
            ({"coordinates": [[2, 2], [2, 3], [3, 2], [3, 3]], "k": 0}, False),
            ({"coordinates": [[0, 10], [1, 1], [2, 2], [3, 3], [4, 4], [5, 0]], "k": 2}, False),
            ({"coordinates": [[1, 2], [2, 1], [3, 4], [4, 3], [5, 6], [6, 5]], "k": 4}, False),
        ]),
    },
    {
        "slug": "separate-squares-i",
        "title": "Separate Squares I",
        "difficulty": "medium",
        "tags": ["Array", "Binary Search"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given a 2D integer array `squares`. Each `squares[i] = [x_i, y_i, l_i]` represents the coordinates of the bottom-left point and the side length of a square parallel to the x-axis.\n\n"
            "Find the **minimum** y-coordinate value of a horizontal line such that the total area of the squares above the line equals the total area of the squares below the line.\n\n"
            "Answers within `10^-5` of the actual answer will be accepted. Overlapping regions are counted **multiple** times.\n\n"
            "### Constraints\n"
            "- `1 <= squares.length <= 5 * 10^4`\n"
            "- `0 <= x_i, y_i <= 10^9`, `1 <= l_i <= 10^9`"
        ),
        "function_name": "separateSquares",
        "params": [{"name": "squares", "type": "integer[][]"}],
        "return_type": "double",
        "comparison_mode": "float_tolerance",
        "constraints": ["1 <= squares.length <= 5 * 10^4", "0 <= x_i, y_i <= 10^9", "1 <= l_i <= 10^9"],
        "hints": ["Since total area below line Y is monotonic non-decreasing in Y, binary search for the smallest Y where area_below(Y) >= total_area / 2."],
        "acceptance_rate": 41.2,
        "total_submissions": 34000,
        "display_order": 2176,
        "test_cases": make_cases(solve_3453, [
            ({"squares": [[0, 0, 1], [2, 2, 1]]}, True, "At y = 1.0, area above equals area below (both 1.0)."),
            ({"squares": [[0, 0, 2], [1, 1, 1]]}, True, "Total area 5 splits into 2.5 below and above at y = 7/6."),
            ({"squares": [[0, 0, 10]]}, False),
            ({"squares": [[0, 0, 2], [0, 4, 2]]}, False),
            ({"squares": [[0, 0, 4], [2, 2, 4]]}, False),
            ({"squares": [[1, 2, 3], [4, 5, 3], [0, 10, 3]]}, False),
            ({"squares": [[0, 0, 1], [0, 1, 1], [0, 2, 2]]}, False),
            ({"squares": [[5, 5, 2], [5, 5, 2], [5, 10, 4]]}, False),
            ({"squares": [[0, 0, 3], [1, 1, 2], [2, 2, 1]]}, False),
            ({"squares": [[10, 0, 5], [20, 10, 5]]}, False),
        ]),
    },
    {
        "slug": "separate-squares-ii",
        "title": "Separate Squares II",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Segment Tree", "Line Sweep"],
        "companies": ["Google", "Uber"],
        "description": (
            "You are given a 2D integer array `squares`. Each `squares[i] = [x_i, y_i, l_i]` represents the bottom-left coordinate and side length of an axis-aligned square.\n\n"
            "Find the **minimum** y-coordinate value of a horizontal line such that the total **union** area of the squares above the line equals the total **union** area of the squares below the line.\n\n"
            "Overlapping regions should be counted **only once**. Answers within `10^-5` of the actual answer are accepted.\n\n"
            "### Constraints\n"
            "- `1 <= squares.length <= 5 * 10^4`\n"
            "- `0 <= x_i, y_i <= 10^9`, `1 <= l_i <= 10^9`"
        ),
        "function_name": "separateSquares",
        "params": [{"name": "squares", "type": "integer[][]"}],
        "return_type": "double",
        "comparison_mode": "float_tolerance",
        "constraints": ["1 <= squares.length <= 5 * 10^4", "0 <= x_i, y_i <= 10^9", "1 <= l_i <= 10^9"],
        "hints": ["Sweep upward by y using a coordinate-compressed Segment Tree to measure the active x-union width of each horizontal strip."],
        "acceptance_rate": 38.4,
        "total_submissions": 19000,
        "display_order": 2177,
        "test_cases": make_cases(solve_3454, [
            ({"squares": [[0, 0, 1], [2, 2, 1]]}, True, "Disjoint unit squares split evenly at y = 1.0."),
            ({"squares": [[0, 0, 2], [1, 1, 1]]}, True, "Union forms a 2x2 square; half its area sits below y = 1.0."),
            ({"squares": [[0, 0, 4], [0, 0, 4]]}, False),
            ({"squares": [[0, 0, 4], [2, 0, 4]]}, False),
            ({"squares": [[0, 0, 3], [1, 2, 3], [5, 0, 2]]}, False),
            ({"squares": [[0, 0, 2], [1, 1, 2], [2, 2, 2]]}, False),
            ({"squares": [[0, 0, 10], [2, 2, 2]]}, False),
            ({"squares": [[0, 0, 2], [0, 10, 2]]}, False),
            ({"squares": [[1, 1, 5], [3, 3, 5], [10, 0, 4]]}, False),
            ({"squares": [[0, 0, 3], [0, 3, 3], [3, 1, 2]]}, False),
        ]),
    },
    {
        "slug": "maximize-sum-of-weights-after-edge-removals",
        "title": "Maximize Sum of Weights after Edge Removals",
        "difficulty": "hard",
        "tags": ["Dynamic Programming", "Tree", "Depth-First Search", "Sorting"],
        "companies": ["Google", "Meta"],
        "description": (
            "There exists an **undirected** tree with `n` nodes numbered `0` to `n - 1`. You are given a 2D integer array `edges` of length `n - 1`, where `edges[i] = [u_i, v_i, w_i]` indicates an edge between `u_i` and `v_i` with weight `w_i`.\n\n"
            "Your task is to remove **zero or more** edges such that:\n"
            "- Each node has edges with **at most** `k` other nodes, and\n"
            "- The sum of the weights of the remaining edges is **maximized**.\n\n"
            "Return the **maximum** possible sum of weights for the remaining edges.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 10^5`, `1 <= k < n`\n"
            "- `edges.length == n - 1`, `1 <= w_i <= 10^6`"
        ),
        "function_name": "maximizeSumOfWeights",
        "params": [{"name": "edges", "type": "integer[][]"}, {"name": "k", "type": "integer"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 10^5", "1 <= k < n", "1 <= w_i <= 10^6"],
        "hints": ["Tree DP computing dp0[u] (using at most k children edges) and dp1[u] (reserving 1 slot for parent, using at most k - 1 children edges)."],
        "acceptance_rate": 38.4,
        "total_submissions": 17000,
        "display_order": 2178,
        "test_cases": make_cases(solve_3367, [
            ({"edges": [[0, 1, 4], [0, 2, 2], [2, 3, 12], [2, 4, 6]], "k": 2}, True, "Remove [0, 2, 2] so node 2 has degree 2, keeping sum 22."),
            ({"edges": [[0, 1, 5], [1, 2, 10], [0, 3, 15], [3, 4, 20], [3, 5, 5], [0, 6, 10]], "k": 3}, True, "Every node already has degree <= 3; keep all edges for sum 65."),
            ({"edges": [[0, 1, 10], [0, 2, 20], [0, 3, 30]], "k": 1}, False),
            ({"edges": [[0, 1, 7]], "k": 1}, False),
            ({"edges": [[0, 1, 8], [1, 2, 9], [1, 3, 1], [3, 4, 10], [3, 5, 11]], "k": 1}, False),
            ({"edges": [[0, 1, 5], [0, 2, 6], [0, 3, 7], [0, 4, 8], [1, 5, 12], [1, 6, 13]], "k": 2}, False),
            ({"edges": [[0, 1, 100], [1, 2, 1], [2, 3, 100], [3, 4, 1], [4, 5, 100]], "k": 1}, False),
            ({"edges": [[0, 1, 4], [0, 2, 8], [1, 3, 6], [1, 4, 5], [2, 5, 9], [2, 6, 7]], "k": 2}, False),
            ({"edges": [[0, 1, 3], [0, 2, 4], [0, 3, 5], [1, 4, 6], [1, 5, 7], [2, 6, 8], [2, 7, 9]], "k": 1}, False),
            ({"edges": [[0, 1, 10], [1, 2, 10], [2, 3, 10], [3, 4, 10]], "k": 2}, False),
        ]),
    },
    {
        "slug": "length-of-longest-v-shaped-diagonal-segment",
        "title": "Length of Longest V-Shaped Diagonal Segment",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Memoization", "Matrix"],
        "companies": ["Google"],
        "description": (
            "You are given a 2D integer matrix `grid` of size `n x m`, where each element is `0`, `1`, or `2`.\n\n"
            "A **V-shaped diagonal segment** starts with `1`, followed by the alternating infinite sequence `2, 0, 2, 0, ...` along a diagonal direction. It may make **at most one clockwise 90-degree turn** to another diagonal direction while maintaining the sequence.\n\n"
            "Return the length of the **longest** V-shaped diagonal segment, or `0` if none exists.\n\n"
            "### Constraints\n"
            "- `1 <= n, m <= 500`\n"
            "- `grid[i][j]` is `0`, `1`, or `2`."
        ),
        "function_name": "lenOfVDiagonal",
        "params": [{"name": "grid", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n, m <= 500", "grid[i][j] in {0, 1, 2}"],
        "hints": ["Start from every cell equal to 1 and memoize DFS over (row, col, direction, has_turned, expected_value)."],
        "acceptance_rate": 40.1,
        "total_submissions": 29000,
        "display_order": 2179,
        "test_cases": make_cases(solve_3459, [
            ({"grid": [[2, 2, 1, 2, 2], [2, 0, 2, 2, 0], [2, 0, 1, 1, 0], [1, 0, 2, 2, 2], [2, 0, 0, 2, 2]]}, True, "Starts at (0,2)->(1,3)->(2,4), turns 90 deg clockwise to (3,3)->(4,2)."),
            ({"grid": [[2, 2, 2, 2, 2], [2, 0, 2, 2, 0], [2, 0, 1, 1, 0], [1, 0, 2, 2, 2], [2, 0, 0, 2, 2]]}, True, "Longest segment has length 4."),
            ({"grid": [[0, 2], [2, 0]]}, False),
            ({"grid": [[1]]}, False),
            ({"grid": [[1, 0], [0, 2]]}, False),
            ({"grid": [[1, 0, 0], [0, 2, 0], [2, 0, 0]]}, False),
            ({"grid": [[1, 2, 1], [2, 2, 2], [0, 2, 0]]}, False),
            ({"grid": [[0, 1, 0, 2], [0, 2, 2, 0], [2, 0, 0, 2], [0, 0, 0, 0]]}, False),
            ({"grid": [[1, 1, 1], [2, 2, 2], [0, 0, 0]]}, False),
            ({"grid": [[2, 1, 2, 0], [0, 2, 0, 2], [2, 0, 2, 0], [0, 2, 0, 1]]}, False),
        ]),
    },
    {
        "slug": "maximize-the-number-of-target-nodes-after-connecting-trees-ii",
        "title": "Maximize the Number of Target Nodes After Connecting Trees II",
        "difficulty": "hard",
        "tags": ["Tree", "Depth-First Search", "Breadth-First Search"],
        "companies": ["Google", "Amazon"],
        "description": (
            "There exist two **undirected** trees with `n` and `m` nodes, labeled `[0, n - 1]` and `[0, m - 1]`. You are given `edges1` and `edges2` describing the two trees.\n\n"
            "Node `u` is **target** to node `v` if the number of edges on the path from `u` to `v` is **even**.\n\n"
            "Return an array `answer` of length `n`, where `answer[i]` is the **maximum** possible number of nodes **target** to node `i` of the first tree if you connect one node from the first tree to another node in the second tree.\n\n"
            "### Constraints\n"
            "- `2 <= n, m <= 10^5`\n"
            "- `edges1.length == n - 1`, `edges2.length == m - 1`"
        ),
        "function_name": "maxTargetNodes",
        "params": [{"name": "edges1", "type": "integer[][]"}, {"name": "edges2", "type": "integer[][]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["2 <= n, m <= 10^5", "Both inputs are valid trees"],
        "hints": ["Two-color both trees: target nodes inside tree 1 share the same parity as node i, plus max(color0, color1) nodes chosen via the bridge to tree 2."],
        "acceptance_rate": 49.4,
        "total_submissions": 56000,
        "display_order": 2180,
        "test_cases": make_cases(solve_3373, [
            ({"edges1": [[0, 1], [0, 2], [2, 3], [2, 4]], "edges2": [[0, 1], [0, 2], [0, 3], [2, 7], [1, 4], [4, 5], [4, 6]]}, True, "Same-parity counts in tree 1 plus optimal partition size 5 in tree 2."),
            ({"edges1": [[0, 1], [0, 2], [0, 3], [0, 4]], "edges2": [[0, 1], [1, 2], [2, 3]]}, True, "Center node 0 gets 1+2=3 while leaves get 4+2=6."),
            ({"edges1": [[0, 1]], "edges2": [[0, 1]]}, False),
            ({"edges1": [[0, 1], [1, 2], [2, 3]], "edges2": [[0, 1], [0, 2], [0, 3], [0, 4]]}, False),
            ({"edges1": [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], "edges2": [[0, 1], [1, 2]]}, False),
            ({"edges1": [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5]], "edges2": [[0, 1], [0, 2], [1, 3], [2, 4]]}, False),
            ({"edges1": [[0, 1], [1, 2]], "edges2": [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]}, False),
            ({"edges1": [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [4, 6]], "edges2": [[0, 1], [1, 2], [1, 3]]}, False),
            ({"edges1": [[0, 1], [1, 2], [1, 3], [2, 4]], "edges2": [[0, 1], [1, 2], [2, 3], [3, 4]]}, False),
            ({"edges1": [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [2, 6]], "edges2": [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [3, 6]]}, False),
        ]),
    },
]
