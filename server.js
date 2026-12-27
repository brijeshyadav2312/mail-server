require("dotenv").config();
const express = require("express");
const nodemailer = require("nodemailer");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();

/* TRUST PROXY (Render / reverse proxies) */
app.set("trust proxy", 1);

/* MIDDLEWARE */
app.use(express.json({ limit: "16kb" }));

const DEFAULT_ORIGINS = [
  "https://my-portfolio-chi-brown-62.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const envOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = new Set([...DEFAULT_ORIGINS, ...envOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser health checks / curl (no Origin header)
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed"));
    },
    methods: ["POST", "GET", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  })
);

/* RATE LIMIT */
const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    msg: "Too many requests. Try again in a few minutes.",
  },
});
app.use("/send-mail", limiter);

/* SMTP */
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL,
    pass: process.env.EMAIL_PASS,
  },
  connectionTimeout: 10000,
  socketTimeout: 10000,
});

/* VERIFY MAIL SERVER */
transporter.verify((err) => {
  if (err) console.log("Mail verify error:", err.message);
  else console.log("Mail server ready");
});

/* HELPERS */
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const sanitizeHeader = (value) => String(value).replace(/[\r\n]+/g, " ").trim();

/* ROUTES */
app.get("/", (req, res) => {
  res.json({ success: true, status: "Mail API running" });
});

app.get("/health", (req, res) => {
  res.json({ success: true, ok: true });
});

app.post("/send-mail", async (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const topic = typeof body.topic === "string" ? body.topic.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        msg: "Name, email, and message are required.",
      });
    }

    if (name.length > 120 || email.length > 160 || topic.length > 120) {
      return res.status(400).json({
        success: false,
        msg: "One or more fields are too long.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        msg: "Please provide a valid email address.",
      });
    }

    if (phone && !/^\+?[\d\s()-]{10,20}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        msg: "Phone number must be at least 10 digits.",
      });
    }

    if (message.length < 10) {
      return res.status(400).json({
        success: false,
        msg: "Message must be at least 10 characters.",
      });
    }

    if (message.length > 2000) {
      return res.status(400).json({
        success: false,
        msg: "Message must be 2000 characters or fewer.",
      });
    }

    if (!process.env.EMAIL || !process.env.EMAIL_PASS) {
      return res.status(503).json({
        success: false,
        msg: "Mail service is not configured.",
      });
    }

    const safeTopic = sanitizeHeader(topic || "New Contact Message");
    const safeName = sanitizeHeader(name);

    const mailOptions = {
      from: `"Portfolio" <${process.env.EMAIL}>`,
      to: process.env.EMAIL,
      replyTo: sanitizeHeader(email),
      subject: `Portfolio: ${safeTopic} (${safeName})`,
      text: [
        `Topic: ${safeTopic}`,
        `Name: ${name}`,
        `Email: ${email}`,
        phone ? `Phone: ${phone}` : null,
        "",
        "Message:",
        message,
      ]
        .filter(Boolean)
        .join("\n"),
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.5;color:#181512;">
          <h3 style="margin:0 0 12px;">${escapeHtml(safeTopic)}</h3>
          <p style="margin:4px 0;"><b>Name:</b> ${escapeHtml(name)}</p>
          <p style="margin:4px 0;"><b>Email:</b> ${escapeHtml(email)}</p>
          ${phone ? `<p style="margin:4px 0;"><b>Phone:</b> ${escapeHtml(phone)}</p>` : ""}
          <p style="margin:14px 0 4px;"><b>Message:</b></p>
          <p style="margin:0;white-space:pre-wrap;">${escapeHtml(message)}</p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    return res.json({
      success: true,
      msg: "Mail sent successfully.",
    });
  } catch (err) {
    console.error("MAIL ERROR:", err.message);
    return res.status(500).json({
      success: false,
      msg: "Server error while sending email.",
    });
  }
});

/* ERROR HANDLER (incl. CORS rejections) */
app.use((err, req, res, next) => {
  if (err && err.message === "CORS origin not allowed") {
    return res.status(403).json({ success: false, msg: "Origin not allowed." });
  }
  return next(err);
});

process.on("unhandledRejection", (err) => {
  console.error("Unhandled rejection:", err);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
