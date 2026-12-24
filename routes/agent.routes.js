
const express =  require("express");

const {
  getAgentStatus,
  sendMessage
} =  require ("../controllers/agent.controller.js");

const router = express.Router();

router.get("/status", getAgentStatus);

router.post("/message", sendMessage);

module.exports = router;
