import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { ACCENT, MUTED, fileSafe } from "@/lib/generateTpoReports";
import { pdfSafe } from "@/lib/pdfTextSafe";
import type { TpoContestDetailedReport, TpoContestReportParticipant } from "@/types/contestReport";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadContestCsv(report: TpoContestDetailedReport, rows: TpoContestReportParticipant[] = report.participants) {
  const { contest, summary, problems } = report;
  const lines: string[] = [];

  lines.push(["AptRun TPO Mock Contest Report", contest.title].map(csvEscape).join(","));
  lines.push(["College", report.college?.name ?? "College", "Phase", contest.phase.toUpperCase(), "Finalized", contest.is_finalized ? "Yes" : "Live Provisional"].map(csvEscape).join(","));
  lines.push(["Registered", summary.registered_count, "Appeared", summary.appeared_count, "Average Score", `${summary.avg_score} / ${contest.total_points}`, "Highest Score", summary.highest_score].map(csvEscape).join(","));
  lines.push("");

  const headers = [
    "Rank",
    "Rank Mode",
    "Roll Number",
    "Student Name",
    "Email",
    "Branch",
    "Section",
    "Year",
    "CGPA",
    "Attendance",
    "Score",
    "Max Points",
    "Score %",
    "Penalty (min)",
    "Solved",
    "Total Attempts",
    "Proctoring Status",
    "Violations",
    "Integrity Risk",
    ...problems.map((p) => `${p.label}: ${p.title} (${p.points} pts)`),
  ];
  lines.push(headers.map(csvEscape).join(","));

  for (const r of rows) {
    const cells: (string | number)[] = [
      r.rank,
      r.is_provisional_rank ? "Provisional" : "Final",
      r.roll_number ?? "",
      r.name,
      r.email,
      r.branch_code ?? "",
      r.section ?? "",
      r.study_year ?? "",
      r.cgpa ?? "",
      r.attendance_status.toUpperCase(),
      r.score,
      r.total_points,
      `${r.score_pct}%`,
      r.penalty_minutes,
      `${r.solved_count}/${problems.length}`,
      r.total_submissions,
      r.proctoring.status.toUpperCase(),
      r.proctoring.violation_count,
      r.proctoring.risk_level ?? "none",
    ];
    for (const pr of r.problem_results) {
      cells.push(
        pr.status === "solved"
          ? `Solved (${pr.points_awarded}/${pr.max_points}, ${pr.attempts} att)`
          : pr.status === "attempted"
          ? `Attempted (0/${pr.max_points}, ${pr.attempts} att)`
          : "Not Attempted"
      );
    }
    lines.push(cells.map(csvEscape).join(","));
  }

  if (report.absent_students.length > 0) {
    lines.push("");
    lines.push(csvEscape("Not Participated / Not Registered Eligible Students"));
    lines.push(["Roll Number", "Name", "Email", "Branch", "Section", "Year", "Status"].map(csvEscape).join(","));
    for (const a of report.absent_students) {
      lines.push([a.roll_number ?? "", a.name, a.email, a.branch ?? "", a.section ?? "", a.study_year ?? "", "Not Registered"].map(csvEscape).join(","));
    }
  }

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `mock-contest-report-${fileSafe(contest.slug || contest.title)}.csv`);
}

export async function downloadContestExcel(report: TpoContestDetailedReport, rows: TpoContestReportParticipant[] = report.participants) {
  const { contest, summary, problems, branch_breakdown, section_breakdown, absent_students } = report;
  const wb = new ExcelJS.Workbook();
  wb.creator = "AptRun";
  wb.created = new Date();

  const headerStyle = (row: ExcelJS.Row, color = "FF4F46E5") => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
    row.alignment = { vertical: "middle", horizontal: "left" };
    row.height = 22;
  };

  // Sheet 1: Contest Summary + Problem & Branch analytics
  const sumSheet = wb.addWorksheet("Contest Summary");
  sumSheet.columns = [{ width: 32 }, { width: 22 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }];
  const titleRow = sumSheet.addRow([`TPO Mock Contest Report — ${contest.title}`]);
  titleRow.font = { bold: true, size: 14, color: { argb: "FF111827" } };
  sumSheet.addRow(["College", report.college?.name ?? "College"]);
  sumSheet.addRow(["Phase", contest.phase.toUpperCase(), "Ranking Mode", contest.is_finalized ? "Finalized" : "Live Provisional"]);
  sumSheet.addRow(["Start", contest.start_at ? new Date(contest.start_at).toLocaleString("en-IN") : "—", "End", contest.end_at ? new Date(contest.end_at).toLocaleString("en-IN") : "—"]);
  sumSheet.addRow([]);

  const kpiHead = sumSheet.addRow(["Metric", "Value", "Metric", "Value"]);
  headerStyle(kpiHead);
  sumSheet.addRow(["Eligible College Students", summary.eligible_students_count, "Registered", summary.registered_count]);
  sumSheet.addRow(["Appeared / Started", summary.appeared_count, "Turnout %", `${summary.turnout_pct}%`]);
  sumSheet.addRow(["Average Score", `${summary.avg_score} / ${contest.total_points} (${summary.avg_score_pct}%)`, "Highest Score", summary.highest_score]);
  sumSheet.addRow(["Median Score", summary.median_score, "Full-Score Solvers", summary.full_score_count]);
  sumSheet.addRow(["Solved >= 1 Problem", summary.solved_any_count, "Total Submissions", summary.total_submissions]);
  sumSheet.addRow(["Proctoring Clean", summary.proctoring_clean_count, "Flagged / Locked", `${summary.proctoring_flagged_count} flagged / ${summary.proctoring_locked_count} locked`]);
  sumSheet.addRow([]);

  const probTitle = sumSheet.addRow(["Problem-Wise Analytics"]);
  probTitle.font = { bold: true, size: 12 };
  const probHead = sumSheet.addRow(["Problem", "Difficulty", "Type", "Max Points", "Solved Count", "Solve Rate %"]);
  headerStyle(probHead, "FF0284C7");
  for (const p of problems) {
    sumSheet.addRow([`${p.label}. ${p.title}`, p.difficulty.toUpperCase(), p.problem_type.toUpperCase(), p.points, p.solved_users, `${p.solve_rate_pct}%`]);
  }
  sumSheet.addRow([]);

  if (branch_breakdown.length > 0) {
    const brTitle = sumSheet.addRow(["Branch-Wise Breakdown"]);
    brTitle.font = { bold: true, size: 12 };
    const brHead = sumSheet.addRow(["Branch", "Registered", "Appeared", "Solved >= 1", "Avg Score", "Highest Score"]);
    headerStyle(brHead, "FF0F766E");
    for (const b of branch_breakdown) {
      sumSheet.addRow([b.label, b.participants_count, b.appeared_count, b.solved_any_count, `${b.avg_score} (${b.avg_score_pct}%)`, b.highest_score]);
    }
    sumSheet.addRow([]);
  }

  if (section_breakdown.length > 0) {
    const secTitle = sumSheet.addRow(["Section-Wise Breakdown"]);
    secTitle.font = { bold: true, size: 12 };
    const secHead = sumSheet.addRow(["Section", "Registered", "Appeared", "Solved >= 1", "Avg Score", "Highest Score"]);
    headerStyle(secHead, "FF6D28D9");
    for (const s of section_breakdown) {
      sumSheet.addRow([s.label, s.participants_count, s.appeared_count, s.solved_any_count, `${s.avg_score} (${s.avg_score_pct}%)`, s.highest_score]);
    }
  }

  // Sheet 2: Student Results Matrix
  const resSheet = wb.addWorksheet("Student Results");
  resSheet.views = [{ state: "frozen", ySplit: 1 }];
  const resHeaders = [
    "Rank",
    "Roll Number",
    "Student Name",
    "Email",
    "Branch",
    "Section",
    "Year",
    "CGPA",
    "Attendance",
    "Score",
    "Max Points",
    "Score %",
    "Penalty (min)",
    "Solved",
    "Attempts",
    "Proctoring",
    "Violations",
    ...problems.map((p) => `${p.label} (${p.points} pts)`),
  ];
  resSheet.columns = resHeaders.map((_, idx) => ({ width: idx === 2 || idx === 3 ? 26 : idx >= 17 ? 20 : 14 }));
  headerStyle(resSheet.addRow(resHeaders));

  for (const r of rows) {
    const dataRow = resSheet.addRow([
      r.rank,
      r.roll_number ?? "—",
      r.name,
      r.email,
      r.branch_code ?? "—",
      r.section ?? "—",
      r.study_year ?? "—",
      r.cgpa ?? "—",
      r.attendance_status.toUpperCase(),
      r.score,
      r.total_points,
      `${r.score_pct}%`,
      r.penalty_minutes,
      `${r.solved_count}/${problems.length}`,
      r.total_submissions,
      r.proctoring.status.toUpperCase(),
      r.proctoring.violation_count,
      ...r.problem_results.map((pr) =>
        pr.status === "solved"
          ? `Solved (${pr.points_awarded} pts)`
          : pr.status === "attempted"
          ? `Attempted (${pr.attempts}x)`
          : "—"
      ),
    ]);
    if (r.proctoring.status === "locked") {
      dataRow.font = { color: { argb: "FFB91C1C" } };
    }
  }

  // Sheet 3: Not Appeared / Not Registered
  const absSheet = wb.addWorksheet("Not Participated");
  absSheet.columns = [{ width: 16 }, { width: 26 }, { width: 28 }, { width: 14 }, { width: 12 }, { width: 10 }, { width: 18 }];
  headerStyle(absSheet.addRow(["Roll Number", "Student Name", "Email", "Branch", "Section", "Year", "Status"]), "FFB45309");
  for (const a of absent_students) {
    absSheet.addRow([a.roll_number ?? "—", a.name, a.email, a.branch ?? "—", a.section ?? "—", a.study_year ?? "—", "Not Registered"]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  triggerDownload(blob, `mock-contest-report-${fileSafe(contest.slug || contest.title)}.xlsx`);
}

export function downloadContestPdf(report: TpoContestDetailedReport, rows: TpoContestReportParticipant[] = report.participants) {
  const { contest, summary, problems, branch_breakdown } = report;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 36;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(17, 24, 39);
  doc.text(pdfSafe(`Mock Contest Report — ${contest.title}`), margin, 40);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  doc.text(
    pdfSafe(`${report.college?.name ?? "College"} · Phase: ${contest.phase.toUpperCase()} · ${contest.is_finalized ? "Finalized Ranking" : "Live Provisional Ranking"}`),
    margin,
    56
  );
  doc.text(
    pdfSafe(`Generated ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`),
    pageWidth - margin,
    56,
    { align: "right" }
  );

  doc.setDrawColor(...ACCENT);
  doc.setLineWidth(1.5);
  doc.line(margin, 64, pageWidth - margin, 64);

  autoTable(doc, {
    startY: 74,
    margin: { left: margin, right: margin },
    head: [["Registered", "Appeared", "Turnout", "Avg Score", "Highest", "Solved >= 1", "Flagged / Locked"]],
    body: [[
      String(summary.registered_count),
      String(summary.appeared_count),
      `${summary.turnout_pct}%`,
      `${summary.avg_score}/${contest.total_points} (${summary.avg_score_pct}%)`,
      `${summary.highest_score}/${contest.total_points}`,
      String(summary.solved_any_count),
      `${summary.proctoring_flagged_count} / ${summary.proctoring_locked_count}`,
    ]],
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: ACCENT, textColor: 255, fontStyle: "bold" },
  });

  if (problems.length > 0) {
    autoTable(doc, {
      startY: ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120) + 12,
      margin: { left: margin, right: margin },
      head: [["Problem", "Type", "Difficulty", "Points", "Solved", "Solve Rate", "Total Submissions"]],
      body: problems.map((p) => [
        pdfSafe(`${p.label}. ${p.title}`),
        p.problem_type.toUpperCase(),
        p.difficulty.toUpperCase(),
        String(p.points),
        String(p.solved_users),
        `${p.solve_rate_pct}%`,
        String(p.total_submissions),
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [2, 132, 199], textColor: 255, fontStyle: "bold" },
    });
  }

  if (branch_breakdown.length > 0) {
    autoTable(doc, {
      startY: ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180) + 12,
      margin: { left: margin, right: margin },
      head: [["Branch", "Registered", "Appeared", "Solved >= 1", "Avg Score", "Highest Score"]],
      body: branch_breakdown.map((b) => [
        pdfSafe(b.label),
        String(b.participants_count),
        String(b.appeared_count),
        String(b.solved_any_count),
        `${b.avg_score} (${b.avg_score_pct}%)`,
        String(b.highest_score),
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: "bold" },
    });
  }

  autoTable(doc, {
    startY: ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 240) + 14,
    margin: { left: margin, right: margin },
    head: [[
      "#",
      "Roll No",
      "Student",
      "Branch",
      "Sec",
      "Score",
      "%",
      "Penalty",
      "Solved",
      "Proctor",
      ...problems.map((p) => p.label),
    ]],
    body: rows.map((r) => [
      String(r.rank),
      pdfSafe(r.roll_number ?? "—"),
      pdfSafe(r.name),
      pdfSafe(r.branch_code ?? "—"),
      pdfSafe(r.section ?? "—"),
      `${r.score}/${r.total_points}`,
      `${r.score_pct}%`,
      `${r.penalty_minutes}m`,
      `${r.solved_count}/${problems.length}`,
      `${r.proctoring.status.toUpperCase()}${r.proctoring.violation_count > 0 ? ` (${r.proctoring.violation_count})` : ""}`,
      ...r.problem_results.map((pr) =>
        pr.status === "solved" ? `+${pr.points_awarded}` : pr.status === "attempted" ? `(${pr.attempts})` : "—"
      ),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: "bold" },
  });

  doc.save(`mock-contest-report-${fileSafe(contest.slug || contest.title)}.pdf`);
}
