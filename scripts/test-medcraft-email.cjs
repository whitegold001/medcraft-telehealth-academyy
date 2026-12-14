
const { loadEnvConfig } = require("@next/env");
const nodemailer = require("nodemailer");

loadEnvConfig(process.cwd());

const host = process.env.SMTP_HOST || "smtp.gmail.com";
const port = Number(process.env.SMTP_PORT || 587);
const secure = process.env.SMTP_SECURE
  ? process.env.SMTP_SECURE.trim().toLowerCase() === "true"
  : port === 465;
const user = process.env.SMTP_USER;
const password = (process.env.SMTP_PASS || "").replace(/\s/g, "");

const from =
  process.env.SMTP_FROM ||
  `"MedCraft Telehealth Academy" <${user || ""}>`;

const recipient =
  process.env.SMTP_TEST_TO || user;

console.log("\nMEDCRAFT EMAIL DELIVERY TEST");
console.log("============================");

console.log("SMTP Host:", host);
console.log("SMTP Port:", port);
console.log("SMTP Username configured:", Boolean(user));
console.log("SMTP Password configured:", Boolean(password));
console.log("SMTP Password length:", password.length);
console.log("Test recipient configured:", Boolean(recipient));

if (!user || !password || !recipient) {
  console.error("\nERROR: SMTP configuration is incomplete.");
  process.exit(1);
}

if (host === "smtp.gmail.com" && password.length !== 16) {
  console.error(
    "\nERROR: Gmail App Password must contain exactly 16 characters after removing spaces."
  );
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host,
  port,
  secure,
  requireTLS: !secure && port !== 25,

  auth: {
    user,
    pass: password,
  },

  tls: {
    minVersion: "TLSv1.2",
  },

  connectionTimeout: 20000,
  greetingTimeout: 15000,
  socketTimeout: 30000,
});

async function testEmail() {
  try {
    console.log("\nChecking SMTP authentication...");

    await transporter.verify();

    console.log("PASS: SMTP authentication successful.");

    console.log("\nSending test email...");

    const result = await transporter.sendMail({
      from,
      to: recipient,
      subject: "MedCraft Student Account Email Test",

      text: `
Hello,

This is a test email from MedCraft Telehealth Academy.

Your academy email delivery system is working correctly.

MedCraft Telehealth Academy
Bridging Skills to Virtual Healthcare.
      `.trim(),

      html: `
        <div style="font-family:Arial,sans-serif;padding:25px;">
          <h2 style="color:#082C8B;">
            MedCraft Telehealth Academy
          </h2>

          <p>Your academy email delivery system is working correctly.</p>

          <p style="color:#12B6AE;font-weight:bold;">
            Email Test Successful
          </p>

          <p>Bridging Skills to Virtual Healthcare.</p>
        </div>
      `,
    });

    if (!result.accepted || result.accepted.length === 0) {
      throw new Error("SMTP did not accept the test email.");
    }

    console.log("\n================================");
    console.log("EMAIL DELIVERY TEST SUCCESSFUL");
    console.log("================================");
    console.log("Accepted recipient:", result.accepted.join(", "));
    console.log("Message ID:", result.messageId);
    console.log("\nCheck your MedCraft Gmail inbox.");

  } catch (error) {
    console.error("\nEMAIL DELIVERY TEST FAILED");
    console.error("Code:", error.code || "Unknown");
    console.error("Response Code:", error.responseCode || "N/A");
    console.error("Command:", error.command || "N/A");
    console.error("Message:", error.message);

    process.exitCode = 1;

  } finally {
    transporter.close();
  }
}

testEmail();
