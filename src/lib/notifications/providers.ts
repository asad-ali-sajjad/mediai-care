export type DeliveryResult = {
  ok: boolean;
  providerId?: string;
  error?: string;
  sandbox?: boolean;
};

/**
 * Sends a transactional email via Resend REST API,
 * or logs safely in sandbox mode if RESEND_API_KEY is unset.
 */
export async function sendEmailMessage(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "MediAI Care <onboarding@resend.dev>";

  if (!apiKey) {
    console.info("[SANDBOX EMAIL]", {
      to: params.to,
      subject: params.subject,
      body: params.body,
    });
    return {
      ok: true,
      sandbox: true,
      providerId: `sandbox_email_${Date.now()}`,
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: params.body,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return { ok: false, error: `RESEND_${response.status}: ${errText}` };
    }

    const data = (await response.json()) as { id?: string };
    return { ok: true, providerId: data.id };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "EMAIL_NETWORK_ERROR",
    };
  }
}

/**
 * Sends a WhatsApp text message via Meta WhatsApp Cloud API,
 * or logs safely in sandbox mode if credentials are unset.
 */
export async function sendWhatsAppMessage(params: {
  toE164: string;
  body: string;
}): Promise<DeliveryResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_ID;

  if (!token || !phoneNumberId) {
    console.info("[SANDBOX WHATSAPP]", {
      to: params.toE164,
      body: params.body,
    });
    return {
      ok: true,
      sandbox: true,
      providerId: `sandbox_wa_${Date.now()}`,
    };
  }

  // Meta Cloud API expects digits without the leading '+'
  const recipientDigits = params.toE164.replace(/^\+/, "");

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipientDigits,
          type: "text",
          text: { body: params.body },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return { ok: false, error: `WHATSAPP_${response.status}: ${errText}` };
    }

    const data = (await response.json()) as {
      messages?: Array<{ id: string }>;
    };
    return { ok: true, providerId: data.messages?.[0]?.id };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "WHATSAPP_NETWORK_ERROR",
    };
  }
}