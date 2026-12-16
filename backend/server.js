const express = require("express");
const cors = require("cors");
require("dotenv").config();

const helpers = require("./utils/helpers");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "Harvest Hub API" });
});

app.use("/api", require("./routes/auth"));
app.use("/api", require("./routes/products"));
app.use("/api", require("./routes/cart"));
app.use("/api", require("./routes/orders"));
app.use("/api", require("./routes/farmer"));
app.use("/api", require("./routes/admin"));

app.use((err, req, res, next) => {
  if (err.statusCode) {
    return res.status(err.statusCode).json({ message: err.message });
  }
  console.error("Server error:", err);
  res.status(500).json({ message: "Server error. Please try again." });
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Harvest Hub API running at http://localhost:${PORT}`);
  });
}

module.exports = {
  app,
  ...helpers,
};
