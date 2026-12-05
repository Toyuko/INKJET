import { BRAND, CONTACT } from "@ijp/shared";

/** Transactional verification email — no prices, no marketing promos. */
export function verifyAccountEmail(opts: { verifyUrl: string; expiresHint: string }) {
  const subject = "Verify your INKJETPRINT account";
  const text = [
    `Welcome to ${BRAND.name}.`,
    "",
    "Confirm your email to activate your account:",
    opts.verifyUrl,
    "",
    `This link expires ${opts.expiresHint}. If you did not create an account, you can ignore this email.`,
    "",
    `Support: ${CONTACT.supportPhone}`,
    `${BRAND.legalName} · Lane Cove West NSW · inkjetprint.com.au`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#141414;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f4;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:8px;overflow:hidden;">
        <tr><td style="background:#141414;padding:20px 24px;">
          <div style="font-size:20px;font-weight:700;letter-spacing:0.04em;color:#ffffff;">INKJET<span style="color:#78BE20;">PRINT</span></div>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">Verify your account</h1>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">Welcome to INKJETPRINT. Confirm your email to activate your account and continue registration.</p>
          <p style="margin:0 0 24px;">
            <a href="${opts.verifyUrl}" style="display:inline-block;background:#78BE20;color:#141414;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:6px;">Verify email</a>
          </p>
          <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#444;">Or paste this link into your browser:</p>
          <p style="margin:0 0 20px;font-size:12px;line-height:1.4;word-break:break-all;color:#444;">${opts.verifyUrl}</p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#666;">This link expires ${opts.expiresHint}. If you did not create an account, ignore this email.</p>
        </td></tr>
        <tr><td style="padding:16px 24px;border-top:1px solid #eee;font-size:12px;color:#666;line-height:1.5;">
          ${BRAND.legalName}<br/>
          Support: ${CONTACT.supportPhone}<br/>
          inkjetprint.com.au
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export function resetPasswordEmail(opts: { resetUrl: string }) {
  const subject = "Reset your INKJETPRINT password";
  const text = [
    "Tap to reset your password:",
    opts.resetUrl,
    "",
    "If you did not ask for this, ignore this email.",
    "",
    `Support: ${CONTACT.supportPhone}`,
  ].join("\n");
  const html = `<!DOCTYPE html><html lang="en"><body style="font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#141414;padding:24px;">
  <div style="font-size:18px;font-weight:700;margin-bottom:16px;">INKJET<span style="color:#78BE20;">PRINT</span></div>
  <p>Tap the button to reset your password.</p>
  <p><a href="${opts.resetUrl}" style="display:inline-block;background:#78BE20;color:#141414;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:6px;">Reset password</a></p>
  <p style="font-size:12px;word-break:break-all;color:#444;">${opts.resetUrl}</p>
  <p style="font-size:13px;color:#666;">If you did not ask for this, ignore this email.</p>
  <p style="font-size:12px;color:#666;">Support: ${CONTACT.supportPhone}</p>
</body></html>`;
  return { subject, text, html };
}
