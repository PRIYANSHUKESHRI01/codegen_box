"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Database,
  Eye,
  Loader2,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { SqlResultGrid } from "@/components/sql/SqlResultGrid";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ApiDifficulty, ProblemType, SqlResultTable, SqlTableData } from "@/types/problem";

export interface ContestProblemCreatorModalProps {
  /** "/admin" for Superadmin/Ops, "/tpo" for College TPOs */
  apiPrefix: "/admin" | "/tpo";
  /** When set, the newly verified problem is auto-attached to this contest */
  contestSlug?: string;
  contestTitle?: string;
  /** Default problem tab to open with */
  initialType?: ProblemType;
  onClose: () => void;
  onCreated: (payload: { problem: { id: number; slug: string; title: string; difficulty: ApiDifficulty; problem_type?: ProblemType } }) => void;
  onToast: (msg: string, tone?: "success" | "error") => void;
}

interface SqlCaseDraft {
  id: string;
  seedSql: string;
  isSample: boolean;
  explanation: string;
  previewTables: SqlTableData[] | null;
  expectedOutput: SqlResultTable | null;
  previewError: string | null;
  previewMs: number | null;
}

interface SqlTemplate {
  id: string;
  label: string;
  title: string;
  difficulty: ApiDifficulty;
  tags: string;
  description: string;
  schema: string;
  starter: string;
  reference: string;
  orderSensitive: boolean;
  cases: Array<{ seed: string; isSample: boolean; explanation: string }>;
}

const SQL_TEMPLATES: SqlTemplate[] = [
  {
    id: "dept-top-earner",
    label: "Top Salaries (Window / JOIN)",
    title: "Highest Paid Employee Per Department",
    difficulty: "medium",
    tags: "SQL, Joins, Window Functions",
    description:
      "Write a SQL query to find the employee(s) with the highest salary in each department.\n\nReturn `department_name`, `employee_name`, and `salary`, ordered by `department_name` ascending.",
    schema:
      "CREATE TABLE Departments (\n  id INT PRIMARY KEY,\n  name TEXT NOT NULL\n);\n\nCREATE TABLE Employees (\n  id INT PRIMARY KEY,\n  name TEXT NOT NULL,\n  salary INT NOT NULL,\n  department_id INT NOT NULL\n);",
    starter: "-- Write your SQL query below\nSELECT\n  d.name AS department_name,\n  e.name AS employee_name,\n  e.salary\nFROM Employees e\nJOIN Departments d ON d.id = e.department_id\n",
    reference:
      "WITH Ranked AS (\n  SELECT\n    d.name AS department_name,\n    e.name AS employee_name,\n    e.salary,\n    DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rnk\n  FROM Employees e\n  JOIN Departments d ON d.id = e.department_id\n)\nSELECT department_name, employee_name, salary\nFROM Ranked\nWHERE rnk = 1\nORDER BY department_name ASC, employee_name ASC;",
    orderSensitive: true,
    cases: [
      {
        seed: "INSERT INTO Departments (id, name) VALUES (1, 'Engineering'), (2, 'Sales');\nINSERT INTO Employees (id, name, salary, department_id) VALUES\n  (1, 'Aarav', 95000, 1),\n  (2, 'Diya', 95000, 1),\n  (3, 'Kabir', 72000, 1),\n  (4, 'Meera', 84000, 2),\n  (5, 'Rohan', 61000, 2);",
        isSample: true,
        explanation: "Aarav and Diya tie for top salary in Engineering; Meera leads Sales.",
      },
      {
        seed: "INSERT INTO Departments (id, name) VALUES (1, 'Analytics'), (2, 'Product');\nINSERT INTO Employees (id, name, salary, department_id) VALUES\n  (1, 'Neha', 110000, 1),\n  (2, 'Vikram', 88000, 2);",
        isSample: true,
        explanation: "Single top earner per department.",
      },
      {
        seed: "INSERT INTO Departments (id, name) VALUES (1, 'Security'), (2, 'Infra');\nINSERT INTO Employees (id, name, salary, department_id) VALUES\n  (1, 'Isha', 120000, 1),\n  (2, 'Arjun', 120000, 1),\n  (3, 'Karan', 99000, 2),\n  (4, 'Zoya', 105000, 2);",
        isSample: false,
        explanation: "Hidden tie-breaker case.",
      },
    ],
  },
  {
    id: "active-customers",
    label: "Order Aggregation",
    title: "Repeat Buyers With High Spend",
    difficulty: "easy",
    tags: "SQL, Aggregation, GROUP BY",
    description:
      "Write a SQL query to find all customers who placed at least 2 completed orders and spent more than 500 in total.\n\nReturn `customer_name`, `order_count`, and `total_spent` ordered by `total_spent` descending.",
    schema:
      "CREATE TABLE Customers (\n  id INT PRIMARY KEY,\n  name TEXT NOT NULL\n);\n\nCREATE TABLE Orders (\n  id INT PRIMARY KEY,\n  customer_id INT NOT NULL,\n  amount INT NOT NULL,\n  status TEXT NOT NULL\n);",
    starter: "-- Return customer_name, order_count, total_spent\nSELECT\n",
    reference:
      "SELECT\n  c.name AS customer_name,\n  COUNT(*) AS order_count,\n  SUM(o.amount) AS total_spent\nFROM Customers c\nJOIN Orders o ON o.customer_id = c.id\nWHERE o.status = 'completed'\nGROUP BY c.id, c.name\nHAVING COUNT(*) >= 2 AND SUM(o.amount) > 500\nORDER BY total_spent DESC;",
    orderSensitive: true,
    cases: [
      {
        seed: "INSERT INTO Customers VALUES (1, 'Ananya'), (2, 'Dev'), (3, 'Sana');\nINSERT INTO Orders VALUES\n  (10, 1, 350, 'completed'),\n  (11, 1, 250, 'completed'),\n  (12, 2, 700, 'completed'),\n  (13, 3, 400, 'completed'),\n  (14, 3, 300, 'cancelled');",
        isSample: true,
        explanation: "Ananya has 2 completed orders totaling 600. Dev has only 1 order; Sana's second is cancelled.",
      },
      {
        seed: "INSERT INTO Customers VALUES (1, 'Rhea'), (2, 'Omar');\nINSERT INTO Orders VALUES\n  (1, 1, 300, 'completed'),\n  (2, 1, 300, 'completed'),\n  (3, 2, 200, 'completed'),\n  (4, 2, 200, 'completed');",
        isSample: false,
        explanation: "Hidden threshold check (total_spent > 500, strictly greater).",
      },
    ],
  },
];

const CODING_TYPES = [
  "integer",
  "long",
  "double",
  "boolean",
  "string",
  "integer[]",
  "long[]",
  "double[]",
  "boolean[]",
  "string[]",
  "integer[][]",
] as const;

const CODING_LANGUAGES = [
  { value: "javascript", label: "JavaScript (Node)" },
  { value: "python", label: "Python 3" },
  { value: "cpp", label: "C++" },
  { value: "java", label: "Java" },
] as const;

interface CodingCaseDraft {
  inputsJson: string;
  expectedJson: string;
  isSample: boolean;
  explanation: string;
}

const DEFAULT_CODING_CASES: CodingCaseDraft[] = [
  { inputsJson: '{"nums": [2, 7, 11, 15], "target": 9}', expectedJson: "[0, 1]", isSample: true, explanation: "nums[0] + nums[1] == 9" },
  { inputsJson: '{"nums": [3, 2, 4], "target": 6}', expectedJson: "[1, 2]", isSample: true, explanation: "nums[1] + nums[2] == 6" },
  { inputsJson: '{"nums": [3, 3], "target": 6}', expectedJson: "[0, 1]", isSample: true, explanation: "Duplicate values summing to target" },
  { inputsJson: '{"nums": [1, 5, 8, 3], "target": 11}', expectedJson: "[2, 3]", isSample: false, explanation: "" },
  { inputsJson: '{"nums": [-1, -2, -3, -4], "target": -6}', expectedJson: "[1, 3]", isSample: false, explanation: "" },
  { inputsJson: '{"nums": [0, 4, 3, 0], "target": 0}', expectedJson: "[0, 3]", isSample: false, explanation: "" },
  { inputsJson: '{"nums": [10, 20, 30, 40], "target": 70}', expectedJson: "[2, 3]", isSample: false, explanation: "" },
  { inputsJson: '{"nums": [5, 75, 25], "target": 100}', expectedJson: "[1, 2]", isSample: false, explanation: "" },
  { inputsJson: '{"nums": [2, 5, 5, 11], "target": 10}', expectedJson: "[1, 2]", isSample: false, explanation: "" },
  { inputsJson: '{"nums": [9, -2, 7, 1], "target": 5}', expectedJson: "[1, 2]", isSample: false, explanation: "" },
];

function makeSqlCase(partial?: Partial<SqlCaseDraft>): SqlCaseDraft {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    seedSql: partial?.seedSql ?? "",
    isSample: partial?.isSample ?? false,
    explanation: partial?.explanation ?? "",
    previewTables: partial?.previewTables ?? null,
    expectedOutput: partial?.expectedOutput ?? null,
    previewError: partial?.previewError ?? null,
    previewMs: partial?.previewMs ?? null,
  };
}

export function ContestProblemCreatorModal({
  apiPrefix,
  contestSlug,
  contestTitle,
  initialType = "sql",
  onClose,
  onCreated,
  onToast,
}: ContestProblemCreatorModalProps) {
  const isTpo = apiPrefix === "/tpo";
  const [problemType, setProblemType] = useState<ProblemType>(initialType);

  // Shared metadata
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState<ApiDifficulty>("medium");
  const [points, setPoints] = useState("100");
  const [tagsInput, setTagsInput] = useState(initialType === "sql" ? "SQL, Joins" : "Array, Hash Table");
  const [description, setDescription] = useState("");
  const [hintsInput, setHintsInput] = useState("");
  const [publishPublicly, setPublishPublicly] = useState(!isTpo && !contestSlug);

  // SQL state
  const firstTemplate = SQL_TEMPLATES[0];
  const [sqlSchema, setSqlSchema] = useState(firstTemplate.schema);
  const [sqlStarterQuery, setSqlStarterQuery] = useState(firstTemplate.starter);
  const [sqlReferenceQuery, setSqlReferenceQuery] = useState(firstTemplate.reference);
  const [sqlOrderSensitive, setSqlOrderSensitive] = useState(firstTemplate.orderSensitive);
  const [sqlCases, setSqlCases] = useState<SqlCaseDraft[]>(() =>
    firstTemplate.cases.map((c) => makeSqlCase({ seedSql: c.seed, isSample: c.isSample, explanation: c.explanation }))
  );
  const [activeSqlCaseIdx, setActiveSqlCaseIdx] = useState(0);
  const [previewingIdx, setPreviewingIdx] = useState<number | "all" | null>(null);

  // Coding state
  const [fnName, setFnName] = useState("twoSum");
  const [params, setParams] = useState<Array<{ name: string; type: string }>>([
    { name: "nums", type: "integer[]" },
    { name: "target", type: "integer" },
  ]);
  const [returnType, setReturnType] = useState("integer[]");
  const [comparisonMode, setComparisonMode] = useState<"exact" | "unordered" | "float_tolerance">("exact");
  const [refLanguage, setRefLanguage] = useState<string>("javascript");
  const [refCode, setRefCode] = useState(
    "function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}"
  );
  const [codingCases, setCodingCases] = useState<CodingCaseDraft[]>(DEFAULT_CODING_CASES);
  const [activeCodingIdx, setActiveCodingIdx] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSqlCase = sqlCases[activeSqlCaseIdx] ?? sqlCases[0];

  const applySqlTemplate = (tpl: SqlTemplate) => {
    setTitle(tpl.title);
    setDifficulty(tpl.difficulty);
    setTagsInput(tpl.tags);
    setDescription(tpl.description);
    setSqlSchema(tpl.schema);
    setSqlStarterQuery(tpl.starter);
    setSqlReferenceQuery(tpl.reference);
    setSqlOrderSensitive(tpl.orderSensitive);
    setSqlCases(tpl.cases.map((c) => makeSqlCase({ seedSql: c.seed, isSample: c.isSample, explanation: c.explanation })));
    setActiveSqlCaseIdx(0);
    setError(null);
  };

  const previewSqlCase = async (idx: number) => {
    const target = sqlCases[idx];
    if (!target) return null;

    setPreviewingIdx(idx);
    setError(null);
    try {
      const res = await api.post<{
        ok: boolean;
        tables: SqlTableData[];
        expected_output: SqlResultTable | null;
        execution_time_ms: number;
        error: string | null;
      }>(`${apiPrefix}/problems/preview-sql`, {
        sql_schema: sqlSchema,
        seed_sql: target.seedSql,
        reference_sql: sqlReferenceQuery,
      });

      setSqlCases((prev) =>
        prev.map((c, i) =>
          i === idx
            ? {
                ...c,
                previewTables: res.tables ?? [],
                expectedOutput: res.expected_output ?? null,
                previewError: res.error,
                previewMs: res.execution_time_ms ?? null,
              }
            : c
        )
      );
      return res;
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to preview SQL.";
      setSqlCases((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, previewError: msg, expectedOutput: null } : c))
      );
      return null;
    } finally {
      setPreviewingIdx(null);
    }
  };

  const previewAllSqlCases = async () => {
    setPreviewingIdx("all");
    setError(null);
    try {
      const results = await Promise.all(
        sqlCases.map((c) =>
          api
            .post<{
              ok: boolean;
              tables: SqlTableData[];
              expected_output: SqlResultTable | null;
              execution_time_ms: number;
              error: string | null;
            }>(`${apiPrefix}/problems/preview-sql`, {
              sql_schema: sqlSchema,
              seed_sql: c.seedSql,
              reference_sql: sqlReferenceQuery,
            })
            .catch((err) => ({
              ok: false,
              tables: [],
              expected_output: null,
              execution_time_ms: 0,
              error: err instanceof ApiError ? err.message : "Preview failed.",
            }))
        )
      );

      setSqlCases((prev) =>
        prev.map((c, idx) => {
          const res = results[idx];
          return {
            ...c,
            previewTables: res.tables ?? [],
            expectedOutput: res.expected_output ?? null,
            previewError: res.error,
            previewMs: res.execution_time_ms ?? null,
          };
        })
      );
    } finally {
      setPreviewingIdx(null);
    }
  };

  const computedSqlSummary = useMemo(() => {
    const ready = sqlCases.filter((c) => c.expectedOutput && c.expectedOutput.columns.length > 0).length;
    return { ready, total: sqlCases.length };
  }, [sqlCases]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !description.trim()) {
      setError("Please enter a problem title and statement description.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const hints = hintsInput
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      if (problemType === "sql") {
        if (sqlCases.length < 2) {
          setError("Add at least 2 SQL test cases (typically 1–2 samples + 1 hidden).");
          setSubmitting(false);
          return;
        }
        if (!sqlSchema.trim() || !sqlReferenceQuery.trim()) {
          setError("Schema SQL and Reference SQL solution are required.");
          setSubmitting(false);
          return;
        }

        const payload = {
          problem_type: "sql",
          title: title.trim(),
          difficulty,
          tags: tags.length > 0 ? tags : ["SQL"],
          description: description.trim(),
          sql_schema: sqlSchema.trim(),
          sql_dialect: "sqlite",
          sql_starter_query: sqlStarterQuery.trim(),
          sql_order_sensitive: sqlOrderSensitive,
          hints,
          is_public: isTpo ? false : publishPublicly,
          ...(contestSlug ? { contest_slug: contestSlug, points: Number(points) || 100 } : {}),
          test_cases: sqlCases.map((c) => ({
            inputs: {
              seed_sql: c.seedSql.trim(),
              ...(c.previewTables ? { tables: c.previewTables } : {}),
            },
            ...(c.expectedOutput ? { expected_output: c.expectedOutput } : {}),
            is_sample: c.isSample,
            explanation: c.explanation.trim() || undefined,
          })),
          reference_solution: {
            language: "sql",
            code: sqlReferenceQuery.trim(),
          },
        };

        const res = await api.post<{ problem: { id: number; slug: string; title: string; difficulty: ApiDifficulty; problem_type?: ProblemType } }>(
          `${apiPrefix}/problems`,
          payload
        );
        onToast(
          contestSlug
            ? `Verified & added "${res.problem.title}" (SQL) to contest.`
            : `Verified & created SQL problem "${res.problem.title}".`,
          "success"
        );
        onCreated(res);
        return;
      }

      // Coding problem payload (3 samples + 7 hidden strictly verified by backend judge)
      let parsedCases: Array<{ inputs: Record<string, unknown>; expected_output: unknown; is_sample: boolean; explanation?: string }>;
      try {
        parsedCases = codingCases.map((c, idx) => ({
          inputs: JSON.parse(c.inputsJson) as Record<string, unknown>,
          expected_output: JSON.parse(c.expectedJson),
          is_sample: idx < 3,
          explanation: c.explanation.trim() || undefined,
        }));
      } catch {
        setError("One or more Coding test cases contain invalid JSON in inputs or expected output.");
        setSubmitting(false);
        return;
      }

      const res = await api.post<{ problem: { id: number; slug: string; title: string; difficulty: ApiDifficulty; problem_type?: ProblemType } }>(
        `${apiPrefix}/problems`,
        {
          problem_type: "coding",
          title: title.trim(),
          difficulty,
          tags: tags.length > 0 ? tags : ["Algorithms"],
          description: description.trim(),
          hints,
          is_public: isTpo ? false : publishPublicly,
          ...(contestSlug ? { contest_slug: contestSlug, points: Number(points) || 100 } : {}),
          function_name: fnName.trim(),
          params: params.filter((p) => p.name.trim()),
          return_type: returnType,
          comparison_mode: comparisonMode,
          test_cases: parsedCases,
          reference_solution: {
            language: refLanguage,
            code: refCode,
          },
        }
      );

      onToast(
        contestSlug
          ? `Verified & added "${res.problem.title}" to contest.`
          : `Verified & created coding problem "${res.problem.title}".`,
        "success"
      );
      onCreated(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to verify and save problem.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={contestTitle ? `Create Question — ${contestTitle}` : "Create Verified Question"}
      size="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Track switcher + ownership pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle">
          <div className="inline-flex rounded-control border border-border-subtle bg-elevated p-0.5">
            <button
              type="button"
              onClick={() => {
                setProblemType("sql");
                setError(null);
                if (!tagsInput.toLowerCase().includes("sql")) setTagsInput("SQL, Joins");
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-2xs font-bold transition-all",
                problemType === "sql"
                  ? "bg-sky-500 text-white shadow-sm"
                  : "text-text-secondary hover:text-primary"
              )}
            >
              <Database className="h-3.5 w-3.5" />
              SQL Query Question
            </button>
            <button
              type="button"
              onClick={() => {
                setProblemType("coding");
                setError(null);
                if (tagsInput.trim().toLowerCase().startsWith("sql")) setTagsInput("Array, Hash Table");
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-2xs font-bold transition-all",
                problemType === "coding"
                  ? "bg-accent-primary text-white shadow-sm"
                  : "text-text-secondary hover:text-primary"
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              Coding (DSA) Question
            </button>
          </div>

          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-3xs font-bold",
              isTpo
                ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-400"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
            )}
          >
            <ShieldCheck className="h-3 w-3" />
            {isTpo ? "College-Private Mock Question" : "Judge-Verified Platform Problem"}
          </span>
        </div>

        {/* SQL Quick-Start Templates */}
        {problemType === "sql" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-sky-500/20 bg-sky-500/5 px-3 py-2">
            <div className="flex items-center gap-1.5 text-2xs text-sky-400 font-semibold">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Quick-fill template:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SQL_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applySqlTemplate(tpl)}
                  className="rounded-control border border-sky-500/30 bg-surface px-2.5 py-1 text-3xs font-bold text-primary hover:border-sky-400 hover:bg-sky-500/10 transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Core Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className={contestSlug ? "sm:col-span-6" : "sm:col-span-8"}>
            <label className="block font-semibold text-text-secondary mb-1">Question Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={problemType === "sql" ? "e.g. Top 2 Salaries Per Department" : "e.g. Pair Sum Target"}
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block font-semibold text-text-secondary mb-1">Difficulty *</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as ApiDifficulty)}
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          {contestSlug ? (
            <div className="sm:col-span-3">
              <label className="block font-semibold text-text-secondary mb-1">Contest Points *</label>
              <input
                type="number"
                min={1}
                max={1000}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary font-mono outline-none focus:border-accent-primary"
              />
            </div>
          ) : (
            <div className="sm:col-span-1 flex items-end pb-2">
              <span className="text-3xs text-text-muted font-mono">#{problemType.toUpperCase()}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-text-secondary mb-1">Tags (comma-separated)</label>
            <input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="SQL, Joins, GROUP BY"
              className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
            />
          </div>
          {!isTpo && (
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 cursor-pointer text-2xs font-semibold text-text-secondary">
                <input
                  type="checkbox"
                  checked={publishPublicly}
                  onChange={(e) => setPublishPublicly(e.target.checked)}
                />
                Also list in Public Practice Arena
                <span className="text-3xs text-text-muted font-normal">(uncheck to keep contest-only)</span>
              </label>
            </div>
          )}
        </div>

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Problem Statement *</label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the tables, requirements, edge cases, and expected column names..."
            className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
          />
        </div>

        {problemType === "sql" ? (
          <div className="space-y-4">
            {/* Schema + Reference Query */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-text-secondary">Table Schema SQL (CREATE TABLE) *</label>
                  <span className="text-3xs text-text-muted">Runs in isolated sandbox</span>
                </div>
                <textarea
                  required
                  rows={7}
                  value={sqlSchema}
                  onChange={(e) => setSqlSchema(e.target.value)}
                  spellCheck={false}
                  className="w-full px-3 py-2 rounded-control bg-[#0d1117] border border-border-subtle text-emerald-300 font-mono text-[11px] leading-relaxed outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-text-secondary">Reference SQL Solution (SELECT) *</label>
                  <label className="inline-flex items-center gap-1.5 text-3xs font-semibold text-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sqlOrderSensitive}
                      onChange={(e) => setSqlOrderSensitive(e.target.checked)}
                    />
                    Order-sensitive rows
                  </label>
                </div>
                <textarea
                  required
                  rows={7}
                  value={sqlReferenceQuery}
                  onChange={(e) => setSqlReferenceQuery(e.target.value)}
                  spellCheck={false}
                  className="w-full px-3 py-2 rounded-control bg-[#0d1117] border border-border-subtle text-sky-300 font-mono text-[11px] leading-relaxed outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-text-secondary mb-1">Starter Query Shown to Student</label>
              <textarea
                rows={2}
                value={sqlStarterQuery}
                onChange={(e) => setSqlStarterQuery(e.target.value)}
                spellCheck={false}
                className="w-full px-3 py-1.5 rounded-control bg-[#0d1117] border border-border-subtle text-slate-300 font-mono text-[11px] outline-none focus:border-sky-500"
              />
            </div>

            {/* Interactive Seed Test Cases + Live Expected Output Computation */}
            <div className="rounded-panel border border-border-subtle bg-elevated/40 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-primary flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5 text-sky-400" />
                    Test Cases & Expected Output ({computedSqlSummary.ready}/{computedSqlSummary.total} previewed)
                  </h4>
                  <p className="text-3xs text-text-muted">
                    Paste INSERT seed data per case, then click Compute Expected Output to verify table snapshots & answers live.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={previewAllSqlCases}
                    disabled={previewingIdx !== null}
                    className="inline-flex items-center gap-1 rounded-control border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-3xs font-bold text-sky-400 hover:bg-sky-500/25 disabled:opacity-50 transition-colors"
                  >
                    {previewingIdx === "all" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                    Compute All Cases
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSqlCases((prev) => [...prev, makeSqlCase({ isSample: false })]);
                      setActiveSqlCaseIdx(sqlCases.length);
                    }}
                    className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1 text-3xs font-bold text-primary hover:bg-surface-hover transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    Add Case
                  </button>
                </div>
              </div>

              {/* Case selector pills */}
              <div className="flex flex-wrap gap-1.5">
                {sqlCases.map((c, idx) => {
                  const hasOut = !!c.expectedOutput;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveSqlCaseIdx(idx)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-3xs font-bold transition-colors",
                        activeSqlCaseIdx === idx
                          ? "border-sky-500 bg-sky-500/15 text-primary"
                          : "border-border-subtle bg-surface text-text-secondary hover:text-primary"
                      )}
                    >
                      <span>{c.isSample ? `Sample ${idx + 1}` : `Hidden ${idx + 1}`}</span>
                      {c.previewError ? (
                        <AlertCircle className="h-3 w-3 text-status-danger" />
                      ) : hasOut ? (
                        <CheckCircle2 className="h-3 w-3 text-status-success" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {activeSqlCase && (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-2xs font-semibold text-text-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeSqlCase.isSample}
                        onChange={(e) =>
                          setSqlCases((prev) =>
                            prev.map((c, i) => (i === activeSqlCaseIdx ? { ...c, isSample: e.target.checked } : c))
                          )
                        }
                      />
                      Visible to students as Sample Example (uncheck for Hidden grading case)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => previewSqlCase(activeSqlCaseIdx)}
                        disabled={previewingIdx !== null}
                        className="inline-flex items-center gap-1 rounded-control bg-sky-600 hover:bg-sky-500 px-3 py-1 text-3xs font-bold text-white disabled:opacity-50 transition-colors"
                      >
                        {previewingIdx === activeSqlCaseIdx ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                        Compute Expected Output
                      </button>
                      {sqlCases.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSqlCases((prev) => prev.filter((_, i) => i !== activeSqlCaseIdx));
                            setActiveSqlCaseIdx((idx) => Math.max(0, idx - 1));
                          }}
                          className="rounded p-1 text-text-muted hover:text-status-danger"
                          title="Delete test case"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-text-secondary mb-1">Seed Data SQL (INSERT INTO ...) *</label>
                    <textarea
                      required
                      rows={4}
                      value={activeSqlCase.seedSql}
                      onChange={(e) =>
                        setSqlCases((prev) =>
                          prev.map((c, i) =>
                            i === activeSqlCaseIdx
                              ? { ...c, seedSql: e.target.value, expectedOutput: null, previewError: null }
                              : c
                          )
                        )
                      }
                      spellCheck={false}
                      placeholder="INSERT INTO Employees VALUES (1, 'Aarav', 95000, 1);"
                      className="w-full px-3 py-2 rounded-control bg-[#0d1117] border border-border-subtle text-amber-200 font-mono text-[11px] outline-none focus:border-sky-500"
                    />
                  </div>

                  {activeSqlCase.isSample && (
                    <div>
                      <label className="block font-semibold text-text-secondary mb-1">Explanation (optional)</label>
                      <input
                        value={activeSqlCase.explanation}
                        onChange={(e) =>
                          setSqlCases((prev) =>
                            prev.map((c, i) => (i === activeSqlCaseIdx ? { ...c, explanation: e.target.value } : c))
                          )
                        }
                        placeholder="Why this query returns these rows..."
                        className="w-full px-3 py-1.5 rounded-control bg-surface border border-border-subtle text-primary text-xs outline-none focus:border-sky-500"
                      />
                    </div>
                  )}

                  {activeSqlCase.previewError && (
                    <div className="rounded-control border border-status-danger/30 bg-status-danger/10 p-2.5 text-2xs text-status-danger font-mono">
                      {activeSqlCase.previewError}
                    </div>
                  )}

                  {activeSqlCase.expectedOutput && (
                    <div className="space-y-2">
                      <SqlResultGrid
                        columns={activeSqlCase.expectedOutput.columns}
                        rows={activeSqlCase.expectedOutput.rows}
                        title="Computed Expected Output"
                        executionTimeMs={activeSqlCase.previewMs}
                        compact
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Coding (DSA) Question Authoring */
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-text-secondary mb-1">Function Name *</label>
                <input
                  required
                  value={fnName}
                  onChange={(e) => setFnName(e.target.value)}
                  className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary font-mono outline-none focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-secondary mb-1">Return Type *</label>
                <select
                  value={returnType}
                  onChange={(e) => setReturnType(e.target.value)}
                  className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary font-mono outline-none focus:border-accent-primary"
                >
                  {CODING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-text-secondary mb-1">Comparison Mode</label>
                <select
                  value={comparisonMode}
                  onChange={(e) => setComparisonMode(e.target.value as "exact" | "unordered" | "float_tolerance")}
                  className="w-full px-3 py-2 rounded-control bg-elevated border border-border-subtle text-primary outline-none focus:border-accent-primary"
                >
                  <option value="exact">Exact</option>
                  <option value="unordered">Unordered Array</option>
                  <option value="float_tolerance">Float Tolerance</option>
                </select>
              </div>
            </div>

            {/* Parameters */}
            <div className="rounded-control border border-border-subtle bg-elevated/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-primary">Parameters</span>
                <button
                  type="button"
                  onClick={() => setParams((prev) => [...prev, { name: `arg${prev.length + 1}`, type: "integer" }])}
                  className="inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2 py-1 text-3xs font-bold text-primary hover:bg-surface-hover"
                >
                  <Plus className="h-3 w-3" /> Add Param
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {params.map((p, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      value={p.name}
                      onChange={(e) =>
                        setParams((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                      }
                      placeholder="name"
                      className="flex-1 px-2.5 py-1.5 rounded-control bg-surface border border-border-subtle text-primary font-mono text-2xs"
                    />
                    <select
                      value={p.type}
                      onChange={(e) =>
                        setParams((prev) => prev.map((x, i) => (i === idx ? { ...x, type: e.target.value } : x)))
                      }
                      className="px-2 py-1.5 rounded-control bg-surface border border-border-subtle text-primary font-mono text-2xs"
                    >
                      {CODING_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    {params.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setParams((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-text-muted hover:text-status-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Reference solution */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-text-secondary">Verified Reference Solution *</label>
                <select
                  value={refLanguage}
                  onChange={(e) => setRefLanguage(e.target.value)}
                  className="px-2.5 py-1 rounded-control bg-elevated border border-border-subtle text-primary text-2xs"
                >
                  {CODING_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={6}
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
                spellCheck={false}
                className="w-full px-3 py-2 rounded-control bg-[#0d1117] border border-border-subtle text-emerald-300 font-mono text-[11px] outline-none focus:border-accent-primary"
              />
            </div>

            {/* 10 test cases selector (3 sample + 7 hidden required by JudgeService) */}
            <div className="rounded-panel border border-border-subtle bg-elevated/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-primary">10 Test Cases (3 Samples + 7 Hidden)</span>
                <span className="text-3xs text-text-muted">JSON inputs & expected output</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {codingCases.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveCodingIdx(idx)}
                    className={cn(
                      "rounded-control border px-2 py-1 text-3xs font-bold",
                      activeCodingIdx === idx
                        ? "border-accent-primary bg-accent-primary/15 text-primary"
                        : "border-border-subtle bg-surface text-text-secondary"
                    )}
                  >
                    {idx < 3 ? `Sample ${idx + 1}` : `Hidden ${idx - 2}`}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-3xs font-semibold text-text-secondary mb-1">Inputs JSON</label>
                  <textarea
                    rows={3}
                    value={codingCases[activeCodingIdx].inputsJson}
                    onChange={(e) =>
                      setCodingCases((prev) =>
                        prev.map((c, i) => (i === activeCodingIdx ? { ...c, inputsJson: e.target.value } : c))
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-control bg-[#0d1117] border border-border-subtle text-amber-200 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-3xs font-semibold text-text-secondary mb-1">Expected Output JSON</label>
                  <textarea
                    rows={3}
                    value={codingCases[activeCodingIdx].expectedJson}
                    onChange={(e) =>
                      setCodingCases((prev) =>
                        prev.map((c, i) => (i === activeCodingIdx ? { ...c, expectedJson: e.target.value } : c))
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-control bg-[#0d1117] border border-border-subtle text-sky-300 font-mono text-[11px]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block font-semibold text-text-secondary mb-1">Hints (optional, one per line)</label>
          <textarea
            rows={2}
            value={hintsInput}
            onChange={(e) => setHintsInput(e.target.value)}
            placeholder={
              problemType === "sql"
                ? "Consider using DENSE_RANK() partitioned by department_id."
                : "Try storing seen elements in a hash map."
            }
            className="w-full px-3 py-1.5 rounded-control bg-elevated border border-border-subtle text-primary text-xs outline-none focus:border-accent-primary"
          />
        </div>

        {error && (
          <div className="rounded-control border border-status-danger/30 bg-status-danger/10 p-2.5 text-2xs text-status-danger">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-control bg-elevated hover:bg-surface-hover border border-border-subtle text-xs font-bold text-text-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-control text-xs font-bold text-white transition-colors disabled:opacity-50",
              problemType === "sql" ? "bg-sky-600 hover:bg-sky-500" : "bg-accent-primary hover:bg-accent-primary-hover"
            )}
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            {submitting
              ? "Verifying with Judge..."
              : contestSlug
              ? `Verify & Add ${problemType === "sql" ? "SQL" : "Coding"} Question`
              : `Verify & Save ${problemType === "sql" ? "SQL" : "Coding"} Problem`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
