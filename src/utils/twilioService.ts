import twilio from "twilio";

export interface SendMessageResult {
  success: boolean;
  sid?: string;
  simulated: boolean;
  channel: "sms" | "whatsapp";
  to: string;
  body: string;
  provider?: "twilio" | "meta-whatsapp" | "none";
  error?: string;
}

export type SendSmsResult = SendMessageResult;

function cleanEnvValue(value?: string): string {
  if (!value) return "";
  return value.trim().replace(/^["'](.*)["']$/, "$1").trim();
}

/**
 * Standardize phone numbers to international E.164 format.
 * Defaults Algerian local formats like 05/06/07 to +213.
 */
export function formatPhoneNumber(phone: string): string {
  const clean = (phone || "").replace(/[\s\-\(\)]/g, "").replace(/^whatsapp:/i, "");
  if (!clean) return "";
  if (clean.startsWith("+")) {
    return clean;
  }
  if (clean.startsWith("00")) {
    return `+${clean.substring(2)}`;
  }
  // Algerian mobile prefixes (05, 06, 07) or fixed (038, etc.)
  if (clean.startsWith("0")) {
    return `+213${clean.substring(1)}`;
  }
  if (clean.startsWith("213")) {
    return `+${clean}`;
  }
  return clean.length >= 9 ? `+213${clean}` : `+${clean}`;
}

function formatWhatsAppAddress(phone: string): string {
  const trimmed = (phone || "").trim();
  if (!trimmed) return "";
  const e164 = formatPhoneNumber(trimmed);
  return e164 ? `whatsapp:${e164}` : "";
}

/**
 * Sends a real SMS via Twilio API when credentials are provided.
 * Reports simulated: true and success: false if Twilio SMS credentials are not configured.
 */
export async function sendTwilioSms(to: string, message: string): Promise<SendMessageResult> {
  const accountSid = cleanEnvValue(process.env.TWILIO_ACCOUNT_SID);
  const authToken = cleanEnvValue(process.env.TWILIO_AUTH_TOKEN);
  const twilioPhoneNumber = cleanEnvValue(process.env.TWILIO_PHONE_NUMBER);
  const formattedTo = formatPhoneNumber(to);

  if (!formattedTo) {
    return {
      success: false,
      simulated: false,
      channel: "sms",
      to: "",
      body: message,
      provider: "none",
      error: "رقم الهاتف غير صالح.",
    };
  }

  if (accountSid && authToken && twilioPhoneNumber) {
    try {
      const client = twilio(accountSid, authToken);
      const res = await client.messages.create({
        body: message,
        from: twilioPhoneNumber,
        to: formattedTo,
      });

      console.log(`[Twilio SMS Sent Successfully] SID: ${res.sid} | To: ${formattedTo}`);
      return {
        success: true,
        sid: res.sid,
        simulated: false,
        channel: "sms",
        to: formattedTo,
        body: message,
        provider: "twilio",
      };
    } catch (error: any) {
      console.info("[Twilio SMS API Notice]", error?.message || error);
      return {
        success: false,
        simulated: false,
        channel: "sms",
        to: formattedTo,
        body: message,
        provider: "twilio",
        error: error?.message || "فشل إرسال الرسالة النصية عبر Twilio API.",
      };
    }
  }

  console.log(`[Twilio SMS Service Notice] TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN or TWILIO_PHONE_NUMBER not set.`);
  console.log(`[Twilio SMS Queued Payload] To: ${formattedTo} | Content: "${message}"`);

  return {
    success: false,
    simulated: true,
    channel: "sms",
    to: formattedTo,
    body: message,
    provider: "none",
    error: "لم يتم ضبط بيانات Twilio SMS (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER) في Secrets.",
  };
}

/**
 * Sends a real WhatsApp message via Twilio WhatsApp API or Meta WhatsApp Cloud API.
 * Reports simulated: true and success: false if WhatsApp credentials are not configured.
 */
export async function sendTwilioWhatsApp(to: string, message: string): Promise<SendMessageResult> {
  const accountSid = cleanEnvValue(process.env.TWILIO_ACCOUNT_SID);
  const authToken = cleanEnvValue(process.env.TWILIO_AUTH_TOKEN);
  const rawTwilioWaFrom = cleanEnvValue(process.env.TWILIO_WHATSAPP_NUMBER);
  const metaToken = cleanEnvValue(process.env.WHATSAPP_ACCESS_TOKEN);
  const metaPhoneId = cleanEnvValue(process.env.WHATSAPP_PHONE_NUMBER_ID);

  const formattedTo = formatPhoneNumber(to);
  if (!formattedTo) {
    return {
      success: false,
      simulated: false,
      channel: "whatsapp",
      to: "",
      body: message,
      provider: "none",
      error: "رقم الهاتف للواتساب غير صالح.",
    };
  }

  // Option 1: Twilio WhatsApp API (e.g. TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886 or +14155238886)
  if (accountSid && authToken && rawTwilioWaFrom) {
    try {
      const fromWa = rawTwilioWaFrom.startsWith("whatsapp:")
        ? rawTwilioWaFrom
        : formatWhatsAppAddress(rawTwilioWaFrom);
      const toWa = formatWhatsAppAddress(formattedTo);

      const client = twilio(accountSid, authToken);
      const res = await client.messages.create({
        body: message,
        from: fromWa,
        to: toWa,
      });

      console.log(`[Twilio WhatsApp Sent Successfully] SID: ${res.sid} | To: ${toWa}`);
      return {
        success: true,
        sid: res.sid,
        simulated: false,
        channel: "whatsapp",
        to: formattedTo,
        body: message,
        provider: "twilio",
      };
    } catch (error: any) {
      console.info("[Twilio WhatsApp API Notice]", error?.message || error);
      return {
        success: false,
        simulated: false,
        channel: "whatsapp",
        to: formattedTo,
        body: message,
        provider: "twilio",
        error: error?.message || "فشل إرسال رسالة واتساب عبر Twilio WhatsApp API.",
      };
    }
  }

  // Option 2: Meta WhatsApp Cloud API
  if (metaToken && metaPhoneId) {
    try {
      const waDigits = formattedTo.replace(/[^0-9]/g, "");
      const res = await fetch(`https://graph.facebook.com/v20.0/${metaPhoneId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${metaToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: waDigits,
          type: "text",
          text: {
            preview_url: false,
            body: message,
          },
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          success: false,
          simulated: false,
          channel: "whatsapp",
          to: formattedTo,
          body: message,
          provider: "meta-whatsapp",
          error: data?.error?.message || "فشل إرسال رسالة واتساب عبر Meta Cloud API.",
        };
      }

      const msgId = data?.messages?.[0]?.id;
      console.log(`[Meta WhatsApp Sent Successfully] ID: ${msgId} | To: ${formattedTo}`);
      return {
        success: true,
        sid: msgId,
        simulated: false,
        channel: "whatsapp",
        to: formattedTo,
        body: message,
        provider: "meta-whatsapp",
      };
    } catch (error: any) {
      console.info("[Meta WhatsApp API Notice]", error?.message || error);
      return {
        success: false,
        simulated: false,
        channel: "whatsapp",
        to: formattedTo,
        body: message,
        provider: "meta-whatsapp",
        error: error?.message || "تعذر الاتصال بخدمة Meta WhatsApp Cloud API.",
      };
    }
  }

  console.log(`[WhatsApp Service Notice] TWILIO_WHATSAPP_NUMBER / WHATSAPP_ACCESS_TOKEN not configured.`);
  console.log(`[WhatsApp Queued Payload] To: ${formattedTo} | Content: "${message}"`);

  return {
    success: false,
    simulated: true,
    channel: "whatsapp",
    to: formattedTo,
    body: message,
    provider: "none",
    error: "لم يتم ضبط بيانات WhatsApp API (TWILIO_WHATSAPP_NUMBER أو WHATSAPP_ACCESS_TOKEN) في Secrets.",
  };
}
