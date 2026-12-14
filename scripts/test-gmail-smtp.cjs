
const nodemailer = require("nodemailer");

async function testGmailSMTP() {
  const user = process.env.SMTP_USER;

  const password = (
    process.env.SMTP_PASS || ""
  ).replace(/\s/g, "");

  console.log("\nMEDCRAFT GMAIL SMTP TEST");
  console.log("------------------------");

  console.log("SMTP user:", user || "MISSING");
  console.log("Password configured:", Boolean(password));
  console.log("Password length:", password.length);
  console.log("SMTP host:", "smtp.gmail.com");
  console.log("SMTP port:", 587);

  if (!user || !password) {
    throw new Error(
      "SMTP_USER or SMTP_PASS is missing."
    );
  }

  if (password.length !== 16) {
    throw new Error(
      "The App Password should contain 16 characters after removing spaces."
    );
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    requireTLS: true,

    auth: {
      user,
      pass: password,
    },

    tls: {
      servername: "smtp.gmail.com",
      rejectUnauthorized: true,
      minVersion: "TLSv1.2",
    },

    connectionTimeout: 20000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });

  try {
    await transporter.verify();

    console.log("\nSUCCESS!");
    console.log("Gmail SMTP authentication is working.");
    console.log("MedCraft can now authenticate with Gmail.");

  } catch (error) {
    console.error("\nSMTP AUTHENTICATION FAILED");

    console.error("Error code:", error.code || "Unknown");
    console.error("Response:", error.response || "No response");
    console.error("Message:", error.message);

    throw error;

  } finally {
    transporter.close();
  }
}

testGmailSMTP().catch(() => {
  process.exitCode = 1;
});
