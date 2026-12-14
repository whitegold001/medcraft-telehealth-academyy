
const tls = require("node:tls");

const SMTP_HOST = "smtp.gmail.com";
const SMTP_PORT = 465;

console.log("\nMEDCRAFT SMTP CERTIFICATE DIAGNOSTIC");
console.log("------------------------------------");
console.log("Node version:", process.version);
console.log("SMTP host:", SMTP_HOST);
console.log("SMTP port:", SMTP_PORT);
console.log("System CA enabled:", process.env.NODE_USE_SYSTEM_CA || "Not set");
console.log("\nConnecting to Gmail for certificate inspection...");
console.log("No email credentials will be transmitted.\n");

const socket = tls.connect({
  host: SMTP_HOST,
  port: SMTP_PORT,
  servername: SMTP_HOST,

  // Diagnostic only: inspect the certificate presented
  // without sending SMTP credentials or email.
  rejectUnauthorized: false,
});

socket.setTimeout(15000);

socket.once("secureConnect", () => {
  console.log("TLS connection established.");

  console.log(
    "Certificate validation:",
    socket.authorized ? "PASSED" : "FAILED"
  );

  console.log(
    "Validation error:",
    socket.authorizationError || "None"
  );

  console.log("\nCERTIFICATE CHAIN");
  console.log("-----------------");

  let certificate = socket.getPeerCertificate(true);

  const seen = new Set();
  let index = 1;

  while (
    certificate &&
    Object.keys(certificate).length > 0
  ) {
    const fingerprint =
      certificate.fingerprint256 || `certificate-${index}`;

    if (seen.has(fingerprint)) {
      break;
    }

    seen.add(fingerprint);

    console.log(`\nCertificate ${index}`);

    console.log(
      "Subject:",
      JSON.stringify(certificate.subject || {})
    );

    console.log(
      "Issuer:",
      JSON.stringify(certificate.issuer || {})
    );

    console.log(
      "Valid from:",
      certificate.valid_from || "Unknown"
    );

    console.log(
      "Valid until:",
      certificate.valid_to || "Unknown"
    );

    console.log(
      "Fingerprint:",
      fingerprint
    );

    console.log(
      "Alternative names:",
      certificate.subjectaltname || "Not available"
    );

    const nextCertificate =
      certificate.issuerCertificate;

    if (
      !nextCertificate ||
      nextCertificate === certificate
    ) {
      break;
    }

    certificate = nextCertificate;
    index++;
  }

  console.log("\n------------------------------------");
  console.log("DIAGNOSTIC COMPLETED");
  console.log("------------------------------------\n");

  socket.end();
});

socket.once("timeout", () => {
  console.error("Connection timed out.");
  socket.destroy();
  process.exitCode = 1;
});

socket.once("error", (error) => {
  console.error("TLS connection error:");
  console.error(error.message);
  process.exitCode = 1;
});
