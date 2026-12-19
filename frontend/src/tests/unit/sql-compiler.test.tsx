import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { formatSql, rowsToCsv, rowsToMarkdown } from "@/lib/sqlFormatter";
import { SqlResultGrid } from "@/components/sql/SqlResultGrid";

describe("SQL Query Formatting & Table Result Grid", () => {
  it("formats SQL queries cleanly while preserving string literals", () => {
    const raw = "select name, count(*) from users where city = 'select from' group by name order by count(*) desc;";
    const formatted = formatSql(raw);
    expect(formatted).toContain("SELECT name, COUNT(*)");
    expect(formatted).toContain("\nFROM users");
    expect(formatted).toContain("'select from'");
    expect(formatted).toContain("\nORDER BY");
  });

  it("exports CSV and Markdown tables accurately", () => {
    const cols = ["id", "name", "note"];
    const rows = [
      [1, "Aarav", 'hello, "world"'],
      [2, "Diya", null],
    ];
    expect(rowsToCsv(cols, rows)).toBe('id,name,note\n1,Aarav,"hello, ""world"""\n2,Diya,');
    expect(rowsToMarkdown(cols, rows)).toContain("| 2 | Diya | NULL |");
  });

  it("renders SqlResultGrid with NULL pills and comparison highlights", () => {
    render(
      <SqlResultGrid
        title="Query Result"
        columns={["Department", "Salary"]}
        rows={[
          ["IT", 90000],
          ["HR", null],
        ]}
        compareAgainst={{
          columns: ["Department", "Salary"],
          rows: [
            ["IT", 90000],
            ["Sales", 80000],
          ],
        }}
        executionTimeMs={1.4}
        searchable
        exportable
      />
    );

    expect(screen.getByText("Query Result")).toBeInTheDocument();
    expect(screen.getByText("1.4 ms")).toBeInTheDocument();
    expect(screen.getByText("NULL")).toBeInTheDocument();
    expect(screen.getByText("90000")).toBeInTheDocument();
  });
});
