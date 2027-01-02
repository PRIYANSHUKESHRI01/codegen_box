export interface SearchableProblem {
  id: number;
  slug: string;
  title: string;
  serial_number?: number | null;
  difficulty: string;
  tags?: string[] | null;
  companies?: string[] | null;
}

const COMPANY_ALIASES: Record<string, string[]> = {
  capegemni: ["capgemini"],
  capgemni: ["capgemini"],
  capgemini: ["capgemini"],
  tcs: ["tcs"],
  tcsdigital: ["tcs"],
  tcsnqt: ["tcs"],
  lti: ["ltimindtree"],
  ltimindtree: ["ltimindtree"],
  hcl: ["hcltech"],
  hcltech: ["hcltech"],
  techm: ["tech mahindra"],
  techmahindra: ["tech mahindra"],
  cogizant: ["cognizant"],
  cognizent: ["cognizant"],
  infy: ["infosys"],
  infosis: ["infosys"],
  acenture: ["accenture"],
  accentur: ["accenture"],
};

function normalizeAlphaNum(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;

  let prev = new Array<number>(lb + 1);
  let curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let minInRow = curr[0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < minInRow) minInRow = curr[j];
    }
    if (minInRow > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[lb];
}

function tokenMatchesCompany(token: string, companies: string[] | null | undefined, slug: string): boolean {
  if ((!companies || companies.length === 0) && !slug) return false;
  const cleanTok = normalizeAlphaNum(token);
  if (!cleanTok) return false;

  const list = companies ?? [];
  const aliasTargets = COMPANY_ALIASES[cleanTok] ?? [];

  for (const company of list) {
    const low = company.toLowerCase();
    const compact = normalizeAlphaNum(company);
    if (low.includes(token) || compact.includes(cleanTok)) return true;
    if (aliasTargets.some((t) => low.includes(t) || compact.includes(normalizeAlphaNum(t)))) return true;

    // Typo-tolerant match for company names (e.g. "capegemni" -> "Capgemini", "cogizant" -> "Cognizant")
    if (cleanTok.length >= 4 && compact.length >= 4) {
      const maxErr = cleanTok.length >= 5 && compact.length >= 5 ? 2 : 1;
      if (boundedEditDistance(cleanTok, compact, maxErr) <= maxErr) return true;
    }
  }

  // Fallback on company-prefixed slugs (e.g. "capgemini-string-compression")
  const compactSlug = normalizeAlphaNum(slug);
  if (compactSlug.includes(cleanTok)) return true;
  if (aliasTargets.some((t) => compactSlug.includes(normalizeAlphaNum(t)))) return true;

  return false;
}

function tokenMatchesProblemNumber(token: string, problem: SearchableProblem): boolean {
  const numCandidate = token.replace(/^#/, "").replace(/\.$/, "");
  if (!/^\d+$/.test(numCandidate)) return false;

  const exactNum = Number(numCandidate);
  if (problem.id === exactNum) return true;

  if (problem.serial_number !== null && problem.serial_number !== undefined) {
    const serialStr = String(problem.serial_number);
    // Exact match or prefix match when searching `#101` or `1010`
    if (serialStr === numCandidate) return true;
    if (token.startsWith("#") || numCandidate.length >= 2) {
      if (serialStr.startsWith(numCandidate)) return true;
    }
  }
  return false;
}

function singleTokenMatches(token: string, problem: SearchableProblem): boolean {
  const lowTitle = problem.title.toLowerCase();
  if (lowTitle.includes(token)) return true;

  const lowDiff = problem.difficulty.toLowerCase();
  if (lowDiff === token || (token.length >= 3 && lowDiff.startsWith(token))) return true;

  if (problem.tags?.some((t) => t.toLowerCase().includes(token))) return true;

  if (tokenMatchesProblemNumber(token, problem)) return true;

  if (tokenMatchesCompany(token, problem.companies, problem.slug)) return true;

  return false;
}

/**
 * Real-time search across problem number (`serial_number` / `id`), name (`title`),
 * difficulty (`easy` / `medium` / `hard`), tags, and company names (including aliases & typos
 * like `"capegemni"` -> `"Capgemini"`). Multi-word queries require all tokens to match.
 */
export function matchesProblemSearch(problem: SearchableProblem, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  // First try full-phrase company/title/slug match (handles multi-word names like "tech mahindra" or "two sum")
  if (
    problem.title.toLowerCase().includes(q) ||
    (problem.companies?.some((c) => c.toLowerCase().includes(q)) ?? false) ||
    tokenMatchesCompany(q, problem.companies, problem.slug)
  ) {
    return true;
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => singleTokenMatches(tok, problem));
}
