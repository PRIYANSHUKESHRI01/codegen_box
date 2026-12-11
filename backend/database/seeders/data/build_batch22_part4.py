"""Batch 22 Part 4: Display orders 2181-2205 (25 authentic LeetCode DSA problems)."""

from collections import defaultdict, deque
from functools import lru_cache
from bisect import bisect_left
import heapq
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

def solve_3378(nums, threshold):
    small = [x for x in nums if x <= threshold]
    large_cnt = len(nums) - len(small)
    parent = list(range(threshold + 1))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for x in small:
        for mult in range(2 * x, threshold + 1, x):
            union(x, mult)

    roots = {find(x) for x in small}
    return len(roots) + large_cnt


def solve_3553(edges, queries):
    n = len(edges) + 1
    adj = [[] for _ in range(n)]
    for u, v, w in edges:
        adj[u].append((v, w))
        adj[v].append((u, w))

    LOG = 18
    up = [[-1] * n for _ in range(LOG)]
    depth = [0] * n
    dist0 = [0] * n
    vis = [False] * n
    vis[0] = True
    q = deque([0])
    while q:
        u = q.popleft()
        for v, w in adj[u]:
            if not vis[v]:
                vis[v] = True
                up[0][v] = u
                depth[v] = depth[u] + 1
                dist0[v] = dist0[u] + w
                q.append(v)

    for b in range(1, LOG):
        for v in range(n):
            p = up[b - 1][v]
            if p != -1:
                up[b][v] = up[b - 1][p]

    def lca(u, v):
        if depth[u] < depth[v]:
            u, v = v, u
        diff = depth[u] - depth[v]
        for b in range(LOG):
            if (diff >> b) & 1:
                u = up[b][u]
        if u == v:
            return u
        for b in range(LOG - 1, -1, -1):
            if up[b][u] != up[b][v]:
                u = up[b][u]
                v = up[b][v]
        return up[0][u]

    def dist(u, v):
        w = lca(u, v)
        return dist0[u] + dist0[v] - 2 * dist0[w]

    ans = []
    for s1, s2, d in queries:
        ans.append((dist(s1, s2) + dist(s2, d) + dist(s1, d)) // 2)
    return ans


def solve_3492(n, w, maxWeight):
    return min(n * n, maxWeight // w)


def solve_3494(skill, mana):
    n = len(skill)
    pref = [0] * (n + 1)
    for i, s in enumerate(skill):
        pref[i + 1] = pref[i] + s
    start = 0
    for j in range(1, len(mana)):
        prev_m = mana[j - 1]
        cur_m = mana[j]
        delta = 0
        for i in range(n):
            d = prev_m * pref[i + 1] - cur_m * pref[i]
            if d > delta:
                delta = d
        start += delta
    return start + mana[-1] * pref[n]


def solve_3495(queries):
    def prefix_steps(n):
        if n <= 0:
            return 0
        total = 0
        low = 1
        step = 1
        while low <= n:
            high = min(n, low * 4 - 1)
            total += (high - low + 1) * step
            low *= 4
            step += 1
        return total

    ans = 0
    for l, r in queries:
        total = prefix_steps(r) - prefix_steps(l - 1)
        ans += (total + 1) // 2
    return ans


def solve_3500(nums, cost, k):
    n = len(nums)
    p_num = [0] * (n + 1)
    p_cost = [0] * (n + 1)
    for i in range(n):
        p_num[i + 1] = p_num[i] + nums[i]
        p_cost[i + 1] = p_cost[i] + cost[i]
    tot_cost = p_cost[n]
    INF = 10**18
    dp = [INF] * (n + 1)
    dp[0] = 0
    for i in range(1, n + 1):
        for j in range(i):
            val = dp[j] + p_num[i] * (p_cost[i] - p_cost[j]) + k * (tot_cost - p_cost[j])
            if val < dp[i]:
                dp[i] = val
    return dp[n]


def solve_3516(x, y, z):
    d1 = abs(x - z)
    d2 = abs(y - z)
    if d1 < d2:
        return 1
    if d2 < d1:
        return 2
    return 0


def solve_3538(l, n, k, position, time):
    prefix = [0] * (n + 1)
    for i in range(n):
        prefix[i + 1] = prefix[i] + time[i]

    INF = 10**18
    dp = [[[INF] * n for _ in range(k + 1)] for _ in range(n)]
    for last in range(n):
        dp[n - 1][k][last] = 0

    for i in range(n - 2, -1, -1):
        for used in range(k + 1):
            for last in range(i + 1):
                rate = prefix[i + 1] - prefix[last]
                max_j = min(n - 1, i + 1 + (k - used))
                for j in range(i + 1, max_j + 1):
                    merges = j - i - 1
                    nxt = dp[j][used + merges][i + 1]
                    if nxt < INF:
                        cand = (position[j] - position[i]) * rate + nxt
                        if cand < dp[i][used][last]:
                            dp[i][used][last] = cand
    return dp[0][0][0]


def solve_363(matrix, k):
    R, C = len(matrix), len(matrix[0])
    if R > C:
        # Transpose to iterate smaller dimension pairs
        matrix = [[matrix[r][c] for r in range(R)] for c in range(C)]
        R, C = C, R
    import bisect
    best = -(10**9)
    for r1 in range(R):
        col_sum = [0] * C
        for r2 in range(r1, R):
            for c in range(C):
                col_sum[c] += matrix[r2][c]
            # Fast Kadane check first
            cur = 0
            kad = -(10**9)
            for v in col_sum:
                cur = max(v, cur + v)
                kad = max(kad, cur)
            if kad <= k:
                if kad > best:
                    best = kad
                continue
            prefs = [0]
            cur = 0
            for v in col_sum:
                cur += v
                idx = bisect.bisect_left(prefs, cur - k)
                if idx < len(prefs):
                    best = max(best, cur - prefs[idx])
                bisect.insort(prefs, cur)
    return best


def solve_850(rectangles):
    MOD = 10**9 + 7
    ys = sorted({y for _, y1, _, y2 in rectangles for y in (y1, y2)})
    y_idx = {y: i for i, y in enumerate(ys)}
    events = []
    for x1, y1, x2, y2 in rectangles:
        events.append((x1, 1, y1, y2))
        events.append((x2, -1, y1, y2))
    events.sort()
    active = [0] * (len(ys) - 1)
    ans = 0
    prev_x = events[0][0]
    i = 0
    while i < len(events):
        x = events[i][0]
        if x > prev_x:
            covered_y = sum(ys[j + 1] - ys[j] for j, c in enumerate(active) if c > 0)
            ans = (ans + (x - prev_x) * covered_y) % MOD
            prev_x = x
        while i < len(events) and events[i][0] == x:
            _, delta, y1, y2 = events[i]
            for j in range(y_idx[y1], y_idx[y2]):
                active[j] += delta
            i += 1
    return ans


def solve_952(nums):
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for x in nums:
        tmp = x
        d = 2
        while d * d <= tmp:
            if tmp % d == 0:
                union(x, d)
                while tmp % d == 0:
                    tmp //= d
            d += 1
        if tmp > 1:
            union(x, tmp)

    counts = defaultdict(int)
    ans = 0
    for x in nums:
        r = find(x)
        counts[r] += 1
        if counts[r] > ans:
            ans = counts[r]
    return ans


def solve_1034(grid, row, col, color):
    R, C = len(grid), len(grid[0])
    orig = grid[row][col]
    comp = set([(row, col)])
    q = deque([(row, col)])
    borders = []
    while q:
        r, c = q.popleft()
        is_border = False
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == orig:
                if (nr, nc) not in comp:
                    comp.add((nr, nc))
                    q.append((nr, nc))
            else:
                is_border = True
        if is_border:
            borders.append((r, c))
    out = [list(r) for r in grid]
    for r, c in borders:
        out[r][c] = color
    return out


def solve_1059(n, edges, source, destination):
    adj = defaultdict(list)
    for u, v in edges:
        adj[u].append(v)
    if adj[destination]:
        return False
    # 0=unvisited, 1=visiting, 2=verified
    state = [0] * n

    def dfs(u):
        if state[u] == 1:
            return False
        if state[u] == 2:
            return True
        if not adj[u]:
            return u == destination
        state[u] = 1
        for v in adj[u]:
            if not dfs(v):
                return False
        state[u] = 2
        return True

    return dfs(source)


def solve_1135(n, connections):
    parent = list(range(n + 1))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    total = 0
    used = 0
    for u, v, cost in sorted(connections, key=lambda e: e[2]):
        ru, rv = find(u), find(v)
        if ru != rv:
            parent[rv] = ru
            total += cost
            used += 1
            if used == n - 1:
                return total
    return -1 if n > 1 else 0


def solve_1765(isWater):
    R, C = len(isWater), len(isWater[0])
    height = [[-1] * C for _ in range(R)]
    q = deque()
    for r in range(R):
        for c in range(C):
            if isWater[r][c] == 1:
                height[r][c] = 0
                q.append((r, c))
    while q:
        r, c = q.popleft()
        nh = height[r][c] + 1
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < R and 0 <= nc < C and height[nr][nc] == -1:
                height[nr][nc] = nh
                q.append((nr, nc))
    return height


def solve_2093(n, highways, discounts):
    adj = [[] for _ in range(n)]
    for u, v, w in highways:
        adj[u].append((v, w))
        adj[v].append((u, w))
    INF = 10**18
    dist = [[INF] * (discounts + 1) for _ in range(n)]
    dist[0][0] = 0
    pq = [(0, 0, 0)]
    while pq:
        d, u, used = heapq.heappop(pq)
        if d > dist[u][used]:
            continue
        if u == n - 1:
            return d
        for v, w in adj[u]:
            nd = d + w
            if nd < dist[v][used]:
                dist[v][used] = nd
                heapq.heappush(pq, (nd, v, used))
            if used < discounts:
                nd_disc = d + w // 2
                if nd_disc < dist[v][used + 1]:
                    dist[v][used + 1] = nd_disc
                    heapq.heappush(pq, (nd_disc, v, used + 1))
    return -1


def solve_2203(n, edges, src1, src2, dest):
    adj = [[] for _ in range(n)]
    rev = [[] for _ in range(n)]
    for u, v, w in edges:
        adj[u].append((v, w))
        rev[v].append((u, w))

    INF = 10**18

    def dijkstra(graph, start):
        dist = [INF] * n
        dist[start] = 0
        pq = [(0, start)]
        while pq:
            d, u = heapq.heappop(pq)
            if d > dist[u]:
                continue
            for v, w in graph[u]:
                nd = d + w
                if nd < dist[v]:
                    dist[v] = nd
                    heapq.heappush(pq, (nd, v))
        return dist

    d1 = dijkstra(adj, src1)
    d2 = dijkstra(adj, src2)
    dd = dijkstra(rev, dest)
    best = INF
    for v in range(n):
        if d1[v] < INF and d2[v] < INF and dd[v] < INF:
            best = min(best, d1[v] + d2[v] + dd[v])
    return best if best < INF else -1


def solve_3027(points):
    pts = sorted(points, key=lambda p: (p[0], -p[1]))
    n = len(pts)
    ans = 0
    for i in range(n):
        y_top = pts[i][1]
        max_y = -(10**18)
        for j in range(i + 1, n):
            yj = pts[j][1]
            if max_y < yj <= y_top:
                ans += 1
                max_y = yj
    return ans


def solve_3241(edges):
    n = len(edges) + 1
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)

    def wt(node):
        return 2 if node % 2 == 0 else 1

    # Iterative post-order & pre-order re-rooting DP
    parent = [-1] * n
    order = []
    q = deque([0])
    visited = [False] * n
    visited[0] = True
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            if not visited[v]:
                visited[v] = True
                parent[v] = u
                q.append(v)

    # down1[u] = (best_dist, child), down2[u] = second best
    down1 = [(0, -1)] * n
    down2 = [(0, -1)] * n
    for u in reversed(order):
        b1 = (0, -1)
        b2 = (0, -1)
        for v in adj[u]:
            if v == parent[u]:
                continue
            cand = (down1[v][0] + wt(v), v)
            if cand[0] > b1[0]:
                b2 = b1
                b1 = cand
            elif cand[0] > b2[0]:
                b2 = cand
        down1[u] = b1
        down2[u] = b2

    up = [0] * n
    ans = [0] * n
    for u in order:
        ans[u] = max(up[u], down1[u][0])
        for v in adj[u]:
            if v == parent[u]:
                continue
            best_from_u = down2[u][0] if down1[u][1] == v else down1[u][0]
            up[v] = max(up[u], best_from_u) + wt(u)
    return ans


def solve_3493(properties, k):
    n = len(properties)
    sets = [set(p) for p in properties]
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    comps = n
    for i in range(n):
        for j in range(i + 1, n):
            if len(sets[i] & sets[j]) >= k:
                ri, rj = find(i), find(j)
                if ri != rj:
                    parent[rj] = ri
                    comps -= 1
    return comps


def solve_3531(n, buildings):
    INF = 10**9
    row_min = defaultdict(lambda: INF)
    row_max = defaultdict(lambda: -INF)
    col_min = defaultdict(lambda: INF)
    col_max = defaultdict(lambda: -INF)
    for x, y in buildings:
        row_min[x] = min(row_min[x], y)
        row_max[x] = max(row_max[x], y)
        col_min[y] = min(col_min[y], x)
        col_max[y] = max(col_max[y], x)
    ans = 0
    for x, y in buildings:
        if row_min[x] < y < row_max[x] and col_min[y] < x < col_max[y]:
            ans += 1
    return ans


def solve_3532(n, nums, maxDiff, queries):
    comp = [0] * n
    for i in range(1, n):
        comp[i] = comp[i - 1] + (1 if nums[i] - nums[i - 1] > maxDiff else 0)
    return [comp[u] == comp[v] for u, v in queries]


def solve_3534(n, nums, maxDiff, queries):
    order = sorted(range(n), key=lambda i: nums[i])
    pos_of = [0] * n
    for pos, node in enumerate(order):
        pos_of[node] = pos
    svals = [nums[node] for node in order]

    LOG = 18
    jump = [[0] * n for _ in range(LOG)]
    r = 0
    for l in range(n):
        while r + 1 < n and svals[r + 1] - svals[l] <= maxDiff:
            r += 1
        jump[0][l] = r
    for b in range(1, LOG):
        for i in range(n):
            jump[b][i] = jump[b - 1][jump[b - 1][i]]

    ans = []
    for u, v in queries:
        if u == v:
            ans.append(0)
            continue
        pu, pv = pos_of[u], pos_of[v]
        if pu > pv:
            pu, pv = pv, pu
        if abs(nums[u] - nums[v]) <= maxDiff:
            ans.append(1)
            continue
        if jump[LOG - 1][pu] < pv:
            ans.append(-1)
            continue
        steps = 0
        cur = pu
        for b in range(LOG - 1, -1, -1):
            if jump[b][cur] < pv:
                cur = jump[b][cur]
                steps += 1 << b
        ans.append(steps + 1)
    return ans


def solve_3548(grid):
    R, C = len(grid), len(grid[0])
    total = sum(sum(row) for row in grid)

    def check_horiz(g):
        r_len, c_len = len(g), len(g[0])
        seen = set()
        cur = 0
        for r in range(r_len - 1):
            row = g[r]
            cur += sum(row)
            seen.update(row)
            diff = 2 * cur - total
            if diff == 0:
                return True
            if diff > 0:
                if r == 0 and c_len == 1:
                    continue
                if r == 0:
                    if g[0][0] == diff or g[0][-1] == diff:
                        return True
                elif c_len == 1:
                    if g[0][0] == diff or g[r][0] == diff:
                        return True
                elif diff in seen:
                    return True
        return False

    if check_horiz(grid) or check_horiz(grid[::-1]):
        return True
    trans = [[grid[r][c] for r in range(R)] for c in range(C)]
    return check_horiz(trans) or check_horiz(trans[::-1])


def solve_3546(grid):
    R, C = len(grid), len(grid[0])
    row_sums = [sum(row) for row in grid]
    total = sum(row_sums)
    if total % 2 != 0:
        return False
    half = total // 2
    acc = 0
    for r in range(R - 1):
        acc += row_sums[r]
        if acc == half:
            return True
    col_sums = [sum(grid[r][c] for r in range(R)) for c in range(C)]
    acc = 0
    for c in range(C - 1):
        acc += col_sums[c]
        if acc == half:
            return True
    return False


assert solve_3378([2, 4, 8, 3, 9], 5) == 4
assert solve_3378([2, 4, 8, 3, 9, 12], 10) == 2
assert solve_3553([[0, 1, 2], [1, 2, 3], [1, 3, 5], [1, 4, 4], [2, 5, 6]], [[2, 3, 4], [0, 2, 5]]) == [12, 11]
assert solve_3494([1, 5, 2, 4], [5, 1, 4, 2]) == 110
assert solve_3495([[1, 2], [2, 4]]) == 3
assert solve_3495([[2, 6]]) == 4
assert solve_3500([3, 1, 4], [4, 6, 6], 1) == 110
assert solve_3500([4, 8, 5, 1, 14, 2, 2, 12, 1], [7, 2, 8, 4, 2, 2, 1, 1, 2], 7) == 985
assert solve_3538(10, 4, 1, [0, 3, 8, 10], [5, 8, 3, 6]) == 62
assert solve_3538(5, 5, 1, [0, 1, 2, 3, 5], [8, 3, 9, 3, 3]) == 34
assert solve_850([[0, 0, 2, 2], [1, 0, 2, 3], [1, 0, 3, 1]]) == 6
assert solve_2203(6, [[0, 2, 2], [0, 5, 6], [1, 0, 3], [1, 4, 5], [2, 1, 1], [2, 3, 3], [2, 3, 4], [3, 4, 2], [4, 5, 1]], 0, 1, 5) == 9
assert solve_3241([[0, 1], [0, 2]]) == [2, 4, 3]
assert solve_3241([[2, 4], [0, 1], [2, 3], [0, 2]]) == [4, 6, 3, 5, 5]
assert solve_3534(5, [1, 8, 3, 4, 2], 3, [[0, 3], [2, 4]]) == [1, 1]
assert solve_3534(5, [5, 3, 1, 9, 10], 2, [[0, 1], [0, 2], [2, 3], [4, 3]]) == [1, 2, -1, 1]
assert solve_3548([[1, 4], [2, 3]]) is True
assert solve_3548([[1, 2], [3, 4]]) is True
assert solve_3548([[1, 2, 4], [2, 3, 5]]) is False


PROBLEMS_PART4 = [
    {
        "slug": "count-connected-components-in-lcm-graph",
        "title": "Count Connected Components in LCM Graph",
        "difficulty": "hard",
        "tags": ["Array", "Hash Table", "Math", "Union Find", "Number Theory"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an array of integers `nums` of size `n` and a positive integer `threshold`.\n\n"
            "There is a graph consisting of `n` nodes with the `i`-th node having a value of `nums[i]`. Two nodes `i` and `j` are connected by an undirected edge if `lcm(nums[i], nums[j]) <= threshold`.\n\n"
            "Return the number of **connected components** in this graph.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 10^5`\n"
            "- `1 <= nums[i] <= 10^9`, all elements of `nums` are distinct.\n"
            "- `1 <= threshold <= 2 * 10^5`"
        ),
        "function_name": "countComponents",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "threshold", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 10^5", "All elements distinct", "1 <= threshold <= 2 * 10^5"],
        "hints": ["Numbers > threshold are isolated; for each x <= threshold, union x with all multiples 2*x, 3*x, ... <= threshold."],
        "acceptance_rate": 41.3,
        "total_submissions": 18000,
        "display_order": 2181,
        "test_cases": make_cases(solve_3378, [
            ({"nums": [2, 4, 8, 3, 9], "threshold": 5}, True, "Only {2, 4} has LCM <= 5, giving 4 components."),
            ({"nums": [2, 4, 8, 3, 9, 12], "threshold": 10}, True, "{2, 4, 8, 3, 9} merge via lcm(2,3)=6 <= 10, while 12 > 10 remains isolated."),
            ({"nums": [1, 2, 3, 4, 5], "threshold": 5}, False),
            ({"nums": [6, 7, 11, 13], "threshold": 10}, False),
            ({"nums": [3, 6, 9, 12], "threshold": 12}, False),
            ({"nums": [2, 3, 5, 7, 11], "threshold": 30}, False),
            ({"nums": [100], "threshold": 50}, False),
            ({"nums": [4, 6, 10, 15, 25], "threshold": 30}, False),
            ({"nums": [2, 5, 10, 20, 40], "threshold": 20}, False),
            ({"nums": [12, 18, 24, 36, 72], "threshold": 72}, False),
        ]),
    },
    {
        "slug": "minimum-weighted-subgraph-with-the-required-paths-ii",
        "title": "Minimum Weighted Subgraph With the Required Paths II",
        "difficulty": "hard",
        "tags": ["Tree", "Depth-First Search", "Binary Lifting", "Shortest Path"],
        "companies": ["Google", "Uber"],
        "description": (
            "You are given an undirected weighted **tree** with `n` nodes labeled `0` to `n - 1`, represented by `edges` where `edges[i] = [u_i, v_i, w_i]`.\n\n"
            "You are also given a 2D array `queries`, where `queries[j] = [src1_j, src2_j, dest_j]`.\n\n"
            "For each query, return the **minimum total weight** of a connected subtree (subgraph) that allows `dest_j` to be reached from both `src1_j` and `src2_j`.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 10^5`, `edges.length == n - 1`\n"
            "- `1 <= w_i <= 10^4`, `1 <= queries.length <= 10^5`"
        ),
        "function_name": "minimumWeight",
        "params": [{"name": "edges", "type": "integer[][]"}, {"name": "queries", "type": "integer[][]"}],
        "return_type": "long[]",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 10^5", "edges forms a tree", "1 <= queries.length <= 10^5"],
        "hints": ["The minimum Steiner tree over 3 nodes in a tree equals (dist(a,b) + dist(b,c) + dist(a,c)) / 2 computed via Binary Lifting LCA."],
        "acceptance_rate": 42.7,
        "total_submissions": 11000,
        "display_order": 2182,
        "test_cases": make_cases(solve_3553, [
            ({"edges": [[0, 1, 2], [1, 2, 3], [1, 3, 5], [1, 4, 4], [2, 5, 6]], "queries": [[2, 3, 4], [0, 2, 5]]}, True, "Steiner tree weights for queries are [12, 11]."),
            ({"edges": [[0, 1, 5], [0, 2, 5]], "queries": [[1, 2, 0]]}, True, "Connecting leaves 1 and 2 to root 0 takes both edges (weight 10)."),
            ({"edges": [[0, 1, 10]], "queries": [[0, 1, 1], [0, 0, 1]]}, False),
            ({"edges": [[0, 1, 3], [1, 2, 4], [2, 3, 5]], "queries": [[0, 3, 2], [1, 3, 0], [0, 1, 2]]}, False),
            ({"edges": [[0, 1, 1], [1, 2, 5], [1, 3, 3], [2, 4, 4]], "queries": [[0, 1, 2], [2, 3, 4]]}, False),
            ({"edges": [[0, 1, 2], [0, 2, 4], [0, 3, 6], [0, 4, 8]], "queries": [[1, 2, 3], [2, 3, 4]]}, False),
            ({"edges": [[0, 1, 7], [1, 2, 8], [1, 3, 9], [3, 4, 1], [3, 5, 2]], "queries": [[4, 5, 0], [2, 4, 5]]}, False),
            ({"edges": [[0, 1, 100], [1, 2, 200], [2, 3, 300], [3, 4, 400]], "queries": [[0, 4, 2], [1, 3, 4]]}, False),
            ({"edges": [[0, 1, 3], [0, 2, 5], [1, 3, 7], [1, 4, 2], [2, 5, 4]], "queries": [[3, 4, 5], [1, 2, 5]]}, False),
            ({"edges": [[0, 1, 6], [1, 2, 4], [2, 3, 5], [2, 4, 8], [4, 5, 2]], "queries": [[0, 3, 5], [1, 4, 3]]}, False),
        ]),
    },
    {
        "slug": "maximum-containers-on-a-ship",
        "title": "Maximum Containers on a Ship",
        "difficulty": "easy",
        "tags": ["Math"],
        "companies": ["Amazon"],
        "description": (
            "You are given a positive integer `n` representing an `n x n` cargo deck on a ship. Each cell on the deck can hold **one** container with a weight of **exactly** `w`.\n\n"
            "However, the total weight of all containers loaded onto the deck must not exceed the ship's maximum weight capacity, `maxWeight`.\n\n"
            "Return the **maximum** number of containers you can place onto the ship.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 1000`\n"
            "- `1 <= w <= 1000`\n"
            "- `1 <= maxWeight <= 10^9`"
        ),
        "function_name": "maxContainers",
        "params": [{"name": "n", "type": "integer"}, {"name": "w", "type": "integer"}, {"name": "maxWeight", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 1000", "1 <= w <= 1000", "1 <= maxWeight <= 10^9"],
        "hints": ["Take min(n * n, maxWeight // w)."],
        "acceptance_rate": 77.5,
        "total_submissions": 49000,
        "display_order": 2183,
        "test_cases": make_cases(solve_3492, [
            ({"n": 2, "w": 3, "maxWeight": 15}, True, "Deck holds 4 containers weighing 12 <= 15."),
            ({"n": 3, "w": 5, "maxWeight": 20}, True, "20 // 5 = 4 containers fit within weight capacity."),
            ({"n": 1, "w": 100, "maxWeight": 99}, False),
            ({"n": 10, "w": 1, "maxWeight": 1000}, False),
            ({"n": 1000, "w": 1000, "maxWeight": 1000000000}, False),
            ({"n": 5, "w": 10, "maxWeight": 250}, False),
            ({"n": 5, "w": 10, "maxWeight": 249}, False),
            ({"n": 4, "w": 7, "maxWeight": 100}, False),
            ({"n": 100, "w": 50, "maxWeight": 499999}, False),
            ({"n": 1, "w": 1, "maxWeight": 1}, False),
        ]),
    },
    {
        "slug": "find-the-minimum-amount-of-time-to-brew-potions",
        "title": "Find the Minimum Amount of Time to Brew Potions",
        "difficulty": "medium",
        "tags": ["Array", "Prefix Sum"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given two integer arrays, `skill` and `mana`, of length `n` and `m`, respectively.\n\n"
            "In a laboratory, `m` potions must be brewed sequentially by `n` wizards. Each potion must pass through every wizard from `0` to `n - 1` in order, with wizard `i` spending `skill[i] * mana[j]` time on potion `j`. Wizards must hand off each potion immediately upon finishing without synchronization waiting gaps once a potion starts.\n\n"
            "Return the **minimum** amount of time required for the potions to be brewed properly.\n\n"
            "### Constraints\n"
            "- `n == skill.length`, `m == mana.length`\n"
            "- `1 <= n, m <= 5000`, `1 <= mana[i], skill[i] <= 5000`"
        ),
        "function_name": "minTime",
        "params": [{"name": "skill", "type": "integer[]"}, {"name": "mana", "type": "integer[]"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= skill.length, mana.length <= 5000", "1 <= skill[i], mana[j] <= 5000"],
        "hints": ["Shift potion j's start time forward by max_i(mana[j-1] * pref_skill[i+1] - mana[j] * pref_skill[i])."],
        "acceptance_rate": 40.3,
        "total_submissions": 28000,
        "display_order": 2184,
        "test_cases": make_cases(solve_3494, [
            ({"skill": [1, 5, 2, 4], "mana": [5, 1, 4, 2]}, True, "Optimal staggered start times yield total completion time 110."),
            ({"skill": [1, 1, 1], "mana": [1, 1, 1]}, True, "Each wizard takes 1 unit per potion; completion at time 5."),
            ({"skill": [1, 2, 3, 4], "mana": [1, 2]}, False),
            ({"skill": [10], "mana": [2, 3, 5]}, False),
            ({"skill": [5, 1, 5], "mana": [4]}, False),
            ({"skill": [2, 4, 6, 8], "mana": [3, 1, 4, 2]}, False),
            ({"skill": [100, 1, 100], "mana": [5, 10, 5]}, False),
            ({"skill": [3, 3, 3, 3], "mana": [1, 2, 3, 4]}, False),
            ({"skill": [1, 10, 2, 20, 3], "mana": [4, 2, 6, 1]}, False),
            ({"skill": [500, 200, 300], "mana": [100, 400, 200]}, False),
        ]),
    },
    {
        "slug": "minimum-operations-to-make-array-elements-zero",
        "title": "Minimum Operations to Make Array Elements Zero",
        "difficulty": "hard",
        "tags": ["Math", "Bit Manipulation"],
        "companies": ["Google"],
        "description": (
            "You are given a 2D array `queries`, where `queries[i]` is of the form `[l, r]`. Each `queries[i]` defines an array `nums` consisting of integers from `l` to `r`, both inclusive.\n\n"
            "In one operation, you can:\n"
            "- Select two integers `a` and `b` from the array.\n"
            "- Replace them with `floor(a / 4)` and `floor(b / 4)`.\n\n"
            "Return the sum of minimum operations required to reduce all elements to zero across all queries.\n\n"
            "### Constraints\n"
            "- `1 <= queries.length <= 10^5`\n"
            "- `1 <= l < r <= 10^9`"
        ),
        "function_name": "minOperations",
        "params": [{"name": "queries", "type": "integer[][]"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= queries.length <= 10^5", "1 <= l < r <= 10^9"],
        "hints": ["Sum individual steps floor(log4(x)) + 1 over [l, r] by power-of-4 buckets, then return ceil(total_steps / 2)."],
        "acceptance_rate": 41.6,
        "total_submissions": 21000,
        "display_order": 2185,
        "test_cases": make_cases(solve_3495, [
            ({"queries": [[1, 2], [2, 4]]}, True, "Query [1,2] takes 1 op and [2,4] takes 2 ops."),
            ({"queries": [[2, 6]]}, True, "Individual counts sum to 8 -> ceil(8/2) = 4 operations."),
            ({"queries": [[1, 3]]}, False),
            ({"queries": [[4, 15]]}, False),
            ({"queries": [[1, 100]]}, False),
            ({"queries": [[1000, 5000], [1, 10], [16, 63]]}, False),
            ({"queries": [[1, 1000000000]]}, False),
            ({"queries": [[64, 255], [256, 1023]]}, False),
            ({"queries": [[10, 20], [30, 40], [50, 60]]}, False),
            ({"queries": [[999999990, 1000000000]]}, False),
        ]),
    },
    {
        "slug": "minimum-cost-to-divide-array-into-subarrays",
        "title": "Minimum Cost to Divide Array Into Subarrays",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Prefix Sum"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given two integer arrays, `nums` and `cost`, of the same size, and an integer `k`. You can divide `nums` into contiguous subarrays.\n\n"
            "The cost of the `i`-th subarray (1-indexed) consisting of elements `nums[l..r]` is:\n"
            "`(nums[0] + ... + nums[r] + k * i) * (cost[l] + ... + cost[r])`\n\n"
            "Return the **minimum total cost** possible from any valid division.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length == cost.length <= 1000`\n"
            "- `1 <= nums[i], cost[i], k <= 1000`"
        ),
        "function_name": "minimumCost",
        "params": [{"name": "nums", "type": "integer[]"}, {"name": "cost", "type": "integer[]"}, {"name": "k", "type": "integer"}],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length == cost.length <= 1000", "1 <= nums[i], cost[i], k <= 1000"],
        "hints": ["Each partition adds k * suffix_cost(start) to the total, eliminating the subarray order index i from DP."],
        "acceptance_rate": 38.4,
        "total_submissions": 14000,
        "display_order": 2186,
        "test_cases": make_cases(solve_3500, [
            ({"nums": [3, 1, 4], "cost": [4, 6, 6], "k": 1}, True, "Splitting into [3, 1] and [4] costs 50 + 60 = 110."),
            ({"nums": [4, 8, 5, 1, 14, 2, 2, 12, 1], "cost": [7, 2, 8, 4, 2, 2, 1, 1, 2], "k": 7}, True, "Optimal partition yields minimum total cost 985."),
            ({"nums": [5], "cost": [10], "k": 3}, False),
            ({"nums": [1, 1, 1, 1], "cost": [10, 10, 10, 10], "k": 1}, False),
            ({"nums": [10, 20, 30], "cost": [1, 2, 3], "k": 5}, False),
            ({"nums": [100, 1, 1, 100], "cost": [5, 50, 50, 5], "k": 2}, False),
            ({"nums": [2, 3, 5, 7, 11], "cost": [1, 4, 2, 8, 3], "k": 4}, False),
            ({"nums": [1000, 1000], "cost": [1000, 1000], "k": 1000}, False),
            ({"nums": [6, 2, 8, 4, 9, 1], "cost": [3, 7, 2, 8, 1, 6], "k": 10}, False),
            ({"nums": [1, 2, 3, 4, 5, 6, 7], "cost": [7, 6, 5, 4, 3, 2, 1], "k": 3}, False),
        ]),
    },
    {
        "slug": "find-closest-person",
        "title": "Find Closest Person",
        "difficulty": "easy",
        "tags": ["Math"],
        "companies": ["Amazon"],
        "description": (
            "You are given three integers `x`, `y`, and `z`, representing the positions of three people on a number line:\n"
            "- `x` is the position of Person 1.\n"
            "- `y` is the position of Person 2.\n"
            "- `z` is the position of Person 3, who does not move.\n\n"
            "Both Person 1 and Person 2 move toward Person 3 at the **same** speed. Determine which person reaches Person 3 **first**:\n"
            "- Return `1` if Person 1 arrives first.\n"
            "- Return `2` if Person 2 arrives first.\n"
            "- Return `0` if both arrive at the **same** time.\n\n"
            "### Constraints\n"
            "- `1 <= x, y, z <= 100`"
        ),
        "function_name": "findClosest",
        "params": [{"name": "x", "type": "integer"}, {"name": "y", "type": "integer"}, {"name": "z", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= x, y, z <= 100"],
        "hints": ["Compare abs(x - z) against abs(y - z)."],
        "acceptance_rate": 85.4,
        "total_submissions": 72000,
        "display_order": 2187,
        "test_cases": make_cases(solve_3516, [
            ({"x": 2, "y": 7, "z": 4}, True, "Person 1 is 2 steps away while Person 2 is 3 steps away."),
            ({"x": 2, "y": 5, "z": 6}, True, "Person 2 is only 1 step away from 6."),
            ({"x": 1, "y": 5, "z": 3}, False),
            ({"x": 5, "y": 5, "z": 5}, False),
            ({"x": 1, "y": 100, "z": 50}, False),
            ({"x": 100, "y": 1, "z": 60}, False),
            ({"x": 10, "y": 30, "z": 20}, False),
            ({"x": 45, "y": 44, "z": 44}, False),
            ({"x": 12, "y": 98, "z": 55}, False),
            ({"x": 3, "y": 9, "z": 6}, False),
        ]),
    },
    {
        "slug": "merge-operations-for-minimum-travel-time",
        "title": "Merge Operations for Minimum Travel Time",
        "difficulty": "hard",
        "tags": ["Array", "Dynamic Programming", "Prefix Sum"],
        "companies": ["Google"],
        "description": (
            "You are given a straight road of length `l` km, integers `n` and `k`, and two integer arrays `position` and `time` of length `n` (`position[0] = 0`, `position[n - 1] = l`, strictly increasing).\n\n"
            "You must perform **exactly** `k` merge operations. In one operation, choose any sign at index `i` (`0 < i < n - 1`), add `time[i]` to `time[i + 1]`, and remove sign `i`. After all merges, total travel time is `sum((pos[j+1] - pos[j]) * cur_time[j])`.\n\n"
            "Return the **minimum** total travel time.\n\n"
            "### Constraints\n"
            "- `1 <= l <= 10^5`, `2 <= n <= min(l + 1, 50)`\n"
            "- `0 <= k <= min(n - 2, 10)`, `1 <= time[i] <= 100`"
        ),
        "function_name": "minTravelTime",
        "params": [
            {"name": "l", "type": "integer"},
            {"name": "n", "type": "integer"},
            {"name": "k", "type": "integer"},
            {"name": "position", "type": "integer[]"},
            {"name": "time", "type": "integer[]"},
        ],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 50", "0 <= k <= min(n - 2, 10)", "1 <= time[i] <= 100"],
        "hints": ["DP state (cur_kept_idx, merges_used, rate_start_idx) using prefix sums of `time`."],
        "acceptance_rate": 39.4,
        "total_submissions": 13000,
        "display_order": 2188,
        "test_cases": make_cases(solve_3538, [
            ({"l": 10, "n": 4, "k": 1, "position": [0, 3, 8, 10], "time": [5, 8, 3, 6]}, True, "Merge index 1 into 2: (8-0)*5 + (10-8)*(8+3) = 62."),
            ({"l": 5, "n": 5, "k": 1, "position": [0, 1, 2, 3, 5], "time": [8, 3, 9, 3, 3]}, True, "Optimal 1 merge produces travel time 34."),
            ({"l": 5, "n": 2, "k": 0, "position": [0, 5], "time": [4, 7]}, False),
            ({"l": 10, "n": 4, "k": 2, "position": [0, 2, 5, 10], "time": [3, 6, 4, 2]}, False),
            ({"l": 12, "n": 5, "k": 2, "position": [0, 3, 6, 9, 12], "time": [10, 5, 2, 8, 1]}, False),
            ({"l": 20, "n": 6, "k": 3, "position": [0, 4, 8, 12, 16, 20], "time": [1, 10, 2, 9, 3, 5]}, False),
            ({"l": 15, "n": 5, "k": 0, "position": [0, 2, 7, 11, 15], "time": [4, 2, 6, 3, 8]}, False),
            ({"l": 8, "n": 4, "k": 1, "position": [0, 1, 7, 8], "time": [9, 1, 8, 2]}, False),
            ({"l": 30, "n": 6, "k": 2, "position": [0, 5, 10, 15, 22, 30], "time": [2, 8, 4, 7, 3, 5]}, False),
            ({"l": 100, "n": 7, "k": 4, "position": [0, 10, 25, 40, 60, 80, 100], "time": [5, 3, 8, 2, 7, 4, 6]}, False),
        ]),
    },
    {
        "slug": "max-sum-of-rectangle-no-larger-than-k",
        "title": "Max Sum of Rectangle No Larger Than K",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Matrix", "Prefix Sum"],
        "companies": ["Google", "Meta", "Amazon"],
        "description": (
            "Given an `m x n` matrix `matrix` and an integer `k`, return the max sum of a rectangle in the matrix such that its sum is **no larger than** `k`.\n\n"
            "It is **guaranteed** that there will be a rectangle with a sum no larger than `k`.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 100`\n"
            "- `-100 <= matrix[i][j] <= 100`\n"
            "- `-10^5 <= k <= 10^5`"
        ),
        "function_name": "maxSumSubmatrix",
        "params": [{"name": "matrix", "type": "integer[][]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 100", "-100 <= matrix[i][j] <= 100", "-10^5 <= k <= 10^5"],
        "hints": ["Fix row pair [r1, r2], collapse columns to 1D sums, and maintain sorted prefix sums using binary search for pref - k."],
        "acceptance_rate": 44.3,
        "total_submissions": 195000,
        "display_order": 2189,
        "test_cases": make_cases(solve_363, [
            ({"matrix": [[1, 0, 1], [0, -2, 3]], "k": 2}, True, "Submatrix [[0, 1], [-2, 3]] sums to 2."),
            ({"matrix": [[2, 2, -1]], "k": 3}, True, "Whole row sums to 3."),
            ({"matrix": [[2, 2, -1]], "k": 0}, False),
            ({"matrix": [[-1, -2], [-3, -4]], "k": -2}, False),
            ({"matrix": [[5, -4, -3, 4], [-3, -4, 4, 5], [5, 1, 5, -4]], "k": 8}, False),
            ({"matrix": [[10]], "k": 10}, False),
            ({"matrix": [[1, 2, 3], [4, 5, 6], [7, 8, 9]], "k": 20}, False),
            ({"matrix": [[1, -1, 2], [3, -2, 4], [-1, 5, -3]], "k": 5}, False),
            ({"matrix": [[4, -2, 5, -1], [-3, 6, -4, 2]], "k": 7}, False),
            ({"matrix": [[0, 0], [0, 0]], "k": 10}, False),
        ]),
    },
    {
        "slug": "rectangle-area-ii",
        "title": "Rectangle Area II",
        "difficulty": "hard",
        "tags": ["Array", "Segment Tree", "Line Sweep"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given a 2D array of axis-aligned `rectangles`. Each `rectangle[i] = [x_i1, y_i1, x_i2, y_i2]` denotes the `i`-th rectangle where `(x_i1, y_i1)` is the bottom-left corner and `(x_i2, y_i2)` is the top-right corner.\n\n"
            "Calculate the **total area** covered by all `rectangles` in the plane. Any area covered by two or more rectangles should only be counted **once**.\n\n"
            "Return the total area **modulo** `10^9 + 7`.\n\n"
            "### Constraints\n"
            "- `1 <= rectangles.length <= 200`\n"
            "- `0 <= x_i1, y_i1, x_i2, y_i2 <= 10^9`"
        ),
        "function_name": "rectangleArea",
        "params": [{"name": "rectangles", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= rectangles.length <= 200", "0 <= coords <= 10^9"],
        "hints": ["Sweep along x-events maintaining covered y-intervals with coordinate compression."],
        "acceptance_rate": 54.6,
        "total_submissions": 61000,
        "display_order": 2190,
        "test_cases": make_cases(solve_850, [
            ({"rectangles": [[0, 0, 2, 2], [1, 0, 2, 3], [1, 0, 3, 1]]}, True, "Total union area of the 3 overlapping rectangles is 6."),
            ({"rectangles": [[0, 0, 1000000000, 1000000000]]}, True, "10^18 mod (10^9 + 7) = 49."),
            ({"rectangles": [[0, 0, 1, 1]]}, False),
            ({"rectangles": [[0, 0, 2, 2], [0, 0, 2, 2]]}, False),
            ({"rectangles": [[0, 0, 3, 3], [5, 5, 8, 8]]}, False),
            ({"rectangles": [[0, 0, 4, 2], [1, 1, 3, 5], [2, 0, 6, 3]]}, False),
            ({"rectangles": [[0, 0, 10, 1], [0, 0, 1, 10]]}, False),
            ({"rectangles": [[1, 1, 4, 4], [2, 2, 5, 5], [3, 3, 6, 6]]}, False),
            ({"rectangles": [[10, 20, 30, 40], [20, 30, 40, 50]]}, False),
            ({"rectangles": [[0, 0, 5, 5], [1, 1, 4, 4], [2, 2, 3, 3]]}, False),
        ]),
    },
    {
        "slug": "largest-component-size-by-common-factor",
        "title": "Largest Component Size by Common Factor",
        "difficulty": "hard",
        "tags": ["Array", "Hash Table", "Math", "Union Find"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an integer array of unique positive integers `nums`. Consider the following graph:\n"
            "- There are `nums.length` nodes, labeled `nums[0]` to `nums[nums.length - 1]`.\n"
            "- There is an undirected edge between `nums[i]` and `nums[j]` if `nums[i]` and `nums[j]` share a common factor greater than `1`.\n\n"
            "Return the size of the **largest connected component** in the graph.\n\n"
            "### Constraints\n"
            "- `1 <= nums.length <= 2 * 10^4`\n"
            "- `1 <= nums[i] <= 10^5`\n"
            "- All values of `nums` are unique."
        ),
        "function_name": "largestComponentSize",
        "params": [{"name": "nums", "type": "integer[]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= nums.length <= 2 * 10^4", "1 <= nums[i] <= 10^5", "Unique elements"],
        "hints": ["Union each number nums[i] with every one of its prime factors in Disjoint Set Union."],
        "acceptance_rate": 41.0,
        "total_submissions": 95000,
        "display_order": 2191,
        "test_cases": make_cases(solve_952, [
            ({"nums": [4, 6, 15, 35]}, True, "4-6-15-35 forms one connected component of size 4."),
            ({"nums": [20, 50, 9, 63]}, True, "{20, 50} and {9, 63} form two components of size 2."),
            ({"nums": [2, 3, 6, 7, 4, 12, 21, 39]}, False),
            ({"nums": [1]}, False),
            ({"nums": [2, 3, 5, 7, 11]}, False),
            ({"nums": [1, 2, 4, 8, 16]}, False),
            ({"nums": [6, 10, 15]}, False),
            ({"nums": [12, 18, 25, 35, 49, 77]}, False),
            ({"nums": [30, 42, 70, 105]}, False),
            ({"nums": [14, 21, 35, 11, 22, 33]}, False),
        ]),
    },
    {
        "slug": "coloring-a-border",
        "title": "Coloring A Border",
        "difficulty": "medium",
        "tags": ["Array", "Depth-First Search", "Breadth-First Search", "Matrix"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given an `m x n` integer matrix `grid`, and three integers `row`, `col`, and `color`. Each value in the grid represents the color of the grid square at that location.\n\n"
            "Two squares are **connected** if they have the same color and share an edge. The **border** of a connected component consists of all squares in the component that are either on the boundary of the grid OR adjacent to a square not in the component.\n\n"
            "Color the border of the connected component that contains `grid[row][col]` with `color`, and return the final `grid`.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 50`\n"
            "- `1 <= grid[i][j], color <= 1000`\n"
            "- `0 <= row < m`, `0 <= col < n`"
        ),
        "function_name": "colorBorder",
        "params": [
            {"name": "grid", "type": "integer[][]"},
            {"name": "row", "type": "integer"},
            {"name": "col", "type": "integer"},
            {"name": "color", "type": "integer"},
        ],
        "return_type": "integer[][]",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 50", "1 <= grid[i][j], color <= 1000"],
        "hints": ["Find the entire connected component via BFS/DFS first, record border cells, then recolor only those border cells."],
        "acceptance_rate": 49.6,
        "total_submissions": 68000,
        "display_order": 2192,
        "test_cases": make_cases(solve_1034, [
            ({"grid": [[1, 1], [1, 2]], "row": 0, "col": 0, "color": 3}, True, "All three 1-cells touch either the grid edge or cell (1,1)=2."),
            ({"grid": [[1, 2, 2], [2, 3, 2]], "row": 0, "col": 1, "color": 3}, True, "The connected 2s at (0,1), (0,2), (1,2) form a border around 3."),
            ({"grid": [[1, 1, 1], [1, 1, 1], [1, 1, 1]], "row": 1, "col": 1, "color": 2}, False),
            ({"grid": [[1]], "row": 0, "col": 0, "color": 5}, False),
            ({"grid": [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]], "row": 1, "col": 1, "color": 9}, False),
            ({"grid": [[2, 2, 1], [2, 2, 2], [1, 2, 2]], "row": 0, "col": 0, "color": 4}, False),
            ({"grid": [[1, 2, 1], [1, 2, 2], [2, 2, 1]], "row": 1, "col": 1, "color": 2}, False),
            ({"grid": [[3, 3, 3], [3, 4, 3], [3, 3, 3]], "row": 0, "col": 0, "color": 7}, False),
            ({"grid": [[5, 5, 5, 5, 5], [5, 5, 5, 5, 5], [5, 5, 5, 5, 5]], "row": 1, "col": 2, "color": 8}, False),
            ({"grid": [[1, 2, 3], [4, 5, 6], [7, 8, 9]], "row": 1, "col": 1, "color": 10}, False),
        ]),
    },
    {
        "slug": "all-paths-from-source-lead-to-destination",
        "title": "All Paths from Source Lead to Destination",
        "difficulty": "medium",
        "tags": ["Graph", "Topological Sort", "Depth-First Search"],
        "companies": ["Google", "Bloomberg"],
        "description": (
            "Given the `edges` of a directed graph where `edges[i] = [a_i, b_i]` indicates there is a directed edge between nodes `a_i` and `b_i`, and two nodes `source` and `destination` of this graph, determine whether or not **all paths** starting from `source` eventually **end at** `destination`, that is:\n"
            "- At least one path exists from `source` to `destination`.\n"
            "- If a path exists from `source` to a node with no outgoing edges, then that node is equal to `destination`.\n"
            "- The number of possible paths from `source` to `destination` is a **finite** number.\n\n"
            "Return `true` if and only if all roads from `source` lead to `destination`.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 10^4`, `0 <= edges.length <= 10^4`\n"
            "- `0 <= source, destination < n`"
        ),
        "function_name": "leadsToDestination",
        "params": [
            {"name": "n", "type": "integer"},
            {"name": "edges", "type": "integer[][]"},
            {"name": "source", "type": "integer"},
            {"name": "destination", "type": "integer"},
        ],
        "return_type": "boolean",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 10^4", "0 <= edges.length <= 10^4"],
        "hints": ["Run 3-color DFS from source: fail on cycles, non-zero out-degree on destination, or dead-ends other than destination."],
        "acceptance_rate": 38.9,
        "total_submissions": 58000,
        "display_order": 2193,
        "test_cases": make_cases(solve_1059, [
            ({"n": 3, "edges": [[0, 1], [0, 2]], "source": 0, "destination": 2}, True, "Node 1 is a dead-end != 2."),
            ({"n": 4, "edges": [[0, 1], [0, 3], [1, 2], [2, 1]], "source": 0, "destination": 3}, True, "Cycle between 1 and 2 creates infinite paths."),
            ({"n": 4, "edges": [[0, 1], [0, 2], [1, 3], [2, 3]], "source": 0, "destination": 3}, False),
            ({"n": 1, "edges": [], "source": 0, "destination": 0}, False),
            ({"n": 2, "edges": [[0, 1], [1, 1]], "source": 0, "destination": 1}, False),
            ({"n": 3, "edges": [[0, 1], [1, 2], [2, 0]], "source": 0, "destination": 2}, False),
            ({"n": 5, "edges": [[0, 1], [1, 2], [2, 4], [0, 3], [3, 4]], "source": 0, "destination": 4}, False),
            ({"n": 3, "edges": [[0, 1], [1, 2]], "source": 0, "destination": 1}, False),
            ({"n": 4, "edges": [[0, 1], [1, 2], [2, 3], [0, 2]], "source": 0, "destination": 3}, False),
            ({"n": 2, "edges": [], "source": 0, "destination": 1}, False),
        ]),
    },
    {
        "slug": "connecting-cities-with-minimum-cost",
        "title": "Connecting Cities With Minimum Cost",
        "difficulty": "medium",
        "tags": ["Graph", "Minimum Spanning Tree", "Union Find"],
        "companies": ["Amazon", "Google"],
        "description": (
            "There are `n` cities labeled from `1` to `n`. You are given the integer `n` and an array `connections` where `connections[i] = [x_i, y_i, cost_i]` indicates that the cost of connecting two cities `x_i` and `y_i` (bidirectional connection) is `cost_i`.\n\n"
            "Return the **minimum cost** to connect all the `n` cities such that there is at least one path between each pair of cities. If it is **impossible** to connect all the `n` cities, return `-1`.\n\n"
            "### Constraints\n"
            "- `1 <= n <= 10^4`\n"
            "- `1 <= connections.length <= 10^4`, `0 <= cost_i <= 10^5`"
        ),
        "function_name": "minimumCost",
        "params": [{"name": "n", "type": "integer"}, {"name": "connections", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n <= 10^4", "1 <= connections.length <= 10^4", "0 <= cost_i <= 10^5"],
        "hints": ["Sort edges by cost and run Kruskal's MST algorithm with Union-Find."],
        "acceptance_rate": 61.8,
        "total_submissions": 105000,
        "display_order": 2194,
        "test_cases": make_cases(solve_1135, [
            ({"n": 3, "connections": [[1, 2, 5], [1, 3, 6], [2, 3, 1]]}, True, "Pick edges (2,3) cost 1 and (1,2) cost 5 -> total 6."),
            ({"n": 4, "connections": [[1, 2, 3], [3, 4, 4]]}, True, "Components {1,2} and {3,4} cannot be connected."),
            ({"n": 1, "connections": [[1, 1, 5]]}, False),
            ({"n": 4, "connections": [[1, 2, 1], [2, 3, 2], [3, 4, 3], [1, 4, 10], [2, 4, 4]]}, False),
            ({"n": 5, "connections": [[1, 2, 10], [2, 3, 20], [3, 4, 5], [4, 5, 1], [1, 5, 2], [2, 4, 3]]}, False),
            ({"n": 3, "connections": [[1, 2, 0], [2, 3, 0], [1, 3, 1]]}, False),
            ({"n": 6, "connections": [[1, 2, 4], [2, 3, 4], [4, 5, 4], [5, 6, 4], [1, 6, 4]]}, False),
            ({"n": 5, "connections": [[1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6]]}, False),
            ({"n": 4, "connections": [[1, 2, 100], [1, 3, 100], [1, 4, 100], [2, 3, 1], [3, 4, 1]]}, False),
            ({"n": 2, "connections": [[1, 2, 10], [1, 2, 4]]}, False),
        ]),
    },
    {
        "slug": "map-of-highest-peak",
        "title": "Map of Highest Peak",
        "difficulty": "medium",
        "tags": ["Array", "Breadth-First Search", "Matrix"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an integer matrix `isWater` of size `m x n` that represents a map of **land** and **water** cells (`0` is land, `1` is water).\n\n"
            "Assign each cell a non-negative integer height such that:\n"
            "- Each water cell has height `0`.\n"
            "- Adjacent cells differ in height by **at most** `1`.\n\n"
            "Maximize the maximum height across the grid by assigning every cell its shortest Manhattan distance to any water cell (`m x n` unique BFS assignment).\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 1000`\n"
            "- There is at least one water cell."
        ),
        "function_name": "highestPeak",
        "params": [{"name": "isWater", "type": "integer[][]"}],
        "return_type": "integer[][]",
        "comparison_mode": "exact",
        "constraints": ["1 <= m, n <= 1000", "At least one water cell exists"],
        "hints": ["Run multi-source BFS starting simultaneously from all water cells with height 0."],
        "acceptance_rate": 61.9,
        "total_submissions": 150000,
        "display_order": 2195,
        "test_cases": make_cases(solve_1765, [
            ({"isWater": [[0, 1], [0, 0]]}, True, "Water at (0,1)=0 gives neighbor heights [[1,0],[2,1]]."),
            ({"isWater": [[0, 0, 1], [1, 0, 0], [0, 0, 0]]}, True, "Multi-source BFS assigns unique optimal peak height 2 at (2,2)."),
            ({"isWater": [[1]]}, False),
            ({"isWater": [[1, 1], [1, 1]]}, False),
            ({"isWater": [[1, 0, 0, 0]]}, False),
            ({"isWater": [[0], [0], [0], [1]]}, False),
            ({"isWater": [[0, 0, 0], [0, 1, 0], [0, 0, 0]]}, False),
            ({"isWater": [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1]]}, False),
            ({"isWater": [[1, 0, 0], [0, 0, 0], [0, 0, 1]]}, False),
            ({"isWater": [[0, 0, 1, 0], [0, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1]]}, False),
        ]),
    },
    {
        "slug": "minimum-cost-to-reach-city-with-discounts",
        "title": "Minimum Cost to Reach City With Discounts",
        "difficulty": "medium",
        "tags": ["Graph", "Shortest Path", "Heap (Priority Queue)"],
        "companies": ["Google", "Uber", "Amazon"],
        "description": (
            "A series of highways connect `n` cities numbered from `0` to `n - 1`. You are given a 2D integer array `highways` where `highways[i] = [city1_i, city2_i, toll_i]` indicates there is a bidirectional highway connecting `city1_i` and `city2_i` with cost `toll_i`.\n\n"
            "You are given an integer `discounts` which represents the number of discounts you have. You can use a discount to traverse any highway for `floor(toll / 2)` (at most one discount per traversal).\n\n"
            "Return the **minimum cost** to go from city `0` to city `n - 1`, or `-1` if impossible.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 1000`, `1 <= highways.length <= 1000`\n"
            "- `0 <= discounts <= 500`, `0 <= toll_i <= 10^5`"
        ),
        "function_name": "minimumCost",
        "params": [{"name": "n", "type": "integer"}, {"name": "highways", "type": "integer[][]"}, {"name": "discounts", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 1000", "1 <= highways.length <= 1000", "0 <= discounts <= 500"],
        "hints": ["Run Dijkstra over state (city, discounts_used)."],
        "acceptance_rate": 53.7,
        "total_submissions": 24000,
        "display_order": 2196,
        "test_cases": make_cases(solve_2093, [
            ({"n": 5, "highways": [[0, 1, 4], [2, 1, 3], [1, 4, 11], [3, 2, 3], [3, 4, 2]], "discounts": 1}, True, "Halving highway (1,4) from 11 to 5 costs 4 + 5 = 9."),
            ({"n": 4, "highways": [[1, 3, 17], [1, 2, 7], [3, 2, 5], [0, 1, 6], [3, 0, 20]], "discounts": 20}, True, "Discount both (0,1) and (1,2) and (2,3) -> 3 + 3 + 2 = 8."),
            ({"n": 4, "highways": [[0, 1, 3], [2, 3, 2]], "discounts": 0}, False),
            ({"n": 2, "highways": [[0, 1, 15]], "discounts": 0}, False),
            ({"n": 2, "highways": [[0, 1, 15]], "discounts": 1}, False),
            ({"n": 3, "highways": [[0, 1, 10], [1, 2, 10], [0, 2, 25]], "discounts": 1}, False),
            ({"n": 5, "highways": [[0, 1, 100], [1, 2, 100], [2, 3, 100], [3, 4, 100]], "discounts": 2}, False),
            ({"n": 4, "highways": [[0, 1, 10], [1, 2, 20], [2, 3, 30], [0, 3, 100]], "discounts": 3}, False),
            ({"n": 3, "highways": [[0, 1, 5], [1, 2, 5]], "discounts": 10}, False),
            ({"n": 4, "highways": [[0, 1, 8], [0, 2, 5], [1, 3, 6], [2, 3, 12], [1, 2, 2]], "discounts": 1}, False),
        ]),
    },
    {
        "slug": "minimum-weighted-subgraph-with-the-required-paths",
        "title": "Minimum Weighted Subgraph With the Required Paths",
        "difficulty": "hard",
        "tags": ["Graph", "Shortest Path"],
        "companies": ["Google", "Uber"],
        "description": (
            "You are given an integer `n` denoting the number of nodes of a **weighted directed** graph. The nodes are numbered from `0` to `n - 1`.\n\n"
            "You are also given a 2D integer array `edges`, where `edges[i] = [from_i, to_i, weight_i]` denotes a directed edge from `from_i` to `to_i` with weight `weight_i`.\n\n"
            "Lastly, you are given three distinct integers `src1`, `src2`, and `dest`. Return the **minimum weight** of a subgraph such that it is possible to reach `dest` from both `src1` and `src2`, or `-1` if no such subgraph exists.\n\n"
            "### Constraints\n"
            "- `3 <= n <= 10^5`, `0 <= edges.length <= 10^5`\n"
            "- `1 <= weight_i <= 10^5`"
        ),
        "function_name": "minimumWeight",
        "params": [
            {"name": "n", "type": "integer"},
            {"name": "edges", "type": "integer[][]"},
            {"name": "src1", "type": "integer"},
            {"name": "src2", "type": "integer"},
            {"name": "dest", "type": "integer"},
        ],
        "return_type": "long",
        "comparison_mode": "exact",
        "constraints": ["3 <= n <= 10^5", "0 <= edges.length <= 10^5", "1 <= weight_i <= 10^5"],
        "hints": ["Run Dijkstra from src1, from src2, and from dest on the reversed graph; minimize d1[v] + d2[v] + d_rev[v] over all meeting nodes v."],
        "acceptance_rate": 38.4,
        "total_submissions": 52000,
        "display_order": 2197,
        "test_cases": make_cases(solve_2203, [
            ({"n": 6, "edges": [[0, 2, 2], [0, 5, 6], [1, 0, 3], [1, 4, 5], [2, 1, 1], [2, 3, 3], [2, 3, 4], [3, 4, 2], [4, 5, 1]], "src1": 0, "src2": 1, "dest": 5}, True, "Meeting at node 2 then sharing path 2->3->4->5 costs 9."),
            ({"n": 3, "edges": [[0, 1, 1], [2, 1, 1]], "src1": 0, "src2": 1, "dest": 2}, True, "Node 2 has no incoming path."),
            ({"n": 4, "edges": [[0, 2, 1], [1, 2, 2], [2, 3, 5]], "src1": 0, "src2": 1, "dest": 3}, False),
            ({"n": 4, "edges": [[0, 3, 4], [1, 3, 5], [0, 2, 1], [1, 2, 1], [2, 3, 2]], "src1": 0, "src2": 1, "dest": 3}, False),
            ({"n": 5, "edges": [[0, 1, 10], [1, 2, 10], [3, 4, 1]], "src1": 0, "src2": 3, "dest": 4}, False),
            ({"n": 5, "edges": [[0, 4, 20], [1, 4, 20], [0, 2, 2], [2, 3, 2], [1, 3, 2], [3, 4, 3]], "src1": 0, "src2": 1, "dest": 4}, False),
            ({"n": 3, "edges": [[0, 2, 5], [1, 2, 7]], "src1": 0, "src2": 1, "dest": 2}, False),
            ({"n": 6, "edges": [[0, 1, 1], [1, 5, 10], [2, 1, 2], [1, 3, 3], [3, 4, 2], [4, 5, 2]], "src1": 0, "src2": 2, "dest": 5}, False),
            ({"n": 4, "edges": [[0, 1, 3], [1, 2, 3], [2, 3, 3]], "src1": 0, "src2": 1, "dest": 3}, False),
            ({"n": 5, "edges": [[0, 2, 100], [1, 2, 100], [2, 4, 1], [0, 4, 50], [1, 4, 50]], "src1": 0, "src2": 1, "dest": 4}, False),
        ]),
    },
    {
        "slug": "find-the-number-of-ways-to-place-people-ii",
        "title": "Find the Number of Ways to Place People II",
        "difficulty": "hard",
        "tags": ["Array", "Math", "Geometry", "Sorting"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given a 2D array `points` of size `n x 2` representing integer coordinates of some points on a 2D-plane, where `points[i] = [x_i, y_i]`.\n\n"
            "We want to place Alice at point `A` and Bob at point `B` from `points` such that:\n"
            "- `A` is on the **upper left** side of `B` (`x_A <= x_B` and `y_A >= y_B`).\n"
            "- No other point lies **inside** or on the **border** of the rectangle spanned by `A` and `B`.\n\n"
            "Return the number of valid `(A, B)` pairs.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 1000`\n"
            "- `-10^9 <= x_i, y_i <= 10^9`, all points are distinct."
        ),
        "function_name": "numberOfPairs",
        "params": [{"name": "points", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["2 <= points.length <= 1000", "All points are distinct"],
        "hints": ["Sort points by (x ascending, y descending); for each Alice index i, track the running maximum y <= y_i among valid Bob candidates j > i."],
        "acceptance_rate": 47.6,
        "total_submissions": 25000,
        "display_order": 2198,
        "test_cases": make_cases(solve_3027, [
            ({"points": [[1, 1], [2, 2], [3, 3]]}, True, "No point is upper-left of another."),
            ({"points": [[6, 2], [4, 4], [2, 6]]}, True, "Pairs ((2,6),(4,4)) and ((4,4),(6,2)) are empty."),
            ({"points": [[3, 1], [1, 3], [1, 1]]}, False),
            ({"points": [[0, 5], [5, 0]]}, False),
            ({"points": [[0, 0], [0, 5], [5, 0], [5, 5]]}, False),
            ({"points": [[-10, 10], [-5, 5], [0, 0], [5, -5]]}, False),
            ({"points": [[1, 4], [2, 2], [3, 3], [4, 1]]}, False),
            ({"points": [[0, 10], [2, 10], [4, 10], [6, 10]]}, False),
            ({"points": [[5, 0], [5, 2], [5, 4], [5, 6]]}, False),
            ({"points": [[1, 6], [2, 4], [3, 5], [4, 2], [5, 1]]}, False),
        ]),
    },
    {
        "slug": "time-taken-to-mark-all-nodes",
        "title": "Time Taken to Mark All Nodes",
        "difficulty": "hard",
        "tags": ["Dynamic Programming", "Tree", "Depth-First Search"],
        "companies": ["Google"],
        "description": (
            "There exists an **undirected** tree with `n` nodes numbered `0` to `n - 1`. You are given a 2D integer array `edges` of length `n - 1`, where `edges[i] = [u_i, v_i]` indicates an edge between `u_i` and `v_i`.\n\n"
            "Initially all nodes are unmarked. After marking node `i` at time `0`, a node `x` gets marked at time `t + 1` if it has a marked neighbor at time `t` (for **odd** `x`), or `t + 2` (for **even** `x`).\n\n"
            "Return an array `times` where `times[i]` is the time when all nodes get marked if you start by marking node `i` at time `0`.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 10^5`\n"
            "- `edges.length == n - 1`"
        ),
        "function_name": "timeTaken",
        "params": [{"name": "edges", "type": "integer[][]"}],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 10^5", "edges forms a valid tree"],
        "hints": ["Edge weight into node v equals 1 if v is odd and 2 if v is even; compute longest directed paths from every node via re-rooting tree DP."],
        "acceptance_rate": 39.2,
        "total_submissions": 15000,
        "display_order": 2199,
        "test_cases": make_cases(solve_3241, [
            ({"edges": [[0, 1], [0, 2]]}, True, "Starting at 0, 1, and 2 takes [2, 4, 3]."),
            ({"edges": [[0, 1]]}, True, "From 0 -> 1 takes 1; from 1 -> 0 takes 2."),
            ({"edges": [[2, 4], [0, 1], [2, 3], [0, 2]]}, False),
            ({"edges": [[0, 1], [1, 2], [2, 3], [3, 4]]}, False),
            ({"edges": [[0, 1], [0, 2], [0, 3], [0, 4]]}, False),
            ({"edges": [[1, 0], [1, 2], [1, 3], [1, 4]]}, False),
            ({"edges": [[0, 2], [2, 4], [4, 1], [1, 3], [3, 5]]}, False),
            ({"edges": [[0, 1], [1, 2], [1, 3], [2, 4], [2, 5], [3, 6]]}, False),
            ({"edges": [[0, 3], [3, 1], [1, 4], [4, 2]]}, False),
            ({"edges": [[5, 0], [5, 1], [5, 2], [0, 3], [0, 4]]}, False),
        ]),
    },
    {
        "slug": "properties-graph",
        "title": "Properties Graph",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "Depth-First Search", "Union Find", "Graph"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given a 2D integer array `properties` having dimensions `n x m` and an integer `k`.\n\n"
            "Define `intersect(a, b)` as the number of **distinct** integers common to both `a` and `b`. Construct an undirected graph on nodes `0` to `n - 1` where an edge exists between `i` and `j` if `intersect(properties[i], properties[j]) >= k`.\n\n"
            "Return the number of **connected components** in the resulting graph.\n\n"
            "### Constraints\n"
            "- `1 <= n == properties.length <= 100`\n"
            "- `1 <= m == properties[i].length <= 100`\n"
            "- `1 <= properties[i][j] <= 100`, `1 <= k <= m`"
        ),
        "function_name": "numberOfComponents",
        "params": [{"name": "properties", "type": "integer[][]"}, {"name": "k", "type": "integer"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["1 <= n, m <= 100", "1 <= properties[i][j] <= 100", "1 <= k <= m"],
        "hints": ["Convert each row to a set, check pairs (i, j) with |set_i & set_j| >= k, and merge with Union-Find."],
        "acceptance_rate": 53.8,
        "total_submissions": 31000,
        "display_order": 2200,
        "test_cases": make_cases(solve_3493, [
            ({"properties": [[1, 2], [1, 1], [3, 4], [4, 5], [5, 6], [7, 7]], "k": 1}, True, "Three components: {0,1}, {2,3,4}, and {5}."),
            ({"properties": [[1, 2, 3], [2, 3, 4], [4, 3, 5]], "k": 2}, True, "{0, 1} shares {2,3} and {1, 2} shares {3,4}, forming 1 component."),
            ({"properties": [[1, 1], [1, 1]], "k": 2}, False),
            ({"properties": [[1, 2, 3]], "k": 1}, False),
            ({"properties": [[1, 2], [3, 4], [5, 6]], "k": 1}, False),
            ({"properties": [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6], [1, 6, 7, 8]], "k": 3}, False),
            ({"properties": [[5, 5, 5], [5, 6, 7], [7, 8, 9]], "k": 1}, False),
            ({"properties": [[10, 20, 30], [10, 20, 40], [20, 30, 50], [10, 40, 60]], "k": 2}, False),
            ({"properties": [[1, 2, 3], [4, 5, 6], [1, 4, 7]], "k": 1}, False),
            ({"properties": [[2, 4, 6, 8], [1, 3, 5, 7], [2, 3, 6, 7]], "k": 2}, False),
        ]),
    },
    {
        "slug": "count-covered-buildings",
        "title": "Count Covered Buildings",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "Sorting"],
        "companies": ["Amazon", "Google"],
        "description": (
            "You are given a positive integer `n`, representing an `n x n` city. You are also given a 2D grid `buildings`, where `buildings[i] = [x, y]` denotes a unique building located at coordinates `[x, y]`.\n\n"
            "A building is **covered** if there is at least one building in all **four directions**: left, right, above, and below on its shared row or column.\n\n"
            "Return the number of **covered** buildings.\n\n"
            "### Constraints\n"
            "- `2 <= n <= 10^5`\n"
            "- `1 <= buildings.length <= 10^5`, `1 <= x, y <= n`"
        ),
        "function_name": "countCoveredBuildings",
        "params": [{"name": "n", "type": "integer"}, {"name": "buildings", "type": "integer[][]"}],
        "return_type": "integer",
        "comparison_mode": "exact",
        "constraints": ["2 <= n <= 10^5", "1 <= buildings.length <= 10^5"],
        "hints": ["Track the minimum and maximum y coordinate per x (row), and minimum and maximum x coordinate per y (column)."],
        "acceptance_rate": 41.9,
        "total_submissions": 29000,
        "display_order": 2201,
        "test_cases": make_cases(solve_3531, [
            ({"n": 3, "buildings": [[1, 2], [2, 2], [3, 2], [2, 1], [2, 3]]}, True, "Only the center building [2, 2] has buildings on all 4 sides."),
            ({"n": 3, "buildings": [[1, 1], [1, 2], [2, 1], [2, 2]]}, True, "Corner buildings lack neighbors on outer sides."),
            ({"n": 5, "buildings": [[1, 3], [3, 2], [3, 3], [3, 5], [5, 3]]}, False),
            ({"n": 4, "buildings": [[2, 2]]}, False),
            ({"n": 5, "buildings": [[1, 1], [1, 5], [5, 1], [5, 5], [3, 3], [1, 3], [5, 3], [3, 1], [3, 5]]}, False),
            ({"n": 4, "buildings": [[2, 1], [2, 2], [2, 3], [2, 4], [1, 2], [3, 2], [1, 3], [4, 3]]}, False),
            ({"n": 6, "buildings": [[1, 2], [6, 2], [1, 4], [6, 4], [3, 1], [3, 6], [3, 2], [3, 4]]}, False),
            ({"n": 10, "buildings": [[5, 5], [5, 1], [5, 10], [1, 5], [10, 5], [4, 5], [4, 2], [4, 8]]}, False),
            ({"n": 3, "buildings": [[1, 2], [2, 1], [2, 3], [3, 2]]}, False),
            ({"n": 7, "buildings": [[1, 4], [7, 4], [4, 1], [4, 7], [4, 4], [4, 5], [2, 5], [6, 5]]}, False),
        ]),
    },
    {
        "slug": "path-existence-queries-in-a-graph-i",
        "title": "Path Existence Queries in a Graph I",
        "difficulty": "medium",
        "tags": ["Array", "Hash Table", "Binary Search", "Union Find", "Graph"],
        "companies": ["Google", "Amazon"],
        "description": (
            "You are given an integer `n` representing the number of nodes in a graph, labeled from `0` to `n - 1`.\n\n"
            "You are also given an integer array `nums` of length `n` sorted in **non-decreasing** order, and an integer `maxDiff`. An undirected edge exists between nodes `i` and `j` if the absolute difference between `nums[i]` and `nums[j]` is at most `maxDiff`.\n\n"
            "You are also given a 2D integer array `queries`. For each `queries[i] = [u_i, v_i]`, determine whether there exists a path between `u_i` and `v_i`.\n\n"
            "Return a boolean array `answer` where `answer[i]` is `true` if a path exists, and `false` otherwise.\n\n"
            "### Constraints\n"
            "- `1 <= n == nums.length <= 10^5`, `nums` is sorted non-decreasing.\n"
            "- `0 <= nums[i], maxDiff <= 10^5`, `1 <= queries.length <= 10^5`"
        ),
        "function_name": "pathExistenceQueries",
        "params": [
            {"name": "n", "type": "integer"},
            {"name": "nums", "type": "integer[]"},
            {"name": "maxDiff", "type": "integer"},
            {"name": "queries", "type": "integer[][]"},
        ],
        "return_type": "boolean[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= n == nums.length <= 10^5", "nums is non-decreasing", "0 <= maxDiff <= 10^5"],
        "hints": ["Because nums is sorted, connected components are contiguous ranges split wherever nums[i] - nums[i - 1] > maxDiff."],
        "acceptance_rate": 56.2,
        "total_submissions": 34000,
        "display_order": 2202,
        "test_cases": make_cases(solve_3532, [
            ({"n": 2, "nums": [1, 3], "maxDiff": 1, "queries": [[0, 0], [0, 1]]}, True, "Node 0 reaches itself; gap 3 - 1 = 2 > 1 disconnects node 1."),
            ({"n": 4, "nums": [2, 5, 6, 8], "maxDiff": 2, "queries": [[0, 1], [0, 2], [1, 3], [2, 3]]}, True, "Node 0 is isolated; {1, 2, 3} form one connected component."),
            ({"n": 5, "nums": [1, 2, 3, 4, 5], "maxDiff": 1, "queries": [[0, 4], [1, 3]]}, False),
            ({"n": 5, "nums": [1, 10, 20, 30, 40], "maxDiff": 5, "queries": [[0, 1], [2, 2], [3, 4]]}, False),
            ({"n": 1, "nums": [5], "maxDiff": 0, "queries": [[0, 0]]}, False),
            ({"n": 6, "nums": [1, 2, 5, 6, 10, 11], "maxDiff": 1, "queries": [[0, 1], [1, 2], [2, 3], [4, 5], [0, 5]]}, False),
            ({"n": 4, "nums": [5, 5, 5, 5], "maxDiff": 0, "queries": [[0, 3], [1, 2]]}, False),
            ({"n": 6, "nums": [0, 3, 6, 10, 12, 15], "maxDiff": 3, "queries": [[0, 2], [2, 3], [3, 5], [0, 5]]}, False),
            ({"n": 3, "nums": [10, 20, 30], "maxDiff": 10, "queries": [[0, 2], [2, 0], [1, 2]]}, False),
            ({"n": 5, "nums": [1, 4, 7, 8, 12], "maxDiff": 2, "queries": [[0, 1], [2, 3], [3, 4], [1, 4]]}, False),
        ]),
    },
    {
        "slug": "path-existence-queries-in-a-graph-ii",
        "title": "Path Existence Queries in a Graph II",
        "difficulty": "hard",
        "tags": ["Array", "Binary Search", "Greedy", "Graph"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an integer `n` representing the number of nodes in a graph, labeled from `0` to `n - 1`, an integer array `nums` of length `n` (not necessarily sorted), and an integer `maxDiff`. An undirected edge exists between `i` and `j` if `|nums[i] - nums[j]| <= maxDiff`.\n\n"
            "You are also given a 2D integer array `queries`. For each `queries[i] = [u_i, v_i]`, find the **minimum distance** (fewest edges) between `u_i` and `v_i`, or return `-1` if no path exists.\n\n"
            "### Constraints\n"
            "- `1 <= n == nums.length <= 10^5`, `0 <= nums[i], maxDiff <= 10^5`\n"
            "- `1 <= queries.length <= 10^5`"
        ),
        "function_name": "pathExistenceQueries",
        "params": [
            {"name": "n", "type": "integer"},
            {"name": "nums", "type": "integer[]"},
            {"name": "maxDiff", "type": "integer"},
            {"name": "queries", "type": "integer[][]"},
        ],
        "return_type": "integer[]",
        "comparison_mode": "exact",
        "constraints": ["1 <= n == nums.length <= 10^5", "0 <= nums[i], maxDiff <= 10^5"],
        "hints": ["Sort node indices by nums[i]; precompute binary lifting jump tables where one step moves from pos to the farthest node within maxDiff."],
        "acceptance_rate": 32.1,
        "total_submissions": 16000,
        "display_order": 2203,
        "test_cases": make_cases(solve_3534, [
            ({"n": 5, "nums": [1, 8, 3, 4, 2], "maxDiff": 3, "queries": [[0, 3], [2, 4]]}, True, "|1 - 4| <= 3 and |3 - 2| <= 3 so both take 1 edge."),
            ({"n": 5, "nums": [5, 3, 1, 9, 10], "maxDiff": 2, "queries": [[0, 1], [0, 2], [2, 3], [4, 3]]}, True, "5->3->1 takes 2 edges; component {1,3,5} cannot reach {9,10}."),
            ({"n": 3, "nums": [3, 6, 1], "maxDiff": 1, "queries": [[0, 0], [0, 1], [1, 2]]}, False),
            ({"n": 6, "nums": [10, 2, 8, 4, 6, 0], "maxDiff": 2, "queries": [[5, 0], [1, 4], [3, 2]]}, False),
            ({"n": 4, "nums": [10, 10, 10, 10], "maxDiff": 0, "queries": [[0, 3], [1, 1], [2, 0]]}, False),
            ({"n": 7, "nums": [1, 3, 5, 7, 9, 11, 20], "maxDiff": 2, "queries": [[0, 5], [0, 6], [2, 4], [5, 6]]}, False),
            ({"n": 5, "nums": [100, 105, 102, 108, 111], "maxDiff": 3, "queries": [[0, 4], [2, 3], [1, 4]]}, False),
            ({"n": 1, "nums": [7], "maxDiff": 5, "queries": [[0, 0]]}, False),
            ({"n": 6, "nums": [1, 4, 2, 5, 3, 6], "maxDiff": 1, "queries": [[0, 5], [2, 3], [4, 1]]}, False),
            ({"n": 8, "nums": [0, 5, 10, 15, 2, 7, 12, 17], "maxDiff": 3, "queries": [[0, 3], [4, 7], [0, 7]]}, False),
        ]),
    },
    {
        "slug": "equal-sum-grid-partition-ii",
        "title": "Equal Sum Grid Partition II",
        "difficulty": "hard",
        "tags": ["Array", "Hash Table", "Matrix", "Enumeration", "Prefix Sum"],
        "companies": ["Google", "Meta"],
        "description": (
            "You are given an `m x n` matrix `grid` of **positive** integers. Determine if it is possible to make **either one horizontal or one vertical cut** on the grid such that:\n"
            "- Each of the two resulting sections formed by the cut is **non-empty**.\n"
            "- The sum of the elements in both sections is **equal**, or can be made equal by **discounting at most one single cell** in total from either section.\n"
            "- If a cell is discounted, the rest of the section it belongs to remains **connected**.\n\n"
            "Return `true` if such a partition exists; otherwise return `false`.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 10^5`, `2 <= m * n <= 10^5`\n"
            "- `1 <= grid[i][j] <= 10^5`"
        ),
        "function_name": "canPartitionGrid",
        "params": [{"name": "grid", "type": "integer[][]"}],
        "return_type": "boolean",
        "comparison_mode": "exact",
        "constraints": ["2 <= m * n <= 10^5", "1 <= grid[i][j] <= 10^5"],
        "hints": ["Scan prefix cuts in all 4 orientations (top, bottom, left, right); if 2*prefix - total > 0, check if removing a connectivity-preserving cell with that value balances both sides."],
        "acceptance_rate": 24.3,
        "total_submissions": 18000,
        "display_order": 2204,
        "test_cases": make_cases(solve_3548, [
            ({"grid": [[1, 4], [2, 3]]}, True, "Horizontal cut balances sums directly (5 and 5)."),
            ({"grid": [[1, 2], [3, 4]]}, True, "Horizontal cut gives sums 3 and 7; discounting corner 4 leaves bottom connected with sum 3."),
            ({"grid": [[1, 2, 4], [2, 3, 5]]}, False),
            ({"grid": [[4, 1, 8], [3, 2, 6]]}, False),
            ({"grid": [[1, 5, 1, 2]]}, False),
            ({"grid": [[5, 1, 1, 3]]}, False),
            ({"grid": [[10], [2], [8]]}, False),
            ({"grid": [[10], [8], [2]]}, False),
            ({"grid": [[1, 1, 1], [1, 10, 1], [1, 1, 1]]}, False),
            ({"grid": [[2, 3, 4], [5, 1, 6], [7, 8, 9]]}, False),
        ]),
    },
    {
        "slug": "equal-sum-grid-partition-i",
        "title": "Equal Sum Grid Partition I",
        "difficulty": "medium",
        "tags": ["Array", "Matrix", "Enumeration", "Prefix Sum"],
        "companies": ["Amazon", "Meta"],
        "description": (
            "You are given an `m x n` matrix `grid` of **positive** integers. Your task is to determine if it is possible to make **either one horizontal or one vertical cut** on the grid such that:\n"
            "- Each of the two resulting sections formed by the cut is **non-empty**.\n"
            "- The sum of the elements in both sections is **equal**.\n\n"
            "Return `true` if such a partition exists; otherwise return `false`.\n\n"
            "### Constraints\n"
            "- `1 <= m, n <= 10^5`, `2 <= m * n <= 10^5`\n"
            "- `1 <= grid[i][j] <= 10^5`"
        ),
        "function_name": "canPartitionGrid",
        "params": [{"name": "grid", "type": "integer[][]"}],
        "return_type": "boolean",
        "comparison_mode": "exact",
        "constraints": ["2 <= m * n <= 10^5", "1 <= grid[i][j] <= 10^5"],
        "hints": ["Check whether total sum is even and either a row prefix sum or a column prefix sum equals total / 2."],
        "acceptance_rate": 46.8,
        "total_submissions": 31000,
        "display_order": 2205,
        "test_cases": make_cases(solve_3546, [
            ({"grid": [[1, 4], [2, 3]]}, True, "Horizontal cut between rows yields sums 5 and 5."),
            ({"grid": [[1, 3], [2, 4]]}, True, "Neither horizontal (4 vs 6) nor vertical (3 vs 7) cut balances."),
            ({"grid": [[5, 5]]}, False),
            ({"grid": [[10], [10]]}, False),
            ({"grid": [[1, 2, 3], [1, 2, 3]]}, False),
            ({"grid": [[2, 4, 6], [2, 4, 6]]}, False),
            ({"grid": [[1, 1, 2], [2, 1, 1]]}, False),
            ({"grid": [[3, 3, 3], [3, 3, 3], [6, 6, 6]]}, False),
            ({"grid": [[10, 20, 30], [40, 50, 60]]}, False),
            ({"grid": [[1, 2, 3, 4], [4, 3, 2, 1], [5, 5, 5, 5]]}, False),
        ]),
    },
]
