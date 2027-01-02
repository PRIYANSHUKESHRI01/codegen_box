import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  companyPracticeHref,
  filterQuestionsByTrack,
  groupQuestionsByPaperSet,
  isQuestionPracticed,
  parsePrepQuestion,
  resolveHiringStepStage,
  summarizePracticeProgress,
  trackFromRoundName,
  type PrepQuestion,
} from "@/lib/companyPrepPractice";
import { proctoredSolveHref } from "@/components/practice/SolveButton";

interface RawAccentureQuestion {
  asked_year: number;
  set_number?: number;
  set_label?: string | null;
  round_name: string;
  category: string;
  problem_slug?: string | null;
  question: string;
  answer_notes: string | null;
  display_order: number;
}

const jsonPath = path.resolve(__dirname, "../../../../backend/database/data/accenture_prep_questions.json");
const rawAccenture: RawAccentureQuestion[] = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));

const asPrepQuestions: PrepQuestion[] = rawAccenture.map((q, idx) => ({
  id: idx + 1,
  asked_year: q.asked_year,
  set_number: q.set_number ?? 1,
  set_label: q.set_label ?? null,
  category: q.category,
  round_name: q.round_name,
  problem_slug: q.problem_slug ?? null,
  question: q.question,
  answer_notes: q.answer_notes,
  problem: q.problem_slug
    ? {
        slug: q.problem_slug,
        title: q.question.split("\n")[0].replace(/^Problem:\s*/i, ""),
        difficulty: "easy",
        available: true,
        solved: idx % 2 === 0,
        sample_count: 3,
        total_cases: 6,
      }
    : null,
  user_attempt: null,
}));

describe("Accenture interactive PYQ parser", () => {
  it("parses all 10 Coding Assessment PYQs across 5 paper sets with valid problem_slugs", () => {
    const coding = asPrepQuestions.filter((q) => q.category === "Coding");
    expect(coding).toHaveLength(10);
    expect(groupQuestionsByPaperSet(coding)).toHaveLength(5);

    for (const q of coding) {
      const parsed = parsePrepQuestion(q);
      expect(parsed.kind).toBe("coding");
      if (parsed.kind === "coding") {
        expect(parsed.problemSlug).toMatch(/^accenture-/);
        expect(parsed.title.length).toBeGreaterThan(3);
      }
    }
  });

  it("parses all 127 Cognitive & Technical Assessment PYQs across 5 year-wise paper sets as valid 4-option MCQs", () => {
    const round1 = asPrepQuestions.filter((q) => q.round_name === "Cognitive & Technical Assessment");
    expect(round1).toHaveLength(127);
    const r1Sets = groupQuestionsByPaperSet(round1);
    expect(r1Sets).toHaveLength(5);
    for (const s of r1Sets) {
      expect(s.total).toBeGreaterThanOrEqual(25);
    }

    for (const q of round1) {
      const parsed = parsePrepQuestion(q);
      expect(parsed.kind).toBe("mcq");
      if (parsed.kind === "mcq") {
        expect(parsed.options).toHaveLength(4);
        expect(parsed.options.map((o) => o.key)).toEqual(["A", "B", "C", "D"]);
        expect(parsed.correctKey).toMatch(/^[A-D]$/);
        expect(parsed.stem.length).toBeGreaterThan(10);
      }
    }
  });

  it("parses all 30 Communication Assessment PYQs across 5 paper sets into interactive prompts", () => {
    const comm = asPrepQuestions.filter((q) => q.round_name === "Communication Assessment");
    expect(comm).toHaveLength(30);
    expect(groupQuestionsByPaperSet(comm)).toHaveLength(5);

    for (const q of comm) {
      const parsed = parsePrepQuestion(q);
      expect(parsed.kind).toBe("communication");
      if (parsed.kind === "communication") {
        expect(parsed.subType.length).toBeGreaterThan(0);
        expect(parsed.instruction.length).toBeGreaterThan(5);
      }
    }
  });

  it("parses all 32 Technical & Soft Skills Interview PYQs across 5 paper sets cleanly", () => {
    const hr = asPrepQuestions.filter((q) => q.round_name === "Technical & Soft Skills Interview");
    expect(hr).toHaveLength(32);
    expect(groupQuestionsByPaperSet(hr)).toHaveLength(5);

    for (const q of hr) {
      const parsed = parsePrepQuestion(q);
      expect(parsed.kind).toBe("behavioral");
      if (parsed.kind === "behavioral") {
        if (q.category === "Technical") {
          expect(parsed.subMode).toBe("technical");
        } else if (q.category === "HR") {
          expect(parsed.subMode).toBe("hr");
        } else {
          expect(parsed.subMode).toBe("star");
        }
      }
    }
  });
});

describe("URL builders and progress summary", () => {
  it("builds proctored practice studio URLs without dual-phone flags and preserves lockRound/set", () => {
    expect(
      companyPracticeHref("accenture", {
        round: "Cognitive & Technical Assessment",
        mode: "test",
        proctored: true,
        lockRound: true,
        setNumber: 2,
      })
    ).toBe(
      "/dashboard/company-prep/practice?company=accenture&round=Cognitive+%26+Technical+Assessment&mode=test&proctored=1&lockRound=1&set=2"
    );
  });

  it("builds proctored coding editor URLs carrying pack slugs and returnTo", () => {
    const href = proctoredSolveHref("accenture-rat-count-house", "/dashboard/company-prep/view?company=accenture", {
      slugs: ["accenture-operations-on-binary-string", "accenture-rat-count-house"],
      company: "Accenture",
    });
    expect(href).toContain("/dashboard/practice/view?");
    expect(href).toContain("slug=accenture-rat-count-house");
    expect(href).toContain("proctored=1");
    expect(href).toContain("company=Accenture");
    expect(href).toContain("slugs=accenture-operations-on-binary-string%2Caccenture-rat-count-house");
    expect(href).toContain("from=%2Fdashboard%2Fcompany-prep%2Fview%3Fcompany%3Daccenture");
  });

  it("summarizes practiced & solved counts accurately", () => {
    const summary = summarizePracticeProgress(asPrepQuestions);
    expect(summary.total).toBe(199);
    expect(summary.codingTotal).toBe(10);
    expect(summary.mcqTotal).toBe(127);
    expect(summary.techTotal).toBe(127);
    expect(isQuestionPracticed(asPrepQuestions[0])).toBe(false);
  });

  it("filters questions cleanly by track and resolves all 4 Accenture hiring structure steps", () => {
    expect(filterQuestionsByTrack(asPrepQuestions, "technical")).toHaveLength(127);
    expect(filterQuestionsByTrack(asPrepQuestions, "coding")).toHaveLength(10);
    expect(filterQuestionsByTrack(asPrepQuestions, "communication")).toHaveLength(30);
    expect(filterQuestionsByTrack(asPrepQuestions, "hr")).toHaveLength(32);
    expect(filterQuestionsByTrack(asPrepQuestions, "all")).toHaveLength(199);

    expect(trackFromRoundName("Cognitive & Technical Assessment")).toBe("technical");
    expect(trackFromRoundName("Coding Assessment")).toBe("coding");
    expect(trackFromRoundName("Communication Assessment")).toBe("communication");
    expect(trackFromRoundName("Technical & Soft Skills Interview")).toBe("hr");

    const uniqueRounds = Array.from(new Set(asPrepQuestions.map((q) => q.round_name).filter(Boolean) as string[]));
    expect(resolveHiringStepStage("Cognitive & Technical Assessment", asPrepQuestions, uniqueRounds).count).toBe(127);
    expect(resolveHiringStepStage("Coding Assessment", asPrepQuestions, uniqueRounds).count).toBe(10);
    expect(resolveHiringStepStage("Communication Assessment", asPrepQuestions, uniqueRounds).count).toBe(30);
    expect(resolveHiringStepStage("Technical & Soft Skills Interview", asPrepQuestions, uniqueRounds).count).toBe(32);
  });
});

describe("All remaining 8 companies interactive PYQ rollout", () => {
  const remainingDatasets = [
    { slug: "capgemini", file: "capgemini_prep_questions.json", total: 195, counts: { technical: 125, coding: 10, communication: 30, hr: 30 } },
    { slug: "cognizant", file: "cognizant_prep_questions.json", total: 201, counts: { technical: 131, coding: 10, communication: 30, hr: 30 } },
    { slug: "hcltech", file: "hcltech_prep_questions.json", total: 260, counts: { technical: 200, coding: 10, communication: 20, hr: 30 } },
    { slug: "infosys", file: "infosys_prep_questions.json", total: 267, counts: { technical: 207, coding: 10, communication: 20, hr: 30 } },
    { slug: "ltimindtree", file: "ltimindtree_prep_questions.json", total: 240, counts: { technical: 200, coding: 10, communication: 0, hr: 30 } },
    { slug: "tcs-digital", file: "tcs_prep_questions.json", total: 240, counts: { technical: 175, coding: 10, communication: 25, hr: 30 } },
    { slug: "tech-mahindra", file: "tech_mahindra_prep_questions.json", total: 260, counts: { technical: 200, coding: 10, communication: 20, hr: 30 } },
    { slug: "wipro", file: "wipro_prep_questions.json", total: 192, counts: { technical: 132, coding: 10, communication: 20, hr: 30 } },
  ];

  function loadPrep(file: string): PrepQuestion[] {
    const raw: RawAccentureQuestion[] = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, "../../../../backend/database/data", file), "utf-8")
    );
    return raw.map((q, idx) => ({
      id: idx + 1,
      asked_year: q.asked_year,
      set_number: q.set_number ?? 1,
      set_label: q.set_label ?? null,
      category: q.category,
      round_name: q.round_name,
      problem_slug: q.problem_slug ?? null,
      question: q.question,
      answer_notes: q.answer_notes,
      problem: q.problem_slug
        ? {
            slug: q.problem_slug,
            title: q.question.split("\n")[0],
            difficulty: "medium",
            available: true,
            solved: false,
            sample_count: 2,
            total_cases: 5,
          }
        : null,
      user_attempt: null,
    }));
  }

  it.each(remainingDatasets)(
    "partitions all $total PYQs into 5 year-wise sets cleanly and links all 10 coding PYQs for $slug",
    ({ file, total, counts }) => {
      const qs = loadPrep(file);
      expect(qs).toHaveLength(total);
      expect(groupQuestionsByPaperSet(qs)).toHaveLength(5);

      const tech = filterQuestionsByTrack(qs, "technical");
      const coding = filterQuestionsByTrack(qs, "coding");
      const comm = filterQuestionsByTrack(qs, "communication");
      const hr = filterQuestionsByTrack(qs, "hr");

      expect(tech).toHaveLength(counts.technical);
      expect(coding).toHaveLength(counts.coding);
      expect(comm).toHaveLength(counts.communication);
      expect(hr).toHaveLength(counts.hr);
      expect(groupQuestionsByPaperSet(coding)).toHaveLength(5);

      // Assert disjoint full partition
      const uniqueIds = new Set([...tech, ...coding, ...comm, ...hr].map((q) => q.id));
      expect(uniqueIds.size).toBe(total);

      // All 10 coding PYQs have a valid problemSlug
      for (const cq of coding) {
        const parsed = parsePrepQuestion(cq);
        expect(parsed.kind).toBe("coding");
        if (parsed.kind === "coding") {
          expect(parsed.problemSlug).toBeTruthy();
        }
      }

      // Every question with explicit A) ... B) options parses cleanly with A-D correctKey
      for (const q of qs) {
        if (q.category === "Coding") continue;
        const parsed = parsePrepQuestion(q);
        if (/\bA\)/.test(q.question)) {
          expect(parsed.kind).toBe("mcq");
          if (parsed.kind === "mcq") {
            expect(parsed.options).toHaveLength(4);
            expect(["A", "B", "C", "D"]).toContain(parsed.correctKey);
          }
        }
      }
    }
  );

  it("parses Cognizant Versant, Tech Mahindra SpeechX, and Wipro WCT essays into their exact interactive modes", () => {
    const cog = loadPrep("cognizant_prep_questions.json");
    const cogVersant = filterQuestionsByTrack(cog, "communication");
    expect(cogVersant).toHaveLength(30);
    expect(groupQuestionsByPaperSet(cogVersant)).toHaveLength(5);
    for (const q of cogVersant) {
      const p = parsePrepQuestion(q);
      expect(p.kind).toBe("communication");
      if (p.kind === "communication") {
        expect(p.spokenPrompt).toBeTruthy();
      }
    }

    const techm = loadPrep("tech_mahindra_prep_questions.json");
    const speechX = techm.find((q) => q.question.includes("automated telemetry service"));
    expect(speechX).toBeDefined();
    expect(filterQuestionsByTrack(techm, "communication")).toHaveLength(20);
    expect(groupQuestionsByPaperSet(filterQuestionsByTrack(techm, "communication"))).toHaveLength(5);
    const parsedSpeechX = parsePrepQuestion(speechX!);
    expect(parsedSpeechX.kind).toBe("communication");
    if (parsedSpeechX.kind === "communication") {
      expect(parsedSpeechX.spokenPrompt).toContain("automated telemetry service");
    }

    const wipro = loadPrep("wipro_prep_questions.json");
    const wct = filterQuestionsByTrack(wipro, "communication");
    expect(wct).toHaveLength(20);
    expect(groupQuestionsByPaperSet(wct)).toHaveLength(5);
    for (const q of wct) {
      const p = parsePrepQuestion(q);
      expect(p.kind).toBe("behavioral");
      if (p.kind === "behavioral") {
        expect(p.subMode).toBe("essay");
      }
    }
  });
});
