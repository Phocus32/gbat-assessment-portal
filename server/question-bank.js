"use strict";

const { parseOptions } = require("./utils");

/**
 * Shape a questions collection row for the API. Teacher and admin bank views
 * share this mapping so the two screens always show the same question data.
 */
function mapQuestion(row, classMap = new Map()) {
  const classId = row.class_id === null || row.class_id === undefined
    ? null
    : Number(row.class_id);
  return {
    id: row.id,
    text: row.question_text,
    options: parseOptions(row.options),
    correctIndex: Number(row.correct_index),
    solution: row.solution,
    subject: row.subject || "General",
    subjectId: row.subject_id || null,
    classId,
    className: classId ? (classMap.get(classId) || null) : null,
    diagramSvg: row.diagram_svg || null,
    creatorId: row.created_by,
    creatorName: row.creator_name || null,
    createdAt: row.created_at
  };
}

module.exports = { mapQuestion };
