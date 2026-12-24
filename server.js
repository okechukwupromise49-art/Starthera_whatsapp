require("dotenv").config();

const express = require("express");
const cors = require("cors")
const dns = require("node:dns");
const mongoose = require("mongoose");
const app = express();
const agentRoutes = require("./routes/agent.routes.js");
const whatsappRoutes = require("./routes/whatsapp.routes");

dns.setServers(["8.8.8.8", "8.8.4.4"])



app.use(cors());


mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) =>
    console.error(
      "❌ MongoDB connection error:",
      err.message
    )
  );


  
app.use(express.json());


app.use("/api/agent", agentRoutes);
app.use("/api/whatsapp", whatsappRoutes);

app.get("/", (req, res) => {
  res.send("AI Customer Agent API is running!");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});