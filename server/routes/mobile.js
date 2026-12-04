"use strict";

const express = require("express");
const {
  insertDoc,
  listWhere,
  updateDocById,
  deleteDocById
} = require("../fdb");
const { asyncHandler, logActivity } = require("../utils");

const router = express.Router();
const TOKEN_PATTERN = /^[\w:\-.]{20,4096}$/;

function cleanToken(value) {
  const token = String(value || "").trim();
  return TOKEN_PATTERN.test(token) ? token : null;
}

// Registers a native push token for the signed-in account. Tokens are opaque
// device credentials; they are never returned through the API.
router.post("/push-token", asyncHandler(async (req, res) => {
  const token = cleanToken(req.body && req.body.token);
  if (!token) return res.status(400).json({ error: "A valid push token is required." });

  const deviceId = String((req.body && req.body.deviceId) || "").slice(0, 128);
  const platform = String((req.body && req.body.platform) || "").slice(0, 32);
  const existing = await listWhere("push_tokens", "token", token);

  if (existing.length) {
    await updateDocById("push_tokens", existing[0].id, {
      user_id: req.user.id,
      device_id: deviceId,
      platform,
      active: true,
      updated_at: new Date()
    });
    return res.json({ ok: true });
  }

  await insertDoc("push_tokens", {
    user_id: req.user.id,
    token,
    device_id: deviceId,
    platform,
    active: true,
    created_at: new Date(),
    updated_at: new Date()
  });
  await logActivity(req.user, "Registered mobile push notifications", { event: "push_token_registered" });
  return res.status(201).json({ ok: true });
}));

router.delete("/push-token", asyncHandler(async (req, res) => {
  const token = cleanToken(req.query.token);
  if (!token) return res.status(400).json({ error: "A valid push token is required." });
  const existing = await listWhere("push_tokens", "token", token);
  const owned = existing.find(row => Number(row.user_id) === Number(req.user.id));
  if (owned) await deleteDocById("push_tokens", owned.id);
  return res.json({ ok: true });
}));

module.exports = router;
