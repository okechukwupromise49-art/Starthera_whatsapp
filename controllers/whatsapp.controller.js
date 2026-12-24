
const verifyWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (
    mode === "subscribe" &&
    token === process.env.WHATSAPP_VERIFY_TOKEN
  ) {
    console.log("WhatsApp webhook verified!");

    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
};

const receiveWebhook = (req, res) => {
  try {
    const body = req.body;

    console.log(
      "Incoming WhatsApp webhook:",
      JSON.stringify(body, null, 2)
    );

    if (body.object === "whatsapp_business_account") {
      const entries = body.entry || [];

      for (const entry of entries) {
        const changes = entry.changes || [];

        for (const change of changes) {
          const messages = change.value?.messages || [];

          for (const message of messages) {
            console.log("Sender:", message.from);
            console.log("Message:", message.text?.body || message.type);
          }
        }
      }
    }

    return res.sendStatus(200);

  } catch (error) {
    console.error("Webhook error:", error.message);
    return res.sendStatus(500);
  }
};

module.exports = {
  verifyWebhook,
  receiveWebhook
};
