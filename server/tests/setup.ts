import "dotenv/config";
process.env.JWT_SECRET ??= "test-secret-test-secret-123";
// Tests must behave the same on every machine: verification required, and never send real email.
process.env.AUTO_VERIFY = "false";
for (const k of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"]) delete process.env[k];
