import { db } from "@/lib/db";
import { Channel, NotifStatus, Prisma } from "@prisma/client";
import {
  sendEmailMessage,
  sendWhatsAppMessage,
} from "@/lib/notifications/providers";
import { formatInTimeZone } from "date-fns-tz";
import { addMinutes } from "date-fns";

const MAX_ATTEMPTS = 3;

export type EnqueueNotificationInput = {
  clinicId: string;
  userId?: string | null;
  appointmentId?: string | null;
  channel: Channel;
  template: string;
  locale?: string;
  toAddress: string;
  subject?: string;
  body: string;
  dedupeKey: string;
  scheduledFor?: Date;
};

/**
 * Safely queues a notification in PostgreSQL.
 * Silently ignores duplicate dedupeKeys (Prisma P2002).
 */
export async function enqueueNotification(input: EnqueueNotificationInput) {
  const payload: Prisma.InputJsonObject = {
    body: input.body,
    ...(input.subject ? { subject: input.subject } : {}),
  };

  try {
    await db.notification.create({
      data: {
        clinicId: input.clinicId,
        userId: input.userId ?? null,
        appointmentId: input.appointmentId ?? null,
        channel: input.channel,
        template: input.template,
        locale: input.locale ?? "en",
        toAddress: input.toAddress,
        payload,
        dedupeKey: input.dedupeKey,
        status: NotifStatus.QUEUED,
        scheduledFor: input.scheduledFor ?? new Date(),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("P2002") || msg.includes("Unique constraint")) {
      return; // Already queued — idempotent no-op
    }
    console.error("[OUTBOX_ENQUEUE_ERROR]", err);
  }
}

/**
 * Safely extracts subject and body text from the Prisma JSON payload.
 */
function extractMessageContent(payload: Prisma.JsonValue | null): {
  subject: string;
  body: string;
} {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    const subject =
      typeof record.subject === "string" && record.subject.trim().length > 0
        ? record.subject
        : "MediAI Care Notification";
    const body =
      typeof record.body === "string" ? record.body : JSON.stringify(record);
    return { subject, body };
  }

  return {
    subject: "MediAI Care Notification",
    body: typeof payload === "string" ? payload : "",
  };
}

/**
 * Processes due QUEUED notifications with exponential backoff retries.
 */
export async function processNotificationOutbox(batchSize = 25) {
  const now = new Date();

  const dueItems = await db.notification.findMany({
    where: {
      status: NotifStatus.QUEUED,
      scheduledFor: { lte: now },
    },
    orderBy: { scheduledFor: "asc" },
    take: batchSize,
  });

  let sent = 0;
  let failed = 0;
  let retried = 0;

  for (const item of dueItems) {
    if (item.attempts >= MAX_ATTEMPTS) {
      await db.notification.update({
        where: { id: item.id },
        data: {
          status: NotifStatus.FAILED,
          error: "MAX_ATTEMPTS_EXCEEDED",
        },
      });
      failed++;
      continue;
    }

    const { subject, body } = extractMessageContent(item.payload);

    const result =
      item.channel === Channel.EMAIL
        ? await sendEmailMessage({
            to: item.toAddress,
            subject,
            body,
          })
        : await sendWhatsAppMessage({
            toE164: item.toAddress,
            body,
          });

    if (result.ok) {
      await db.notification.update({
        where: { id: item.id },
        data: {
          status: NotifStatus.SENT,
          sentAt: new Date(),
          providerId: result.providerId ?? null,
          error: null,
        },
      });
      sent++;
    } else {
      const nextAttempts = item.attempts + 1;
      const exhausted = nextAttempts >= MAX_ATTEMPTS;
      const backoffMinutes = Math.pow(2, nextAttempts); // 2m, 4m, 8m

      await db.notification.update({
        where: { id: item.id },
        data: {
          attempts: nextAttempts,
          status: exhausted ? NotifStatus.FAILED : NotifStatus.QUEUED,
          scheduledFor: exhausted
            ? item.scheduledFor
            : addMinutes(new Date(), backoffMinutes),
          error: result.error ?? "DELIVERY_FAILED",
        },
      });

      if (exhausted) failed++;
      else retried++;
    }
  }

  return {
    scanned: dueItems.length,
    sent,
    retried,
    failed,
  };
}

/**
 * Queues booking confirmation via WhatsApp and Email.
 */
export async function queueBookingConfirmation(params: {
  appointmentId: string;
  clinicId: string;
  clinicName: string;
  timezone: string;
  doctorName: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string | null;
  startsAt: Date;
  fee: number;
}) {
  const localTime = formatInTimeZone(
    params.startsAt,
    params.timezone,
    "EEE, MMM d, yyyy 'at' hh:mm a"
  );

  const text = `✅ MediAI Care: Hi ${params.patientName}, your appointment with ${params.doctorName} at ${params.clinicName} is confirmed for ${localTime}. Fee: PKR ${params.fee}.`;

  await enqueueNotification({
    clinicId: params.clinicId,
    appointmentId: params.appointmentId,
    channel: Channel.WHATSAPP,
    template: "appt_confirmation",
    toAddress: params.patientPhone,
    body: text,
    dedupeKey: `appt_booked_wa_${params.appointmentId}`,
  });

  if (params.patientEmail) {
    await enqueueNotification({
      clinicId: params.clinicId,
      appointmentId: params.appointmentId,
      channel: Channel.EMAIL,
      template: "appt_confirmation",
      toAddress: params.patientEmail,
      subject: `Appointment Confirmed — ${params.clinicName}`,
      body: text,
      dedupeKey: `appt_booked_email_${params.appointmentId}`,
    });
  }
}

/**
 * Queues appointment cancellation alert.
 */
export async function queueCancellationNotice(params: {
  appointmentId: string;
  clinicId: string;
  clinicName: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string | null;
}) {
  const text = `❌ MediAI Care: Hi ${params.patientName}, your appointment at ${params.clinicName} has been cancelled. Visit our portal anytime to reschedule.`;

  await enqueueNotification({
    clinicId: params.clinicId,
    appointmentId: params.appointmentId,
    channel: Channel.WHATSAPP,
    template: "appt_cancelled",
    toAddress: params.patientPhone,
    body: text,
    dedupeKey: `appt_cancelled_wa_${params.appointmentId}`,
  });

  if (params.patientEmail) {
    await enqueueNotification({
      clinicId: params.clinicId,
      appointmentId: params.appointmentId,
      channel: Channel.EMAIL,
      template: "appt_cancelled",
      toAddress: params.patientEmail,
      subject: `Appointment Cancelled — ${params.clinicName}`,
      body: text,
      dedupeKey: `appt_cancelled_email_${params.appointmentId}`,
    });
  }
}

/**
 * Queues walk-in token receipt via WhatsApp.
 */
export async function queueWalkInTokenNotice(params: {
  appointmentId: string;
  clinicId: string;
  clinicName: string;
  doctorName: string;
  patientName: string;
  patientPhone: string;
  tokenNo: number;
}) {
  const text = `🎫 ${params.clinicName}: Welcome ${params.patientName}! Your queue token for ${params.doctorName} is #${params.tokenNo}. Please watch the waiting room screen for your turn.`;

  await enqueueNotification({
    clinicId: params.clinicId,
    appointmentId: params.appointmentId,
    channel: Channel.WHATSAPP,
    template: "walkin_token",
    toAddress: params.patientPhone,
    body: text,
    dedupeKey: `walkin_token_wa_${params.appointmentId}`,
  });
}

/**
 * Queues live room-call alert when receptionist moves patient to IN_PROGRESS.
 */
export async function queueTurnCalledNotice(params: {
  appointmentId: string;
  clinicId: string;
  clinicName: string;
  doctorName: string;
  patientName: string;
  patientPhone: string;
  tokenNo: number | null;
}) {
  const tokenLabel =
    params.tokenNo !== null ? `Token #${params.tokenNo}` : "Your appointment";
  const text = `🔔 ${params.clinicName}: ${tokenLabel} (${params.patientName}) is now being called! Please proceed to ${params.doctorName}'s consultation room.`;

  await enqueueNotification({
    clinicId: params.clinicId,
    appointmentId: params.appointmentId,
    channel: Channel.WHATSAPP,
    template: "turn_called",
    toAddress: params.patientPhone,
    body: text,
    dedupeKey: `turn_called_wa_${params.appointmentId}`,
  });
}