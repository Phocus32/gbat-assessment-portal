"use strict";

const { getMessaging } = require("firebase-admin/messaging");
const { listWhere, listWhereIn, deleteDocById } = require("./fdb");

const STALE_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument"
]);

const EMPTY_RESULT = Object.freeze({ sent: 0, failed: 0 });

function stringValues(data) {
  const out = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (value !== undefined && value !== null) out[key] = String(value).slice(0, 512);
  }
  return out;
}

function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("Push delivery timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function sendPushToUsers(userIds, payload) {
  // The emulator suite has no FCM credentials; skip delivery so tests stay fast
  // and never depend on external Google services.
  if (process.env.FIRESTORE_EMULATOR_HOST) return { ...EMPTY_RESULT };

  try {
    const ids = [...new Set((userIds || []).map(Number).filter(Number.isInteger))];
    if (!ids.length) return { ...EMPTY_RESULT };

    const rows = await listWhereIn("push_tokens", "user_id", ids);
    const active = rows.filter(row => row.active !== false && row.token);
    if (!active.length) return { ...EMPTY_RESULT };

    const tokens = [...new Set(active.map(row => row.token))];
    let sent = 0;
    let failed = 0;
    for (let index = 0; index < tokens.length; index += 500) {
      const batch = tokens.slice(index, index + 500);
      try {
        const response = await withTimeout(getMessaging().sendEachForMulticast({
          tokens: batch,
          notification: {
            title: String(payload.title || "Learners Connect").slice(0, 120),
            body: String(payload.body || "").slice(0, 240)
          },
          data: stringValues(payload.data),
          android: {
            priority: "high",
            notification: { channelId: "learners_connect" }
          }
        }), 8000);

        sent += response.successCount;
        failed += response.failureCount;
        const staleTokens = [];
        response.responses.forEach((result, responseIndex) => {
          if (result.success) return;
          const code = String(result.error && result.error.code || "");
          if (STALE_CODES.has(code)) staleTokens.push(batch[responseIndex]);
        });
        for (const token of staleTokens) {
          const stale = active.find(row => row.token === token);
          if (stale) await deleteDocById("push_tokens", stale.id);
        }
      } catch (error) {
        console.error("Push delivery failed:", error && (error.code || error.message));
        failed += batch.length;
      }
    }
    return { sent, failed };
  } catch (error) {
    // Notifications must never break the action that triggered them.
    console.error("Push lookup failed:", error && (error.code || error.message));
    return { ...EMPTY_RESULT };
  }
}

async function sendPushToClass(classId, payload) {
  try {
    if (classId === null || classId === undefined) return { ...EMPTY_RESULT };
    const students = (await listWhere("users", "class_id", Number(classId)))
      .filter(user => user.active !== false);
    return await sendPushToUsers(students.map(user => user.id), payload);
  } catch (error) {
    console.error("Push class lookup failed:", error && (error.code || error.message));
    return { ...EMPTY_RESULT };
  }
}

async function sendPushToStudents(payload) {
  try {
    const students = (await listWhere("users", "role", "student"))
      .filter(user => user.active !== false);
    return await sendPushToUsers(students.map(user => user.id), payload);
  } catch (error) {
    console.error("Push student lookup failed:", error && (error.code || error.message));
    return { ...EMPTY_RESULT };
  }
}

module.exports = { sendPushToUsers, sendPushToClass, sendPushToStudents };
