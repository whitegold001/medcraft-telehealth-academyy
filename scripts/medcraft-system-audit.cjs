/**
 * MedCraft Telehealth Academy
 * Final Integration & System Audit
 *
 * Checks:
 * - Project structure
 * - Required application files
 * - Required npm dependencies
 * - Environment variable configuration
 * - Gmail App Password format (without displaying it)
 * - .gitignore protection for environment files
 * - Accidental server-secret references in client components
 *
 * This script does not modify your project.
 */

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const ENV_FILE = path.join(ROOT, ".env.local");

let passed = 0;
let warnings = 0;
let failed = 0;

function printStatus(status, message) {
  const symbols = {
    PASS: "[PASS]",
    WARN: "[WARN]",
    FAIL: "[FAIL]",
  };

  console.log(`${symbols[status]} ${message}`);

  if (status === "PASS") passed++;
  if (status === "WARN") warnings++;
  if (status === "FAIL") failed++;
}

function fileExists(relativePath) {
  return fs.existsSync(path.join(ROOT, relativePath));
}

function readText(relativePath) {
  const fullPath = path.join(ROOT, relativePath);

  if (!fs.existsSync(fullPath)) {
    return null;
  }

  try {
    return fs.readFileSync(fullPath, "utf8");
  } catch {
    return null;
  }
}

function parseEnvFile(filePath) {
  const values = {};

  if (!fs.existsSync(filePath)) {
    return values;
  }

  const contents = fs.readFileSync(filePath, "utf8");

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const match = trimmed.match(
      /^(?:export\s+)?([\w.-]+)\s*=\s*(.*)$/
    );

    if (!match) continue;

    const key = match[1];
    let value = match[2].trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "").trim();
    }

    values[key] = value;
  }

  return values;
}

const envFromFile = parseEnvFile(ENV_FILE);

function getEnv(name) {
  const processValue = process.env[name];

  if (
    typeof processValue === "string" &&
    processValue.trim() !== ""
  ) {
    return processValue.trim();
  }

  const fileValue = envFromFile[name];

  if (typeof fileValue === "string" && fileValue.trim() !== "") {
    return fileValue.trim();
  }

  return "";
}

function checkEnvironment(name, description) {
  const value = getEnv(name);

  if (value) {
    printStatus("PASS", `${description} is configured.`);
    return value;
  }

  printStatus("FAIL", `${description} is missing.`);
  return "";
}

function walkSourceFiles(directory, output = []) {
  if (!fs.existsSync(directory)) return output;

  const excluded = new Set([
    "node_modules",
    ".next",
    ".git",
    "dist",
    "build",
  ]);

  for (const entry of fs.readdirSync(directory, {
    withFileTypes: true,
  })) {
    if (excluded.has(entry.name)) continue;

    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, output);
      continue;
    }

    if (/\.(tsx?|jsx?)$/i.test(entry.name)) {
      output.push(fullPath);
    }
  }

  return output;
}

function relativePath(fullPath) {
  return path.relative(ROOT, fullPath);
}

console.log("");
console.log("==================================================");
console.log(" MEDCRAFT TELEHEALTH ACADEMY");
console.log(" FINAL SYSTEM AUDIT");
console.log("==================================================");
console.log("");

/* --------------------------------------------------
   1. PROJECT ROOT
-------------------------------------------------- */

console.log("1. PROJECT STRUCTURE");

if (fileExists("package.json")) {
  printStatus("PASS", "package.json found.");
} else {
  printStatus("FAIL", "package.json is missing. Run this script from the project root.");
}

if (fileExists("app")) {
  printStatus("PASS", "Root app directory found.");
} else if (fileExists("src/app")) {
  printStatus("PASS", "src/app directory found.");
} else {
  printStatus("FAIL", "Neither app nor src/app directory was found.");
}

if (fileExists("tsconfig.json")) {
  printStatus("PASS", "TypeScript configuration found.");
} else {
  printStatus("WARN", "tsconfig.json was not found.");
}

if (fileExists(".env.local")) {
  printStatus("PASS", ".env.local file found.");
} else {
  printStatus("FAIL", ".env.local file is missing.");
}

console.log("");

/* --------------------------------------------------
   2. REQUIRED APPLICATION FILES
-------------------------------------------------- */

console.log("2. APPLICATION MODULE FILES");

const requiredFiles = [
  // Certificate system
  "lib/certificates/generateCertificate.ts",
  "app/api/certificates/issue/route.ts",
  "app/api/admin/certificates/route.ts",
  "app/student/certificates/page.tsx",
  "app/admin/certificates/page.tsx",
  "app/verify-certificate/[token]/page.tsx",

  // Communications system
  "lib/email/sendAcademyEmail.ts",
  "lib/email/sendCertificateEmail.ts",
  "app/api/admin/communications/route.ts",
  "app/api/admin/communications/history/route.ts",
  "app/admin/communications/page.tsx",
  "app/admin/communications/history/page.tsx",

  // Attendance system
  "app/api/admin/attendance/route.ts",
  "app/api/admin/attendance/analytics/route.ts",
  "app/api/student/attendance/route.ts",
  "app/admin/attendance/page.tsx",
  "app/admin/attendance/analytics/page.tsx",
  "app/student/attendance/page.tsx",
];

for (const relativePath of requiredFiles) {
  if (fileExists(relativePath)) {
    printStatus("PASS", relativePath);
  } else {
    printStatus("WARN", `Missing: ${relativePath}`);
  }
}

console.log("");

/* --------------------------------------------------
   3. NPM DEPENDENCIES
-------------------------------------------------- */

console.log("3. REQUIRED NPM DEPENDENCIES");

const packageText = readText("package.json");
let packageJson = null;

if (packageText) {
  try {
    packageJson = JSON.parse(packageText);
  } catch {
    printStatus("FAIL", "package.json contains invalid JSON.");
  }
} else {
  printStatus("FAIL", "Could not read package.json.");
}

const dependencies = {
  next: "Next.js",
  react: "React",
  "react-dom": "React DOM",
  typescript: "TypeScript",
  "@supabase/supabase-js": "Supabase JavaScript client",
  "pdf-lib": "PDF certificate generator",
  qrcode: "QR code generator",
  nodemailer: "Nodemailer email service",
};

if (packageJson) {
  const installedDependencies = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  for (const [packageName, label] of Object.entries(dependencies)) {
    if (installedDependencies[packageName]) {
      printStatus("PASS", `${label} dependency is declared.`);
    } else {
      printStatus("WARN", `${label} dependency is not declared: ${packageName}`);
    }
  }

  const scripts = packageJson.scripts || {};

  if (scripts.dev) {
    printStatus("PASS", "Development script is configured.");
  } else {
    printStatus("FAIL", "npm run dev is not configured.");
  }

  if (scripts.build) {
    printStatus("PASS", "Production build script is configured.");
  } else {
    printStatus("FAIL", "npm run build is not configured.");
  }
}

console.log("");

/* --------------------------------------------------
   4. ENVIRONMENT VARIABLES
-------------------------------------------------- */

console.log("4. SUPABASE CONFIGURATION");

const supabaseUrl = checkEnvironment(
  "NEXT_PUBLIC_SUPABASE_URL",
  "Supabase project URL"
);

checkEnvironment(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "Supabase publishable key"
);

checkEnvironment(
  "SUPABASE_SERVICE_ROLE_KEY",
  "Server-side Supabase service role key"
);

if (supabaseUrl) {
  try {
    const parsedUrl = new URL(supabaseUrl);

    if (
      parsedUrl.protocol === "https:" &&
      parsedUrl.hostname.endsWith(".supabase.co")
    ) {
      printStatus("PASS", "Supabase URL format looks valid.");
    } else {
      printStatus("WARN", "Supabase URL is not in the expected project URL format.");
    }
  } catch {
    printStatus("FAIL", "Supabase project URL is invalid.");
  }
}

checkEnvironment(
  "NEXT_PUBLIC_SITE_URL",
  "Application site URL"
);

console.log("");

/* --------------------------------------------------
   5. EMAIL CONFIGURATION
-------------------------------------------------- */

console.log("5. GMAIL SMTP CONFIGURATION");

const smtpHost = getEnv("SMTP_HOST");
const smtpPort = getEnv("SMTP_PORT");
const smtpUser = getEnv("SMTP_USER");
const smtpPass = getEnv("SMTP_PASS");
const smtpFrom = getEnv("SMTP_FROM");

if (smtpHost) {
  printStatus("PASS", "SMTP host is configured.");
} else {
  printStatus("FAIL", "SMTP_HOST is missing.");
}

if (smtpPort === "587" || smtpPort === "465") {
  printStatus("PASS", "SMTP port is set to 587 or 465.");
} else if (smtpPort) {
  printStatus("WARN", "SMTP port is neither 587 nor 465.");
} else {
  printStatus("FAIL", "SMTP_PORT is missing.");
}

if (smtpUser) {
  printStatus("PASS", "SMTP username is configured.");
} else {
  printStatus("FAIL", "SMTP_USER is missing.");
}

if (smtpPass) {
  printStatus("PASS", "SMTP password is configured.");

  if (
    smtpHost.toLowerCase() === "smtp.gmail.com" &&
    smtpPass.replace(/\s/g, "").length !== 16
  ) {
    printStatus(
      "FAIL",
      "Gmail App Password must contain exactly 16 characters after spaces are removed."
    );
  } else {
    printStatus("PASS", "SMTP password format passed the available check.");
  }
} else {
  printStatus("FAIL", "SMTP_PASS is missing.");
}

if (smtpFrom) {
  printStatus("PASS", "SMTP sender address is configured.");
} else {
  printStatus("FAIL", "SMTP_FROM is missing.");
}

console.log("");

/* --------------------------------------------------
   6. SECRET PROTECTION
-------------------------------------------------- */

console.log("6. SERVER SECRET PROTECTION");

const publicServiceKey = getEnv(
  "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY"
);

if (publicServiceKey) {
  printStatus(
    "FAIL",
    "A service-role key appears to use a NEXT_PUBLIC_ variable name. Remove it from public configuration."
  );
} else {
  printStatus("PASS", "No NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY variable found.");
}

const gitignore = readText(".gitignore");

if (gitignore) {
  const protectsEnv =
    /\.env\*/i.test(gitignore) ||
    /^\.env(?:\.local)?$/im.test(gitignore);

  if (protectsEnv) {
    printStatus("PASS", ".gitignore appears to protect environment files.");
  } else {
    printStatus(
      "WARN",
      "Confirm that .env.local is excluded from Git in .gitignore."
    );
  }
} else {
  printStatus("WARN", ".gitignore was not found.");
}

const sourceDirectories = [
  path.join(ROOT, "app"),
  path.join(ROOT, "src", "app"),
  path.join(ROOT, "components"),
  path.join(ROOT, "src", "components"),
];

const sourceFiles = [];

for (const directory of sourceDirectories) {
  walkSourceFiles(directory, sourceFiles);
}

let clientSecretExposure = false;

for (const fullPath of sourceFiles) {
  const contents = readText(relativePath(fullPath));

  if (!contents) continue;

  const isClientComponent =
    /^\s*["']use client["'];?/m.test(contents);

  if (!isClientComponent) continue;

  const containsServerSecretReference =
    /SUPABASE_SERVICE_ROLE_KEY|NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/i.test(
      contents
    );

  if (containsServerSecretReference) {
    clientSecretExposure = true;

    printStatus(
      "FAIL",
      `Check server-secret reference in client component: ${relativePath(fullPath)}`
    );
  }
}

if (!clientSecretExposure) {
  printStatus("PASS", "No service-role environment reference found in scanned client components.");
}

console.log("");

/* --------------------------------------------------
   7. SUMMARY
-------------------------------------------------- */

console.log("==================================================");
console.log(" AUDIT SUMMARY");
console.log("==================================================");
console.log(`Passed:   ${passed}`);
console.log(`Warnings: ${warnings}`);
console.log(`Failed:   ${failed}`);
console.log("");

if (failed === 0 && warnings === 0) {
  console.log("RESULT: All checks passed.");
} else if (failed === 0) {
  console.log("RESULT: No critical configuration failures, but review the warnings.");
} else {
  console.log("RESULT: Fix the failed checks before final deployment testing.");
}

console.log("");
console.log("IMPORTANT:");
console.log("- This audit does not print your passwords or private keys.");
console.log("- It does not test Supabase database connectivity.");
console.log("- It does not send test emails.");
console.log("- It does not replace TypeScript or production-build testing.");
console.log("==================================================");
console.log("");

if (failed > 0) {
  process.exitCode = 1;
}