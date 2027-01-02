"use client";

import { useState } from "react";
import { Loader2, Plus, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BranchCreatePayload {
  discipline_code: string;
  name: string;
  short: string;
  code: string;
  aliases?: string[];
}

interface QuickBranchPreset {
  buttonLabel: string;
  code: string;
  name: string;
  short: string;
  aliases: string[];
}

const QUICK_BRANCH_PRESETS: Record<string, QuickBranchPreset[]> = {
  cse: [
    {
      buttonLabel: "Add BCA",
      code: "bca",
      name: "Bachelor of Computer Applications (BCA)",
      short: "BCA",
      aliases: ["BCA", "B.C.A.", "B.C.A", "Bachelor of Computer Applications"],
    },
    {
      buttonLabel: "Add MCA",
      code: "mca",
      name: "Master of Computer Applications (MCA)",
      short: "MCA",
      aliases: ["MCA", "M.C.A.", "M.C.A", "Master of Computer Applications"],
    },
    {
      buttonLabel: "Add B.Sc CS",
      code: "bsc_cs",
      name: "B.Sc (Computer Science)",
      short: "B.Sc CS",
      aliases: ["B.Sc CS", "BSc CS", "B.Sc Computer Science", "BSc Computer Science"],
    },
  ],
};

export function toBranchCode(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!cleaned) return "";
  return /^[a-z]/.test(cleaned) ? cleaned.slice(0, 40) : `b_${cleaned}`.slice(0, 40);
}

export function deriveBranchShort(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const parenMatch = trimmed.match(/\(([^)]+)\)\s*$/);
  if (parenMatch && parenMatch[1].trim().length <= 16) {
    return parenMatch[1].trim();
  }
  if (trimmed.length <= 12) return trimmed;
  const words = trimmed.split(/\s+/).filter((w) => !["of", "and", "in", "for", "&"].includes(w.toLowerCase()));
  const initials = words.map((w) => w[0]?.toUpperCase() ?? "").join("");
  return (initials.length >= 2 && initials.length <= 8 ? initials : trimmed.slice(0, 12)).slice(0, 30);
}

interface AddBranchControlsProps {
  disciplineCode: string;
  disciplineName: string;
  existingBranchCodes: string[];
  busy?: boolean;
  onCreateBranch: (payload: BranchCreatePayload) => Promise<boolean | void> | boolean | void;
  className?: string;
}

export function AddBranchControls({
  disciplineCode,
  disciplineName,
  existingBranchCodes,
  busy = false,
  onCreateBranch,
  className,
}: AddBranchControlsProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [short, setShort] = useState("");
  const [code, setCode] = useState("");
  const [aliasesText, setAliasesText] = useState("");
  const [shortEdited, setShortEdited] = useState(false);
  const [codeEdited, setCodeEdited] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const existingSet = new Set(existingBranchCodes);
  const presets = (QUICK_BRANCH_PRESETS[disciplineCode] ?? []).filter((p) => !existingSet.has(p.code));

  const runCreate = async (key: string, payload: BranchCreatePayload, resetAfter = false) => {
    setActiveKey(key);
    try {
      const ok = await onCreateBranch(payload);
      if (resetAfter && ok !== false) {
        setName("");
        setShort("");
        setCode("");
        setAliasesText("");
        setShortEdited(false);
        setCodeEdited(false);
        setFormOpen(false);
      }
    } finally {
      setActiveKey(null);
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!shortEdited) {
      setShort(deriveBranchShort(val));
    }
    if (!codeEdited) {
      setCode(toBranchCode(val));
    }
  };

  const inputCls =
    "w-full rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent-primary";

  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((preset) => {
            const loading = busy && activeKey === `preset:${preset.code}`;
            return (
              <button
                key={preset.code}
                type="button"
                disabled={busy}
                onClick={() =>
                  void runCreate(`preset:${preset.code}`, {
                    discipline_code: disciplineCode,
                    name: preset.name,
                    short: preset.short,
                    code: preset.code,
                    aliases: preset.aliases,
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-2xs font-bold text-indigo-700 transition-colors hover:border-indigo-500/60 hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                title={`1-click add ${preset.name} under ${disciplineName}`}
              >
                {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {preset.buttonLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => setFormOpen((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1 text-2xs font-bold text-accent-primary transition-colors hover:border-accent-primary/40 hover:bg-surface-hover disabled:opacity-50"
        >
          {formOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {formOpen ? "Close" : "Add branch"}
        </button>
      </div>

      {formOpen && (
        <form
          className="grid gap-2 rounded-panel border border-border-subtle bg-surface p-3 sm:grid-cols-12"
          onSubmit={(e) => {
            e.preventDefault();
            const cleanName = name.trim();
            const cleanShort = (short.trim() || deriveBranchShort(cleanName)).slice(0, 30);
            const cleanCode = toBranchCode(code.trim() || cleanShort || cleanName);
            if (!cleanName || !cleanShort || !cleanCode) return;
            const aliases = aliasesText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            void runCreate(
              "custom",
              {
                discipline_code: disciplineCode,
                name: cleanName,
                short: cleanShort,
                code: cleanCode,
                ...(aliases.length > 0 ? { aliases } : {}),
              },
              true
            );
          }}
        >
          <div className="sm:col-span-4">
            <label className="mb-1 block text-3xs font-bold uppercase tracking-wide text-text-muted">
              Branch Name
            </label>
            <input
              aria-label={`Branch name for ${disciplineName}`}
              required
              placeholder="e.g. Bachelor of Computer Applications"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-3xs font-bold uppercase tracking-wide text-text-muted">
              Short
            </label>
            <input
              aria-label={`Branch short name for ${disciplineName}`}
              required
              maxLength={30}
              placeholder="e.g. BCA"
              value={short}
              onChange={(e) => {
                setShortEdited(true);
                setShort(e.target.value);
                if (!codeEdited) setCode(toBranchCode(e.target.value));
              }}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-3xs font-bold uppercase tracking-wide text-text-muted">
              Code
            </label>
            <input
              aria-label={`Branch code for ${disciplineName}`}
              required
              maxLength={40}
              placeholder="e.g. bca"
              value={code}
              onChange={(e) => {
                setCodeEdited(true);
                setCode(toBranchCode(e.target.value));
              }}
              className={cn(inputCls, "font-mono")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-3xs font-bold uppercase tracking-wide text-text-muted">
              Spellings (opt)
            </label>
            <input
              aria-label={`Branch spellings for ${disciplineName}`}
              placeholder="BCA, B.C.A."
              value={aliasesText}
              onChange={(e) => setAliasesText(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="flex items-end justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-control bg-accent-primary px-3 py-1.5 text-2xs font-bold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy && activeKey === "custom" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Add Branch
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
