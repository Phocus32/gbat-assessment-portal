"use strict";

/**
 * Rule-based early warning (explainable, no ML).
 *
 * Flags per student:
 *  - below_pass: latest submitted score is below the pass mark.
 *  - falling_trend: at least minAssessments submissions exist and the latest
 *    score fell by >= dropPoints compared with the previous submission.
 *  - low_attendance: attendance has been recorded and the student's attendance
 *    rate is below the threshold. (No attendance records => not flagged, but
 *    reported as "not recorded" so staff know the data is missing.)
 *
 * Every flag carries a human-readable reason so teachers can act on it.
 */

function toPct(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
}

function readTime(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function attendancePercent(records, studentId) {
  const mine = records.filter(r => Number(r.student_id) === Number(studentId));
  if (!mine.length) return null;
  let present = 0;
  for (const r of mine) {
    const status = String(r.status || "").toLowerCase();
    if (status === "present" || status === "late") present += 1;
  }
  return Math.round((present / mine.length) * 100);
}

function buildStudentWarning({ student, submissions, attendanceRecords, settings, quizMap }) {
  const sorted = [...submissions]
    .filter(s => Number(s.student_id) === Number(student.id))
    .sort((a, b) => {
      const ta = readTime(a.submitted_at);
      const tb = readTime(b.submitted_at);
      return (ta ? ta.getTime() : 0) - (tb ? tb.getTime() : 0);
    });

  const scores = sorted.map(s => toPct(s.pct));
  const latest = scores.length ? scores[scores.length - 1] : null;
  const previous = scores.length >= 2 ? scores[scores.length - 2] : null;
  const best = scores.length ? Math.max(...scores) : null;
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  const flags = [];

  if (latest !== null && latest < settings.passMark) {
    flags.push({
      code: "below_pass",
      label: "Below pass mark",
      tone: "danger",
      reason: `Latest score ${latest}% is below the pass mark (${settings.passMark}%).`
    });
  }

  if (scores.length >= settings.atRiskMinAssessments && previous !== null && latest !== null) {
    const drop = previous - latest;
    if (drop >= settings.atRiskDropPoints) {
      flags.push({
        code: "falling_trend",
        label: "Falling trend",
        tone: "warn",
        reason: `Score fell by ${drop} points (${previous}% -> ${latest}%) across the last two assessments.`
      });
    }
  }

  const attendancePct = attendancePercent(attendanceRecords, student.id);
  if (attendancePct !== null && attendancePct < settings.atRiskAttendancePercent) {
    flags.push({
      code: "low_attendance",
      label: "Low attendance",
      tone: "warn",
      reason: `Attendance is ${attendancePct}% (${settings.atRiskAttendancePercent}% threshold).`
    });
  }

  const recent = sorted.slice(-5).map(s => {
    const quiz = quizMap.get(Number(s.quiz_id));
    return {
      submissionId: s.id,
      quizId: s.quiz_id,
      quizTitle: quiz ? (quiz.title || "Quiz") : "Quiz",
      pct: toPct(s.pct),
      score: Number(s.score),
      total: Number(s.total),
      submittedAt: s.submitted_at
    };
  });

  let level = "on_track";
  if (flags.some(f => f.code === "below_pass") && (flags.length > 1 || latest !== null && latest < Math.max(0, settings.passMark - 15))) {
    level = "high";
  } else if (flags.length > 0) {
    level = "medium";
  } else if (latest === null) {
    level = "no_data";
  }

  return {
    studentId: student.id,
    name: student.name,
    username: student.username,
    classId: student.class_id === null || student.class_id === undefined ? null : Number(student.class_id),
    active: student.active !== false,
    attempts: sorted.length,
    latestPct: latest,
    previousPct: previous,
    bestPct: best,
    averagePct: average,
    attendancePct,
    attendanceRecords: attendanceRecords.filter(r => Number(r.student_id) === Number(student.id)).length,
    trend: latest === null || previous === null ? "none" : latest > previous ? "up" : latest < previous ? "down" : "flat",
    level,
    flags,
    recent
  };
}

function buildClassEarlyWarning({ cls, students, submissions, attendanceRecords, settings, quizDocs }) {
  const quizMap = new Map((quizDocs || []).map(q => [Number(q.id), q]));
  const rows = students
    .filter(s => s.role === "student")
    .map(student => buildStudentWarning({ student, submissions, attendanceRecords, settings, quizMap }))
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, no_data: 2, on_track: 3 };
      return (rank[a.level] - rank[b.level]) || (a.latestPct === null ? 1 : b.latestPct === null ? -1 : a.latestPct - b.latestPct) || a.name.localeCompare(b.name);
    });

  const summary = {
    total: rows.length,
    flagged: rows.filter(r => r.flags.length > 0).length,
    high: rows.filter(r => r.level === "high").length,
    medium: rows.filter(r => r.level === "medium").length,
    onTrack: rows.filter(r => r.level === "on_track").length,
    noData: rows.filter(r => r.level === "no_data").length
  };

  return {
    class: cls ? { id: Number(cls.id), name: cls.name } : null,
    thresholds: {
      passMark: settings.passMark,
      dropPoints: settings.atRiskDropPoints,
      minAssessments: settings.atRiskMinAssessments,
      attendancePercent: settings.atRiskAttendancePercent
    },
    summary,
    students: rows
  };
}

module.exports = { buildClassEarlyWarning, buildStudentWarning, attendancePercent };
