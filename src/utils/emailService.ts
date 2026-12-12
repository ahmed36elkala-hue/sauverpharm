import nodemailer from "nodemailer";

export interface SendEmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  success: boolean;
  simulated: boolean;
  to: string;
  sender?: string;
  subject?: string;
  messageId?: string;
  provider?: "smtp" | "resend" | "none";
  error?: string;
}

export interface SmtpStatusResult {
  configured: boolean;
  verified: boolean;
  resendConfigured: boolean;
  resendFrom: string;
  readyForDelivery: boolean;
  host: string;
  port: number;
  secure: boolean;
  ownerEmail: string;
  sender: string;
  error?: string;
}

export const DEFAULT_OWNER_EMAIL = "ahmed36elkala@gmail.com";
export const DEFAULT_RESEND_FROM = "SauverPharm <onboarding@resend.dev>";

export function sanitizeHeaderValue(value?: string): string {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

export function isValidEmailAddress(email?: string): boolean {
  const trimmed = sanitizeHeaderValue(email);
  if (!trimmed || trimmed.length > 254) return false;
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(trimmed);
}

function cleanEnvValue(value?: string): string {
  const trimmed = (value || "").trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function extractEmailFromHeader(headerValue: string): string {
  const match = headerValue.match(/<([^<>]+)>/);
  return (match ? match[1] : headerValue).trim();
}

export function getOwnerEmail(): string {
  const envOwner = sanitizeHeaderValue(cleanEnvValue(process.env.OWNER_EMAIL));
  if (envOwner && envOwner.toLowerCase() === "ahmed36elkal@gmail.com") {
    return DEFAULT_OWNER_EMAIL;
  }
  return isValidEmailAddress(envOwner) ? envOwner : DEFAULT_OWNER_EMAIL;
}

export function getResendFrom(): string {
  const rawResendFrom = sanitizeHeaderValue(cleanEnvValue(process.env.RESEND_FROM));
  if (rawResendFrom) {
    const emailPart = extractEmailFromHeader(rawResendFrom).toLowerCase();
    // Resend rejects unverified public webmail domains such as gmail.com
    if (isValidEmailAddress(emailPart) && !emailPart.endsWith("@gmail.com")) {
      return rawResendFrom;
    }
  }
  return DEFAULT_RESEND_FROM;
}

export function getPlatformSender(): string {
  const user = sanitizeHeaderValue(cleanEnvValue(process.env.SMTP_USER));
  const rawFrom = sanitizeHeaderValue(cleanEnvValue(process.env.SMTP_FROM));
  if (rawFrom && isValidEmailAddress(extractEmailFromHeader(rawFrom))) {
    return rawFrom;
  }
  if (user && isValidEmailAddress(user)) {
    return `SauverPharm <${user}>`;
  }
  return "SauverPharm <noreply@sauverpharm.dz>";
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getGmailSmtpConfig() {
  const host = sanitizeHeaderValue(cleanEnvValue(process.env.SMTP_HOST)) || "smtp.gmail.com";
  const parsedPort = Number(cleanEnvValue(process.env.SMTP_PORT) || 465);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 465;
  const secureEnv = cleanEnvValue(process.env.SMTP_SECURE).toLowerCase();
  const secure = secureEnv === "true" ? true : secureEnv === "false" ? false : port === 465;
  const user = sanitizeHeaderValue(cleanEnvValue(process.env.SMTP_USER));
  const pass = cleanEnvValue(process.env.SMTP_PASS).replace(/\s+/g, "");
  const from = getPlatformSender();

  return { host, port, secure, user, pass, from };
}

function sanitizeSmtpError(error: any): string {
  const code = error?.code || "";
  const responseCode = error?.responseCode;

  if (code === "EAUTH" || responseCode === 535 || responseCode === 534) {
    return "فشلت مصادقة خادم البريد (Gmail SMTP): يرجى التأكد من تفعيل التحقق بخطوتين في حساب المرسل واستخدام كلمة مرور تطبيقات Gmail (16 حرفاً) بدلاً من كلمة مرور البريد العادية.";
  }
  if (code === "ESOCKET" || code === "ECONNECTION" || code === "ETIMEDOUT" || code === "ENOTFOUND") {
    return "تعذر الاتصال بخادم Gmail SMTP (smtp.gmail.com:465). يرجى التحقق من الشبكة وإعدادات المنفذ.";
  }
  if (code === "EENVELOPE" || responseCode === 550 || responseCode === 553) {
    return "عنوان البريد الإلكتروني للمستلم غير صالح أو مرفوض من خادم البريد.";
  }

  return "تعذر إرسال البريد الإلكتروني عبر Gmail SMTP. يرجى التحقق من إعدادات الخادم.";
}

function createGmailTransporter() {
  const cfg = getGmailSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    return null;
  }

  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    tls: {
      minVersion: "TLSv1.2",
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

/**
 * Verifies real connectivity and authentication against Gmail SMTP without exposing credentials.
 */
export async function verifyGmailSmtpConnection(): Promise<SmtpStatusResult> {
  const cfg = getGmailSmtpConfig();
  const ownerEmail = getOwnerEmail();
  const resendConfigured = Boolean(cleanEnvValue(process.env.RESEND_API_KEY));
  const resendFrom = getResendFrom();

  if (!cfg.user || !cfg.pass) {
    return {
      configured: false,
      verified: false,
      resendConfigured,
      resendFrom,
      readyForDelivery: resendConfigured,
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      ownerEmail,
      sender: cfg.from,
      error: resendConfigured
        ? "إعدادات Gmail SMTP غير مكتملة، ولكن خدمة Resend البديلة مفعّلة وجاهزة للإرسال."
        : "بيانات مصادقة البريد الإلكتروني (SMTP) غير مكتملة في إعدادات الخادم.",
    };
  }

  try {
    const transporter = createGmailTransporter();
    if (!transporter) {
      return {
        configured: false,
        verified: false,
        resendConfigured,
        resendFrom,
        readyForDelivery: resendConfigured,
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        ownerEmail,
        sender: cfg.from,
        error: "إعدادات SMTP غير مكتملة.",
      };
    }

    await transporter.verify();
    return {
      configured: true,
      verified: true,
      resendConfigured,
      resendFrom,
      readyForDelivery: true,
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      ownerEmail,
      sender: cfg.from,
    };
  } catch (error: any) {
    console.info("[Gmail SMTP Verify Notice]", error?.code || "verification_failed");
    return {
      configured: true,
      verified: false,
      resendConfigured,
      resendFrom,
      readyForDelivery: resendConfigured,
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      ownerEmail,
      sender: cfg.from,
      error: sanitizeSmtpError(error),
    };
  }
}

/**
 * Sends a real email via Gmail SMTP (or Resend fallback) strictly on the backend.
 * Always keeps platform identity in `From` (`SMTP_FROM` / `SMTP_USER`) and places user email in `Reply-To` only.
 */
export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const to = sanitizeHeaderValue(options.to);
  if (!to || !isValidEmailAddress(extractEmailFromHeader(to))) {
    return {
      success: false,
      simulated: false,
      to: "",
      provider: "none",
      error: "عنوان البريد الإلكتروني للمستلم غير صالح.",
    };
  }

  const safeSubject = sanitizeHeaderValue(options.subject) || "إشعار منصة SauverPharm";
  const rawReplyTo = sanitizeHeaderValue(options.replyTo);
  const safeReplyTo = rawReplyTo && isValidEmailAddress(rawReplyTo) ? rawReplyTo : undefined;

  const cfg = getGmailSmtpConfig();
  const resendApiKey = cleanEnvValue(process.env.RESEND_API_KEY);
  let smtpErrorResult: SendEmailResult | null = null;

  // Option 1: Gmail SMTP via Nodemailer (platform From strictly from SMTP_FROM/SMTP_USER, never user email)
  if (cfg.user && cfg.pass) {
    try {
      const transporter = createGmailTransporter();
      if (!transporter) {
        throw new Error("SMTP transporter unavailable");
      }

      const info = await transporter.sendMail({
        from: cfg.from,
        to,
        replyTo: safeReplyTo,
        subject: safeSubject,
        text: options.text,
        html: options.html,
      });

      console.log(`[Gmail SMTP Sent Successfully] MessageId: ${info.messageId} | To: ${to}`);
      return {
        success: true,
        simulated: false,
        to,
        sender: cfg.from,
        subject: safeSubject,
        messageId: info.messageId,
        provider: "smtp",
      };
    } catch (error: any) {
      console.info(`[Gmail SMTP Notice] Delivery rejected (${error?.code || "smtp_error"}) for recipient ${to}`);
      smtpErrorResult = {
        success: false,
        simulated: false,
        to,
        sender: cfg.from,
        subject: safeSubject,
        provider: "smtp",
        error: sanitizeSmtpError(error),
      };
      if (!resendApiKey) {
        return smtpErrorResult;
      }
    }
  }

  // Option 2: Resend HTTP API fallback (when SMTP is not configured or rejected and Resend key is available)
  if (resendApiKey) {
    try {
      const fromAddress = getResendFrom();
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [to],
          subject: safeSubject,
          text: options.text,
          html: options.html,
          reply_to: safeReplyTo,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          success: false,
          simulated: false,
          to,
          sender: fromAddress,
          subject: safeSubject,
          provider: "resend",
          error: data?.message || smtpErrorResult?.error || "فشل إرسال البريد الإلكتروني عبر Resend API.",
        };
      }

      console.log(`[Email Resend Sent Successfully] ID: ${data.id} | To: ${to}`);
      return {
        success: true,
        simulated: false,
        to,
        sender: fromAddress,
        subject: safeSubject,
        messageId: data.id,
        provider: "resend",
      };
    } catch {
      console.info("[Email Resend Notice] Request failed during email dispatch.");
      return {
        success: false,
        simulated: false,
        to,
        sender: getResendFrom(),
        subject: safeSubject,
        provider: "resend",
        error: smtpErrorResult?.error || "تعذر الاتصال بخدمة البريد لإرسال الرسالة.",
      };
    }
  }

  if (smtpErrorResult) {
    return smtpErrorResult;
  }

  // Not configured in Secrets / Environment Variables
  console.log(`[Gmail SMTP Notice] SMTP_USER and SMTP_PASS are not configured in environment.`);

  return {
    success: false,
    simulated: true,
    to,
    sender: getPlatformSender(),
    subject: options.subject,
    provider: "none",
    error: "إعدادات خدمة إرسال البريد الإلكتروني غير مكتملة في إعدادات الخادم.",
  };
}

/**
 * Sends a professional English email verification message containing a 6-digit security code.
 */
export async function sendVerificationEmail(options: {
  to: string;
  recipientName?: string;
  code: string;
  expiresInMinutes?: number;
}): Promise<SendEmailResult> {
  const { to, recipientName, code, expiresInMinutes = 15 } = options;
  const safeName = recipientName?.trim() ? escapeHtml(recipientName.trim()) : "Valued User";
  const plainName = recipientName?.trim() || "Valued User";

  const subject = "Verify Your Email Address — SauverPharm";

  const text = [
    `Hello ${plainName},`,
    ``,
    `Thank you for registering with SauverPharm. To complete your email verification and secure your account, please enter the verification code below:`,
    ``,
    `Verification Code: ${code}`,
    ``,
    `This code will expire in ${expiresInMinutes} minutes.`,
    ``,
    `If you did not request this verification email, you can safely ignore this message and no changes will be made to your account.`,
    ``,
    `Best regards,`,
    `SauverPharm Security Team`,
  ].join("\n");

  const html = `
    <!DOCTYPE html>
    <html lang="en" dir="ltr">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Verify Your Email Address</title>
      </head>
      <body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06);">
          <tr>
            <td style="background: linear-gradient(135deg, #0d382b 0%, #059669 100%); padding: 28px 32px; text-align: left;">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #a7f3d0; margin-bottom: 6px;">
                SauverPharm Security
              </div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 700; color: #ffffff; line-height: 1.3;">
                Verify Your Email Address
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px;">
              <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: #334155;">
                Hello <strong>${safeName}</strong>,
              </p>
              <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.65; color: #475569;">
                Thank you for using <strong>SauverPharm</strong>. Please use the one-time verification code below to confirm your email address and keep your account protected:
              </p>
              <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 20px; text-align: center; margin: 0 0 24px;">
                <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #047857; margin-bottom: 8px;">
                  Your Verification Code
                </div>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #064e3b;">
                  ${escapeHtml(code)}
                </div>
                <div style="font-size: 12px; color: #065f46; margin-top: 10px;">
                  Expires in <strong>${expiresInMinutes} minutes</strong>
                </div>
              </div>
              <p style="margin: 0 0 12px; font-size: 13px; line-height: 1.6; color: #64748b;">
                For your security, never share this code with anyone. Our team will never ask you for your verification code or password.
              </p>
              <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #64748b;">
                If you did not request this email, you can safely disregard it.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 18px 32px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                &copy; ${new Date().getFullYear()} SauverPharm Platform. Automated Security Notification.
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, text, html });
}

export async function sendOwnerEvaluationEmail(
  evaluation: {
    id: string;
    name: string;
    email?: string;
    role: string;
    score: number;
    comment: string;
    date: string;
    createdAt?: string;
  },
  stats: { count: number; average: string }
): Promise<SendEmailResult> {
  const ownerEmail = getOwnerEmail();
  const roleLabel =
    evaluation.role === "pharmacist"
      ? "صيدلاني ممارس"
      : evaluation.role === "admin"
      ? "مفتش / إدارة صحية"
      : "مواطن / مريض";

  const starsText = "★".repeat(Math.max(1, Math.min(5, evaluation.score))) +
    "☆".repeat(Math.max(0, 5 - Math.min(5, evaluation.score)));

  const createdTime = evaluation.createdAt ? new Date(evaluation.createdAt) : null;
  const displayDate = createdTime && !isNaN(createdTime.getTime())
    ? `${evaluation.date} (${createdTime.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })})`
    : evaluation.date;

  const userEmailDisplay = evaluation.email?.trim() || "غير مرفق";
  const subject = `تقييم جديد لمنصة SauverPharm (${evaluation.score}/5) - من ${evaluation.name}`;
  const text = [
    `تم استلام وحفظ تقييم جديد على منصة SauverPharm:`,
    ``,
    `• اسم صاحب التقييم: ${evaluation.name}`,
    `• البريد الإلكتروني للمقيّم: ${userEmailDisplay}`,
    `• الصفة: ${roleLabel}`,
    `• عدد النجوم: ${starsText} (${evaluation.score} من 5)`,
    `• تاريخ التقييم: ${displayDate}`,
    `• التعليق:`,
    `${evaluation.comment}`,
    ``,
    `معرّف التقييم: ${evaluation.id}`,
    `إحصائيات المنصة الحالية: المعدل العام ${stats.average}/5 بناءً على ${stats.count} تقييم.`,
  ].join("\n");

  const html = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #d1fae5; border-radius: 16px; overflow: hidden;">
      <div style="height: 6px; background: linear-gradient(90deg, #006633 45%, #ffffff 45%, #ffffff 55%, #d21034 55%);"></div>
      <div style="background: #064e3b; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">تقييم جديد لمنصة SauverPharm</h2>
        <p style="margin: 6px 0 0; font-size: 12px; color: #a7f3d0;">إشعار إداري تلقائي بعد حفظ التقييم في قاعدة البيانات</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.7;">
        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 14px 16px; text-align: center; margin-bottom: 18px;">
          <div style="font-size: 24px; color: #f59e0b; letter-spacing: 4px;">${starsText}</div>
          <div style="font-weight: bold; color: #92400e; margin-top: 4px;">التقييم: ${evaluation.score} / 5</div>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <tr>
            <td style="padding: 8px 0; color: #64748b; width: 150px;"><strong>صاحب التقييم:</strong></td>
            <td style="padding: 8px 0; font-weight: bold;">${escapeHtml(evaluation.name)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>البريد الإلكتروني:</strong></td>
            <td style="padding: 8px 0; font-family: monospace;">${escapeHtml(userEmailDisplay)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>الصفة:</strong></td>
            <td style="padding: 8px 0;">${escapeHtml(roleLabel)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>تاريخ التقييم:</strong></td>
            <td style="padding: 8px 0;">${escapeHtml(displayDate)}</td>
          </tr>
        </table>
        <div style="background: #f8fafc; border-right: 4px solid #10b981; padding: 14px 16px; border-radius: 8px;">
          <strong style="display: block; margin-bottom: 6px; color: #065f46;">التعليق:</strong>
          <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(evaluation.comment)}</p>
        </div>
        <p style="margin-top: 20px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
          معرّف التقييم: ${escapeHtml(evaluation.id)} • المعدل العام الحالي: <strong>${escapeHtml(stats.average)} / 5</strong> (${stats.count} تقييمات).
        </p>
      </div>
    </div>
  `;

  return sendEmail({
    to: ownerEmail,
    subject,
    text,
    html,
    replyTo: isValidEmailAddress(evaluation.email) ? evaluation.email!.trim() : undefined,
  });
}

const CONTACT_SUBJECT_LABELS: Record<string, string> = {
  feedback: "اقتراحات وتطوير المنصة",
  pharmacy_invite: "تسجيل حساب صيدلية مهنية جديدة",
  med_report: "بلاغ عن انقطاع أو ندرة دواء",
  tech_issue: "مشكلة تقنية أو برمجية",
  crisis_alert: "اتصال طارئ - خلية الأزمات",
};

export async function sendOwnerContactEmail(submission: {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
}): Promise<SendEmailResult> {
  const ownerEmail = getOwnerEmail();
  const subjectLabel = CONTACT_SUBJECT_LABELS[submission.subject] || submission.subject || "رسالة تواصل جديدة";
  const userEmailDisplay = submission.email?.trim() || "غير مرفق";
  const userPhoneDisplay = submission.phone?.trim() || "غير مرفق";
  const createdDateObj = new Date(submission.createdAt);
  const displayDate = !isNaN(createdDateObj.getTime())
    ? createdDateObj.toLocaleString("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : submission.createdAt;

  const mailSubject = `رسالة تواصل جديدة (${subjectLabel}) - من ${submission.name}`;
  const text = [
    `تم استلام رسالة جديدة عبر نموذج "تواصل معنا" في منصة SauverPharm:`,
    ``,
    `• اسم المستخدم: ${submission.name}`,
    `• البريد الإلكتروني: ${userEmailDisplay}`,
    `• رقم الهاتف: ${userPhoneDisplay}`,
    `• موضوع الرسالة: ${subjectLabel}`,
    `• تاريخ الإرسال: ${displayDate}`,
    `• محتوى الرسالة:`,
    `${submission.message}`,
    ``,
    `معرّف الرسالة: ${submission.id}`,
  ].join("\n");

  const html = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #d1fae5; border-radius: 16px; overflow: hidden;">
      <div style="height: 6px; background: linear-gradient(90deg, #006633 45%, #ffffff 45%, #ffffff 55%, #d21034 55%);"></div>
      <div style="background: #0d382b; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">رسالة تواصل جديدة — SauverPharm</h2>
        <p style="margin: 6px 0 0; font-size: 12px; color: #a7f3d0;">إشعار فوري من نموذج تواصل معنا والدعم الفني</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.7;">
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 10px 14px; margin-bottom: 16px; font-weight: bold; color: #065f46;">
          الموضوع: ${escapeHtml(subjectLabel)}
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
          <tr>
            <td style="padding: 8px 0; color: #64748b; width: 150px;"><strong>اسم المستخدم:</strong></td>
            <td style="padding: 8px 0; font-weight: bold;">${escapeHtml(submission.name)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>البريد الإلكتروني:</strong></td>
            <td style="padding: 8px 0; font-family: monospace;">${escapeHtml(userEmailDisplay)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>رقم الهاتف:</strong></td>
            <td style="padding: 8px 0; font-family: monospace;">${escapeHtml(userPhoneDisplay)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b;"><strong>تاريخ الإرسال:</strong></td>
            <td style="padding: 8px 0;">${escapeHtml(displayDate)}</td>
          </tr>
        </table>
        <div style="background: #f8fafc; border-right: 4px solid #059669; padding: 14px 16px; border-radius: 8px;">
          <strong style="display: block; margin-bottom: 6px; color: #065f46;">محتوى الرسالة:</strong>
          <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(submission.message)}</p>
        </div>
        <p style="margin-top: 20px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
          معرّف الرسالة: ${escapeHtml(submission.id)}
        </p>
      </div>
    </div>
  `;

  return sendEmail({
    to: ownerEmail,
    subject: mailSubject,
    text,
    html,
    replyTo: isValidEmailAddress(submission.email) ? submission.email!.trim() : undefined,
  });
}

export async function sendOwnerReservationEmail(reservation: {
  id: string;
  consumerName: string;
  consumerPhone: string;
  consumerEmail?: string;
  medicineName: string;
  quantity: number;
  code: string;
  pickupTime: string;
  pharmacyName: string;
  reservationDate: string;
}): Promise<SendEmailResult> {
  const ownerEmail = getOwnerEmail();
  const subject = `حجز دواء جديد (${reservation.code}) - ${reservation.medicineName}`;
  const text = [
    `تم تسجيل حجز دواء جديد عبر منصة SauverPharm:`,
    ``,
    `• المريض: ${reservation.consumerName}`,
    `• الهاتف: ${reservation.consumerPhone}`,
    `• البريد الإلكتروني: ${reservation.consumerEmail?.trim() || "غير مرفق"}`,
    `• الدواء: ${reservation.medicineName}`,
    `• الكمية: ${reservation.quantity} علبة`,
    `• كود الحجز: ${reservation.code}`,
    `• الصيدلية: ${reservation.pharmacyName}`,
    `• وقت الاستلام المفضل: ${reservation.pickupTime}`,
    `• تاريخ التسجيل: ${reservation.reservationDate}`,
  ].join("\n");

  const html = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #d1fae5; border-radius: 16px; overflow: hidden;">
      <div style="background: #064e3b; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">إشعار حجز دواء جديد — SauverPharm</h2>
        <p style="margin: 6px 0 0; font-size: 12px; color: #a7f3d0;">كود الحجز: ${escapeHtml(reservation.code)}</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.7;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 6px 0; color: #64748b; width: 150px;"><strong>المريض:</strong></td><td>${escapeHtml(reservation.consumerName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>الهاتف:</strong></td><td style="font-family: monospace;">${escapeHtml(reservation.consumerPhone)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>البريد الإلكتروني:</strong></td><td style="font-family: monospace;">${escapeHtml(reservation.consumerEmail?.trim() || "غير مرفق")}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>الدواء والكمية:</strong></td><td>${escapeHtml(reservation.medicineName)} (${reservation.quantity})</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>الصيدلية:</strong></td><td>${escapeHtml(reservation.pharmacyName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>وقت الاستلام:</strong></td><td>${escapeHtml(reservation.pickupTime)}</td></tr>
        </table>
      </div>
    </div>
  `;

  return sendEmail({
    to: ownerEmail,
    subject,
    text,
    html,
    replyTo: isValidEmailAddress(reservation.consumerEmail) ? reservation.consumerEmail!.trim() : undefined,
  });
}

export async function sendBookingConfirmationEmail(
  toEmail: string,
  reservation: {
    consumerName: string;
    medicineName: string;
    quantity: number;
    code: string;
    pickupTime: string;
    pharmacyName: string;
    status?: string;
  },
  eventType: "created" | "ready" | "cancelled" = "created"
): Promise<SendEmailResult> {
  const statusLabel =
    eventType === "ready"
      ? "جاهز للاستلام الآن"
      : eventType === "cancelled"
      ? "تم إلغاء الحجز"
      : "تم تأكيد الحجز وقيد التحضير";

  const subject =
    eventType === "ready"
      ? `دواؤك جاهز للاستلام: ${reservation.medicineName} (كود: ${reservation.code})`
      : eventType === "cancelled"
      ? `إلغاء حجز دواء ${reservation.medicineName} (كود: ${reservation.code})`
      : `تأكيد حجز دواء: ${reservation.medicineName} - كود: ${reservation.code}`;

  const text = [
    `مرحباً ${reservation.consumerName}،`,
    ``,
    `حالة الطلب: ${statusLabel}`,
    `• الدواء: ${reservation.medicineName}`,
    `• الكمية: ${reservation.quantity} علبة`,
    `• كود الاستلام: ${reservation.code}`,
    `• وقت الاستلام المفضل: ${reservation.pickupTime}`,
    `• الصيدلية: ${reservation.pharmacyName}`,
    ``,
    `منصة SauverPharm - ولاية الطارف`,
  ].join("\n");

  const html = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #d1fae5; border-radius: 16px; overflow: hidden;">
      <div style="background: #059669; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">منصة SauverPharm - إشعار حجز دواء</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #d1fae5;">${escapeHtml(statusLabel)}</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.7;">
        <p style="margin-top: 0;">مرحباً <strong>${escapeHtml(reservation.consumerName)}</strong>،</p>
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 14px; text-align: center; margin: 16px 0;">
          <div style="font-size: 12px; color: #047857;">كود الاستلام الرسمي</div>
          <div style="font-size: 26px; font-weight: bold; font-family: monospace; color: #064e3b; letter-spacing: 3px;">${escapeHtml(reservation.code)}</div>
        </div>
        <ul style="list-style: none; padding: 0; margin: 0; background: #f8fafc; border-radius: 12px; padding: 14px 18px;">
          <li style="margin-bottom: 6px;"><strong>الدواء:</strong> ${escapeHtml(reservation.medicineName)}</li>
          <li style="margin-bottom: 6px;"><strong>الكمية:</strong> ${reservation.quantity} علبة</li>
          <li style="margin-bottom: 6px;"><strong>الوقت المفضل:</strong> ${escapeHtml(reservation.pickupTime)}</li>
          <li><strong>الصيدلية:</strong> ${escapeHtml(reservation.pharmacyName)}</li>
        </ul>
      </div>
    </div>
  `;

  return sendEmail({ to: toEmail, subject, text, html });
}
