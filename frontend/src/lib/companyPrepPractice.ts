import type { CompanyPrepDetail } from "@/types/companyPrep";

export type PrepQuestion = CompanyPrepDetail["prep_questions"][number];

export interface McqOption {
  key: "A" | "B" | "C" | "D";
  label: string;
}

export type ParsedPrepQuestion =
  | {
      kind: "coding";
      title: string;
      body: string;
      problemSlug: string | null;
    }
  | {
      kind: "mcq";
      stem: string;
      codeBlock: string | null;
      options: McqOption[];
      correctKey: "A" | "B" | "C" | "D" | null;
    }
  | {
      kind: "communication";
      subType: string;
      instruction: string;
      spokenPrompt: string | null;
      listenFirst: boolean;
      recommendedSeconds: number;
    }
  | {
      kind: "behavioral";
      prompt: string;
      isHr: boolean;
      subMode?: "hr" | "star" | "technical" | "essay";
      recommendedSeconds: number;
    };

/**
 * Extracts structured interactive practice data from a stored `CompanyPrepQuestion`.
 * Pure and deterministic so both the inline QuestionBrowser and the full-screen Proctored Practice Studio share one parser.
 */
export function parsePrepQuestion(q: PrepQuestion): ParsedPrepQuestion {
  const text = (q.question ?? "").trim();

  // 1. Coding Assessment PYQs (linked to real AptRun problems when seeded, or fallback text)
  if (q.category === "Coding" || q.problem_slug) {
    const lines = text.split(/\r?\n/);
    const first = lines[0]?.trim() ?? "";
    const title = first.replace(/^(problem|question)\s*[:\-–—]\s*/i, "").trim() || "Coding Problem";
    const body = lines.slice(1).join("\n").trim() || text;
    return {
      kind: "coding",
      title,
      body,
      problemSlug: q.problem_slug ?? q.problem?.slug ?? null,
    };
  }

  // 2. Technical / Aptitude / Verbal MCQs (both inline `Options: A) 12, B) 15...` and multiline `A) ...\nB) ...`)
  const parsedMcq = tryParseMcq(text, q.answer_notes ?? "");
  if (parsedMcq) {
    return parsedMcq;
  }

  const lowerRound = (q.round_name ?? "").toLowerCase();
  const isWctEssay =
    lowerRound.includes("wct") ||
    lowerRound.includes("written communication") ||
    /essay prompt/i.test(text);

  // 3. Spoken Communication Assessment (Versant / SVAr / SpeechX pattern — exclude WCT essays and Interview prompts)
  if (
    !isWctEssay &&
    !isInterviewHrPyq(q) &&
    (lowerRound.includes("versant") ||
      lowerRound.includes("communication") ||
      /^\[(?:reading|listening|sentence|short answer|story|extempore)\b[^\]]*\]/i.test(text) ||
      /^(?:versant|speechx)\b/i.test(text))
  ) {
    const bracketMatch = /^\[([^\]]+)\]\s*([\s\S]*)$/.exec(text);
    const versantHeaderMatch =
      /^(?:Versant Section|SpeechX\s*\/\s*Versant Prompt)\s*[-–—]\s*([^\r\n:]+):?\s*([\s\S]*)$/i.exec(text);

    const subType = bracketMatch?.[1]?.trim() || versantHeaderMatch?.[1]?.trim() || "Spoken Prompt";
    const rest = (bracketMatch?.[2] ?? versantHeaderMatch?.[2] ?? text).trim();

    // Extract quoted passage/prompt (`"..."` or `'...'` after a colon, or jumbled fragments `[...] / [...]`)
    const doubleQuoted = /^([\s\S]*?):\s*\n*"([\s\S]+)"\s*$/.exec(rest);
    const singleQuoted =
      /(?:Passage Prompt|Story Prompt|Reading Fluency[^:\n]*|Prompt)\s*:\s*\r?\n*'([\s\S]+?)'(?:\s*\r?\n|$)/i.exec(rest) ||
      /^([\s\S]*?):\s*\r?\n*'([\s\S]+?)'(?:\s*\r?\n|$)/.exec(rest);
    const fragmentsMatch = /Given audio fragments\s*:\s*\r?\n*([^\r\n]+)/i.exec(rest);

    let instruction = rest;
    let spokenPrompt: string | null = null;
    if (doubleQuoted) {
      instruction = doubleQuoted[1].trim();
      spokenPrompt = doubleQuoted[2].trim();
    } else if (singleQuoted) {
      const idx = singleQuoted.index;
      instruction = (singleQuoted[0].startsWith(rest.slice(0, 12)) ? singleQuoted[1] : rest.slice(0, idx)).trim() || rest.split(/\r?\n/)[0].trim();
      spokenPrompt = (singleQuoted[2] ?? singleQuoted[1]).trim();
    } else if (fragmentsMatch) {
      instruction = rest.slice(0, fragmentsMatch.index).trim() || "Reassemble the spoken phrases into a fluent sentence:";
      spokenPrompt = fragmentsMatch[1].trim();
    }

    const lowerSub = subType.toLowerCase();
    const listenFirst =
      lowerSub.includes("listening") ||
      lowerSub.includes("repeat") ||
      lowerSub.includes("sentence") ||
      lowerSub.includes("story") ||
      lowerSub.includes("short answer");
    const recommendedSeconds = lowerSub.includes("extempore")
      ? 60
      : lowerSub.includes("story")
        ? 30
        : lowerSub.includes("short answer")
          ? 12
          : 20;

    return {
      kind: "communication",
      subType,
      instruction,
      spokenPrompt,
      listenFirst,
      recommendedSeconds,
    };
  }

  // 4. Open-Ended Prompts (WCT Essays, SQL/Automata Technical, STAR Behavioral, HR Interview)
  const subMode: "hr" | "star" | "technical" | "essay" = isWctEssay
    ? "essay"
    : q.category === "HR"
      ? "hr"
      : q.category === "Technical" || q.category === "Aptitude"
        ? "technical"
        : "star";

  return {
    kind: "behavioral",
    prompt: text,
    isHr: q.category === "HR",
    subMode,
    recommendedSeconds: isWctEssay ? 900 : 120,
  };
}

function tryParseMcq(text: string, answerNotes: string): Extract<ParsedPrepQuestion, { kind: "mcq" }> | null {
  // Extract ```text ... ``` or ``` ... ``` code block if present
  let working = text;
  let codeBlock: string | null = null;
  const codeMatch = /```(?:[a-zA-Z0-9_-]+)?\r?\n([\s\S]*?)```/.exec(working);
  if (codeMatch) {
    codeBlock = codeMatch[1].trim();
    working = `${working.slice(0, codeMatch.index)}\n${working.slice(codeMatch.index + codeMatch[0].length)}`.trim();
  }

  let stem = working;
  const options: McqOption[] = [];

  // Pattern A: multiline `(Options:\n)? A) ...\nB) ...\nC) ...\nD) ...`
  const multiMatch = /(?:^|\n)(?:\s*Options?\s*:\s*\r?\n)?(\s*A\)\s*[^\n]*\r?\n\s*B\)\s*[\s\S]+)$/i.exec(working);
  if (multiMatch) {
    stem = working.slice(0, multiMatch.index).trim();
    const lines = multiMatch[1].split(/\r?\n/);
    for (const line of lines) {
      const lineMatch = /^\s*([A-D])\)\s*(.+)$/.exec(line);
      if (lineMatch) {
        options.push({
          key: lineMatch[1].toUpperCase() as McqOption["key"],
          label: lineMatch[2].trim(),
        });
      }
    }
  } else {
    // Pattern B: inline `Options: A) 12, B) 15, C) 17, D) 24`
    const inlineMatch = /(?:^|\n)\s*Options?\s*:\s*(A\)\s*[^\n]+)$/i.exec(working);
    if (inlineMatch) {
      stem = working.slice(0, inlineMatch.index).trim();
      const rawOpts = inlineMatch[1];
      const optRegex = /([A-D])\)\s*([\s\S]*?)(?=,\s*[A-D]\)|$)/g;
      let m: RegExpExecArray | null;
      while ((m = optRegex.exec(rawOpts)) !== null) {
        options.push({
          key: m[1].toUpperCase() as McqOption["key"],
          label: m[2].trim().replace(/,$/, ""),
        });
      }
    }
  }

  if (options.length < 2) return null;

  const ansMatch = /Correct\s+(?:Answer|Option)\s*:\s*([A-D])(?:\b|\))/i.exec(answerNotes);
  const correctKey = ansMatch ? (ansMatch[1].toUpperCase() as McqOption["key"]) : null;

  return {
    kind: "mcq",
    stem,
    codeBlock,
    options,
    correctKey,
  };
}

export type PracticeTrack = "all" | "technical" | "coding" | "communication" | "hr" | "voice-sets";

export interface PaperSetGroup {
  setNumber: number;
  year: number;
  label: string;
  questions: PrepQuestion[];
  total: number;
  completed: number;
  pct: number;
}

/** Builds the URL for the Company PYQ Question Explorer & Proctored Practice Studio. */
export function companyPracticeHref(
  companySlug: string,
  options?: {
    track?: PracticeTrack | null;
    round?: string | null;
    mode?: "practice" | "test";
    proctored?: boolean;
    questionId?: number;
    view?: "list" | "studio";
    lockRound?: boolean;
    setNumber?: number | null;
  }
): string {
  const p = new URLSearchParams({ company: companySlug });
  if (options?.track) p.set("track", options.track);
  if (options?.round) p.set("round", options.round);
  if (options?.mode) p.set("mode", options.mode);
  p.set("proctored", options?.proctored === false ? "0" : "1");
  if (options?.questionId) p.set("qid", String(options.questionId));
  if (options?.view) p.set("view", options.view);
  if (options?.lockRound) p.set("lockRound", "1");
  if (options?.setNumber) p.set("set", String(options.setNumber));
  return `/dashboard/company-prep/practice?${p.toString()}`;
}

export function groupQuestionsByPaperSet(questions: PrepQuestion[]): PaperSetGroup[] {
  const bySet = new Map<number, PrepQuestion[]>();
  for (const q of questions) {
    const num = q.set_number && q.set_number > 0 ? q.set_number : 1;
    const bucket = bySet.get(num);
    if (bucket) bucket.push(q);
    else bySet.set(num, [q]);
  }

  return Array.from(bySet.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([setNumber, list]) => {
      const year = Math.max(...list.map((q) => q.asked_year || 0));
      const explicitLabel = list.find((q) => q.set_label)?.set_label;
      const completed = list.filter(isQuestionPracticed).length;
      const total = list.length;
      return {
        setNumber,
        year,
        label: explicitLabel || (year > 0 ? `Set ${setNumber} · ${year} Drive` : `Paper Set ${setNumber}`),
        questions: list,
        total,
        completed,
        pct: total > 0 ? Math.round((completed / total) * 100) : 0,
      };
    });
}

export function isCodingPyq(q: PrepQuestion): boolean {
  return q.category === "Coding" || Boolean(q.problem_slug);
}

export function isCommunicationPyq(q: PrepQuestion): boolean {
  if (isCodingPyq(q)) return false;
  const r = (q.round_name ?? "").toLowerCase();
  if (
    r.includes("communication") ||
    r.includes("versant") ||
    r.includes("wct") ||
    r.includes("verbal")
  ) {
    return true;
  }
  return r.includes("conversational english") && q.category === "Aptitude";
}

export function isInterviewHrPyq(q: PrepQuestion): boolean {
  if (isCodingPyq(q) || isCommunicationPyq(q)) return false;
  const r = (q.round_name ?? "").toLowerCase();
  if (
    r.includes("soft skills") ||
    r.includes("hr") ||
    r.includes("interview") ||
    (!q.round_name && (q.category === "HR" || q.category === "Behavioral"))
  ) {
    return true;
  }
  return false;
}

export function trackFromRoundName(roundName: string | null | undefined): PracticeTrack {
  const r = (roundName ?? "").toLowerCase();
  if (r.includes("coding")) return "coding";
  if (r.includes("communication") || r.includes("versant") || r.includes("wct") || r.includes("verbal")) {
    return "communication";
  }
  if (r.includes("soft skills") || r.includes("hr") || r.includes("interview") || r.includes("behavioral")) {
    return "hr";
  }
  if (
    r.includes("technical") ||
    r.includes("pseudocode") ||
    r.includes("cognitive") ||
    r.includes("aptitude") ||
    r.includes("numerical") ||
    r.includes("logical") ||
    r.includes("mathematical") ||
    r.includes("automata")
  ) {
    return "technical";
  }
  return "all";
}

export function filterQuestionsByTrack(questions: PrepQuestion[], track: PracticeTrack): PrepQuestion[] {
  switch (track) {
    case "technical":
      return questions.filter(
        (q) => !isCodingPyq(q) && !isCommunicationPyq(q) && !isInterviewHrPyq(q)
      );
    case "coding":
      return questions.filter(isCodingPyq);
    case "communication":
      return questions.filter(isCommunicationPyq);
    case "hr":
      return questions.filter(isInterviewHrPyq);
    case "all":
    default:
      return questions;
  }
}

export function resolveHiringStepStage(
  stepName: string,
  questions: PrepQuestion[],
  uniqueRounds: string[]
): {
  exactRound: string | null;
  track: PracticeTrack;
  questions: PrepQuestion[];
  count: number;
} {
  const lowerStep = stepName.trim().toLowerCase();
  const inferredTrack = trackFromRoundName(stepName);

  // Coding stages always isolate runnable Coding PYQs so badge counts match Practice Explorer.
  if (inferredTrack === "coding") {
    const codingQs = filterQuestionsByTrack(questions, "coding");
    const singleRound =
      codingQs.length > 0 && new Set(codingQs.map((q) => q.round_name).filter(Boolean)).size === 1
        ? codingQs[0].round_name ?? null
        : null;
    return {
      exactRound: singleRound,
      track: "coding",
      questions: codingQs,
      count: codingQs.length,
    };
  }

  const exactRound = uniqueRounds.find((r) => r.trim().toLowerCase() === lowerStep) ?? null;
  if (exactRound) {
    const matched = questions.filter((q) => q.round_name === exactRound && !isCodingPyq(q));
    return {
      exactRound,
      track: trackFromRoundName(exactRound),
      questions: matched,
      count: matched.length,
    };
  }

  // Token-overlap match (e.g. "Online Assessment (Mathematical & Cryptarithmetic)" -> "Mathematical & Cryptarithmetic Ability")
  const stopWords = new Set(["round", "online", "assessment", "section", "test", "the", "and"]);
  const stepTokens = lowerStep
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w));
  if (stepTokens.length > 0) {
    let bestRound: string | null = null;
    let bestScore = 0;
    for (const r of uniqueRounds) {
      const rl = r.toLowerCase();
      const score = stepTokens.reduce((acc, tok) => (rl.includes(tok) ? acc + 1 : acc), 0);
      if (score > bestScore) {
        bestScore = score;
        bestRound = r;
      }
    }
    if (bestRound && bestScore > 0) {
      const matched = questions.filter((q) => q.round_name === bestRound && !isCodingPyq(q));
      if (matched.length > 0) {
        return {
          exactRound: bestRound,
          track: trackFromRoundName(bestRound),
          questions: matched,
          count: matched.length,
        };
      }
    }
  }

  const track = inferredTrack;
  const trackQuestions = filterQuestionsByTrack(questions, track);

  if (track === "technical" && trackQuestions.length > 0) {
    const wantsAptOnly =
      (lowerStep.includes("aptitude") ||
        lowerStep.includes("mathematical") ||
        lowerStep.includes("logical") ||
        lowerStep.includes("foundation") ||
        lowerStep.includes("cognitive")) &&
      !lowerStep.includes("technical") &&
      !lowerStep.includes("pseudocode") &&
      !lowerStep.includes("domain");
    const wantsTechOnly =
      (lowerStep.includes("pseudocode") ||
        lowerStep.includes("automata") ||
        lowerStep.includes("domain") ||
        lowerStep.includes("advanced")) &&
      !lowerStep.includes("aptitude") &&
      !lowerStep.includes("cognitive");

    if (wantsAptOnly) {
      const subset = trackQuestions.filter((q) => q.category === "Aptitude");
      if (subset.length > 0) {
        const subsetRound =
          new Set(subset.map((q) => q.round_name).filter(Boolean)).size === 1 ? subset[0].round_name ?? null : null;
        return { exactRound: subsetRound, track, questions: subset, count: subset.length };
      }
    }
    if (wantsTechOnly) {
      const subset = trackQuestions.filter((q) => q.category !== "Aptitude");
      if (subset.length > 0) {
        const subsetRound =
          new Set(subset.map((q) => q.round_name).filter(Boolean)).size === 1 ? subset[0].round_name ?? null : null;
        return { exactRound: subsetRound, track, questions: subset, count: subset.length };
      }
    }
  }

  const singleRound =
    trackQuestions.length > 0 && new Set(trackQuestions.map((q) => q.round_name).filter(Boolean)).size === 1
      ? trackQuestions[0].round_name ?? null
      : null;

  return {
    exactRound: singleRound,
    track,
    questions: trackQuestions,
    count: trackQuestions.length,
  };
}

export function isQuestionPracticed(q: PrepQuestion): boolean {
  if (q.problem?.solved) return true;
  return Boolean(q.user_attempt?.practiced_at);
}

export function summarizePracticeProgress(questions: PrepQuestion[]) {
  const total = questions.length;
  const practiced = questions.filter(isQuestionPracticed).length;
  const coding = questions.filter(isCodingPyq);
  const codingSolved = coding.filter((q) => q.problem?.solved).length;
  const tech = questions.filter((q) => !isCodingPyq(q) && !isCommunicationPyq(q) && !isInterviewHrPyq(q));
  const techPracticed = tech.filter(isQuestionPracticed).length;
  const mcq = questions.filter((q) => parsePrepQuestion(q).kind === "mcq");
  const mcqCorrect = mcq.filter((q) => q.user_attempt?.is_correct === true).length;

  return {
    total,
    practiced,
    pct: total > 0 ? Math.round((practiced / total) * 100) : 0,
    codingTotal: coding.length,
    codingSolved,
    techTotal: tech.length,
    techPracticed,
    mcqTotal: mcq.length,
    mcqCorrect,
  };
}
