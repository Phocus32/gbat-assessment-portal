"use strict";

const express = require("express");
const { listWhere, listWhereIn, listClasses, getDocById, getManyByIds, insertDoc, updateDocById } = require("../fdb");
const { getSettings } = require("../settings");
const { allowedClassIds } = require("../class-access");
const { asyncHandler, toBoolean, logActivity } = require("../utils");
const { buildClassEarlyWarning } = require("../early-warning");
const { z } = require("zod");

const router = express.Router();

const attendanceSaveSchema = z.object({
  classId: z.coerce.number().int().positive(),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/,"Use YYYY-MM-DD date."),
  records: z.array(z.object({
    studentId: z.coerce.number().int().positive(),
    status: z.enum(["present","absent","late","excused"])
  })).max(500)
});

async function loadScopedClasses(user) {
  const [classes, allowed] = await Promise.all([listClasses(), allowedClassIds(user)]);
  return classes.filter(cls => allowed.has(Number(cls.id))).sort((a,b)=>a.name.localeCompare(b.name));
}

router.get("/classes", asyncHandler(async (req, res) => {
  const classes = await loadScopedClasses(req.user);
  res.json({ classes: classes.map(c => ({ id: c.id, name: c.name })) });
}));

// Early warning report for one class (teacher: own classes only; admin: any).
router.get("/report", asyncHandler(async (req, res) => {
  const classes = await loadScopedClasses(req.user);
  if (!classes.length) return res.json({ report: null, classes: [] });

  let selected = classes[0];
  if (req.query.classId !== undefined && req.query.classId !== "") {
    const classId = Number(req.query.classId);
    const found = classes.find(c => Number(c.id) === classId);
    if (!found) {
      const exists = Number.isInteger(classId) && classId > 0 ? await getDocById("classes", classId) : null;
      return res.status(exists ? 403 : 404).json({ error: exists ? "That class is outside your scope." : "Class not found." });
    }
    selected = found;
  }

  const [students, classQuizzes, settings, attendanceRecords] = await Promise.all([
    listWhere("users", "class_id", selected.id),
    listWhere("quizzes", "class_id", selected.id),
    getSettings(),
    listWhere("attendance", "class_id", Number(selected.id))
  ]);

  // Include archived/deleted quizzes so past assessments still count toward the
  // trend and titles are preserved (matching the student's own progress view).
  const quizIds = classQuizzes.map(q => Number(q.id));
  const submissions = quizIds.length ? await listWhereIn("submissions", "quiz_id", quizIds) : [];
  // also include unscoped-by-quiz submissions for class as fallback
  const classSubsFallback = submissions.length ? submissions : await listWhere("submissions", "class_id", Number(selected.id));
  const quizDocs = quizIds.length ? await getManyByIds("quizzes", quizIds) : [];

  const report = buildClassEarlyWarning({
    cls: selected,
    students: students.filter(s => s.role === "student" && toBoolean(s.active) !== false),
    submissions: classSubsFallback,
    attendanceRecords,
    settings,
    quizDocs
  });

  res.json({ report, classes: classes.map(c => ({ id: c.id, name: c.name })) });
}));

// List attendance for a class (optionally by date)
router.get("/attendance", asyncHandler(async (req, res) => {
  const classes = await loadScopedClasses(req.user);
  const classId = req.query.classId ? Number(req.query.classId) : (classes[0] ? Number(classes[0].id) : null);
  if (!classId) return res.json({ records: [], classes: [] });
  const found = classes.find(c => Number(c.id) === classId);
  if (!found) return res.status(403).json({ error: "That class is outside your scope." });
  const records = (await listWhere("attendance", "class_id", classId))
    .filter(r => !req.query.date || r.date === String(req.query.date))
    .sort((a,b)=> String(b.date).localeCompare(String(a.date)) || Number(a.student_id)-Number(b.student_id))
    .slice(0, 500);
  res.json({ classId, records, classes: classes.map(c => ({ id: c.id, name: c.name })) });
}));

// Save attendance records (one per student per class/date; simple upsert by scan).
router.post("/attendance", asyncHandler(async (req, res) => {
  const input = attendanceSaveSchema.parse(req.body);
  const allowed = await allowedClassIds(req.user);
  if (!allowed.has(Number(input.classId))) return res.status(403).json({ error: "That class is outside your scope." });

  const roster = (await listWhere("users", "class_id", Number(input.classId)))
    .filter(u => u.role === "student");
  const rosterIds = new Set(roster.map(s => Number(s.id)));
  const byStudentInput = new Map();
  for (const rec of input.records) {
    if (!rosterIds.has(Number(rec.studentId))) {
      return res.status(400).json({ error: "One or more students are not in this class." });
    }
    byStudentInput.set(Number(rec.studentId), rec.status);
  }

  const existing = (await listWhere("attendance", "class_id", Number(input.classId)))
    .filter(r => r.date === input.date);
  const byStudent = new Map(existing.map(r => [Number(r.student_id), r]));

  let saved = 0;
  for (const [studentId, status] of byStudentInput) {
    const current = byStudent.get(studentId);
    if (current) {
      await updateDocById("attendance", current.id, { status, recorded_by: req.user.id, updated_at: new Date() });
    } else {
      await insertDoc("attendance", {
        class_id: Number(input.classId),
        student_id: studentId,
        date: input.date,
        status,
        recorded_by: req.user.id,
        created_at: new Date(),
        updated_at: new Date()
      });
    }
    saved += 1;
  }

  await logActivity(req.user, `Recorded attendance for class ${input.classId} (${input.date}, ${saved} students)`);
  res.json({ ok: true, saved });
}));

module.exports = router;
