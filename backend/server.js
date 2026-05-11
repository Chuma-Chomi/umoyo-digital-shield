const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
require("dotenv").config();
require("./db/schema");

const app = express();
app.use(require("helmet")());
app.use(require("compression")());
app.use(cors());
app.use(express.json());

// Rate limit login to 10 attempts per 15 minutes
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: { error: "Too many login attempts" } });

const { authenticate } = require("./middleware/auth");

app.use("/api/auth/login", loginLimiter);
app.use("/api/auth",      require("./routes/auth"));
app.use("/api/locations", require("./routes/location"));
app.use("/api/community", authenticate, require("./routes/community"));
app.use("/api/school",    require("./routes/school"));
app.use("/api/clinic",    authenticate, require("./routes/clinic"));
app.use("/api/market",    require("./routes/market"));
app.use("/api/healer",    require("./routes/healer"));
app.use("/api/district",  authenticate, require("./routes/district"));
app.use("/api/admin",         authenticate, require("./routes/admin"));
app.use("/api/notifications", authenticate, require("./routes/notifications"));

require('./services/outbreakEngine'); // start outbreak detection service

app.get("/api/health", (req, res) => res.json({ status: "Umoyo running", version: "1.0" }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server on port ${PORT}`));
