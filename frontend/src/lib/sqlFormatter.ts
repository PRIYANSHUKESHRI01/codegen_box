export interface SqlSchemaColumn {
  name: string;
  type: string;
  pk?: boolean;
}

export interface SqlSchemaTable {
  name: string;
  type?: string;
  row_count?: number;
  columns: SqlSchemaColumn[];
  sample_rows?: (string | number | boolean | null)[][];
}

export const SQL_KEYWORDS = [
  "SELECT", "DISTINCT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "BETWEEN", "LIKE", "IS", "NULL",
  "JOIN", "INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN", "ON", "USING",
  "GROUP BY", "HAVING", "ORDER BY", "ASC", "DESC", "LIMIT", "OFFSET",
  "WITH", "RECURSIVE", "AS", "CASE", "WHEN", "THEN", "ELSE", "END",
  "UNION", "UNION ALL", "INTERSECT", "EXCEPT", "EXISTS",
  "CREATE TABLE", "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM", "ALTER TABLE", "DROP TABLE",
  "PRIMARY KEY", "FOREIGN KEY", "NOT NULL", "DEFAULT", "AUTOINCREMENT",
] as const;

export const SQL_FUNCTIONS = [
  "COUNT", "SUM", "AVG", "MIN", "MAX",
  "ROW_NUMBER", "RANK", "DENSE_RANK", "LAG", "LEAD", "FIRST_VALUE", "LAST_VALUE", "OVER", "PARTITION BY",
  "COALESCE", "IFNULL", "NULLIF", "IF", "CAST", "ROUND", "CEIL", "FLOOR", "ABS", "MOD", "POWER",
  "CONCAT", "CONCAT_WS", "SUBSTRING", "SUBSTR", "LEFT", "RIGHT", "CHAR_LENGTH", "LENGTH", "LOWER", "UPPER", "TRIM",
  "DATE", "STRFTIME", "DATEDIFF", "YEAR", "MONTH", "DAY", "JULIANDAY", "NOW", "CURDATE",
  "GREATEST", "LEAST", "GROUP_CONCAT",
] as const;

const MAJOR_CLAUSES = [
  "SELECT DISTINCT", "SELECT", "FROM", "LEFT OUTER JOIN", "RIGHT OUTER JOIN", "INNER JOIN",
  "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN", "JOIN", "WHERE", "GROUP BY", "HAVING",
  "ORDER BY", "LIMIT", "OFFSET", "UNION ALL", "UNION", "INTERSECT", "EXCEPT", "VALUES", "SET",
];

/**
 * Clean, deterministic SQL formatter that uppercases reserved keywords outside string literals/comments
 * and breaks major SQL clauses onto readable lines.
 */
export function formatSql(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  const placeholders: string[] = [];
  let tokenized = trimmed.replace(/(--[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:''|\\'|[^'])*'|"(?:""|[^"])*")/g, (match) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `__SQL_TOK_${idx}__`;
  });

  // Collapse excess whitespace outside tokens
  tokenized = tokenized.replace(/\s+/g, " ").trim();

  // Uppercase known SQL keywords when standalone words
  const allWords = new Set([...SQL_KEYWORDS, ...SQL_FUNCTIONS].flatMap((item) => item.split(" ")));
  tokenized = tokenized.replace(/\b([a-zA-Z_]+)\b/g, (word) => {
    const upper = word.toUpperCase();
    return allWords.has(upper) ? upper : word;
  });

  // Put newlines before major clauses
  for (const clause of MAJOR_CLAUSES) {
    const re = new RegExp(`\\s+(${clause.replace(/\s+/g, "\\s+")})\\b`, "g");
    tokenized = tokenized.replace(re, "\n$1");
  }

  // Semicolons start fresh statement blocks
  tokenized = tokenized.replace(/;\s*/g, ";\n\n").trim();

  // Restore string literals & comments
  return tokenized.replace(/__SQL_TOK_(\d+)__/g, (_, i) => placeholders[Number(i)] ?? "");
}

export function rowsToCsv(columns: readonly string[], rows: readonly (readonly (string | number | boolean | null)[])[]): string {
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

export function rowsToMarkdown(columns: readonly string[], rows: readonly (readonly (string | number | boolean | null)[])[]): string {
  if (columns.length === 0) return "";
  const header = `| ${columns.join(" | ")} |`;
  const sep = `| ${columns.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.map((v) => (v === null ? "NULL" : String(v))).join(" | ")} |`);
  return [header, sep, ...body].join("\n");
}
