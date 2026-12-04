
import { Resend } from "resend";

type VerificationEmailInput = {
  to: string;
  name: string;
  verificationUrl: string;
};

type PasswordResetEmailInput = {
  to: string;
  name: string;
  resetUrl: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function getEmailClient() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error("Email service is not configured");
  }

  return {
    resend: new Resend(apiKey),
    from,
  };
}

// EMAIL VERIFICATION
export async function sendVerificationEmail({
  to,
  name,
  verificationUrl,
}: VerificationEmailInput) {
  const { resend, from } = getEmailClient();

  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(verificationUrl);

  const { data, error } = await resend.emails.send({
    from,
    to,
    subject: "Verify your BolSetu AI email address",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px;color:#222">
        <h1>Welcome to BolSetu AI!</h1>
        <p>Hello ${safeName},</p>
        <p>Thank you for creating your BolSetu AI account.</p>
        <p>Please verify your email address by clicking below:</p>
        <a href="${safeUrl}"
          style="display:inline-block;background:#5b45e0;color:white;padding:14px 24px;text-decoration:none;border-radius:8px">
          Verify my email
        </a>
        <p>This verification link expires after 24 hours.</p>
        <p>If you didn't create this account, you can ignore this email.</p>
        <p>— BolSetu AI Team</p>
      </div>
    `,
    text: `
Welcome to BolSetu AI!

Hello ${name || "there"},

Please verify your email address using this link:

${verificationUrl}

This link expires after 24 hours.

— BolSetu AI Team
    `,
  });

  if (error) {
    console.error("Resend verification email failed:", error.message);
    throw new Error("Unable to send verification email");
  }

  return { id: data?.id };
}

// PASSWORD RESET
export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: PasswordResetEmailInput) {
  const { resend, from } = getEmailClient();

  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(resetUrl);

  const { data, error } = await resend.emails.send({
    from,
    to,
    subject: "Reset your BolSetu AI password",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px;color:#222">
        <h1>Password reset request</h1>
        <p>Hello ${safeName},</p>
        <p>We received a request to reset your BolSetu AI password.</p>
        <p>Click below to choose a new password:</p>
        <a href="${safeUrl}"
          style="display:inline-block;background:#5b45e0;color:white;padding:14px 24px;text-decoration:none;border-radius:8px">
          Reset my password
        </a>
        <p>This password reset link expires after 30 minutes.</p>
        <p>If you didn't request this change, ignore this email. Your password will remain unchanged.</p>
        <p>— BolSetu AI Team</p>
      </div>
    `,
    text: `
Hello ${name || "there"},

We received a request to reset your BolSetu AI password.

Use this link to choose a new password:

${resetUrl}

This link expires after 30 minutes.

If you didn't request this change, ignore this email.

— BolSetu AI Team
    `,
  });

  if (error) {
    console.error("Resend password reset email failed:", error.message);
    throw new Error("Unable to send password reset email");
  }

  return { id: data?.id };
}
