import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { onboardClinicSchema } from "@/lib/validators/super";
import { Role } from "@prisma/client";

/**
 * Atomically provisions a new partner Clinic and its initial CLINIC_ADMIN account.
 */
export async function onboardNewClinic(rawInput: unknown) {
  const actor = await requireActor([Role.SUPER_ADMIN]);
  const input = onboardClinicSchema.parse(rawInput);

  const [existingSlug, existingEmail, existingPhone] = await Promise.all([
    db.clinic.findUnique({ where: { slug: input.slug }, select: { id: true } }),
    db.user.findUnique({
      where: { email: input.adminEmail },
      select: { id: true },
    }),
    db.user.findUnique({
      where: { phone: input.adminPhone },
      select: { id: true },
    }),
  ]);

  if (existingSlug) {
    throw new Error("CLINIC_SLUG_TAKEN");
  }
  if (existingEmail) {
    throw new Error("ADMIN_EMAIL_ALREADY_REGISTERED");
  }
  if (existingPhone) {
    throw new Error("ADMIN_PHONE_ALREADY_REGISTERED");
  }

  const passwordHash = await bcrypt.hash(input.adminPassword, 10);

  const created = await db.$transaction(async (tx) => {
    const clinic = await tx.clinic.create({
      data: {
        name: input.name,
        slug: input.slug,
        city: input.city,
        address: input.address,
        phone: input.clinicPhone,
        email: input.clinicEmail,
        timezone: input.timezone,
        isActive: true,
        publicBookingEnabled: true,
      },
    });

    const adminUser = await tx.user.create({
      data: {
        clinicId: clinic.id,
        role: Role.CLINIC_ADMIN,
        name: input.adminName,
        email: input.adminEmail,
        phone: input.adminPhone,
        passwordHash,
        isActive: true,
      },
    });

    await tx.auditLog.create({
      data: {
        clinicId: clinic.id,
        actorId: actor.id,
        action: "platform.clinic_onboard",
        targetType: "Clinic",
        targetId: clinic.id,
        meta: {
          slug: clinic.slug,
          adminUserId: adminUser.id,
          adminEmail: adminUser.email,
        },
      },
    });

    return { clinic, adminUser };
  });

  return {
    success: true,
    clinicId: created.clinic.id,
    adminUserId: created.adminUser.id,
  };
}

/**
 * Activates or suspends a partner clinic on the platform.
 */
export async function toggleClinicActiveStatus(params: {
  clinicId: string;
  isActive: boolean;
}) {
  const actor = await requireActor([Role.SUPER_ADMIN]);

  const clinic = await db.clinic.findUnique({
    where: { id: params.clinicId },
    select: { id: true, name: true },
  });

  if (!clinic) {
    throw new Error("CLINIC_NOT_FOUND");
  }

  await db.$transaction(async (tx) => {
    await tx.clinic.update({
      where: { id: clinic.id },
      data: { isActive: params.isActive },
    });

    await tx.auditLog.create({
      data: {
        clinicId: clinic.id,
        actorId: actor.id,
        action: params.isActive
          ? "platform.clinic_activate"
          : "platform.clinic_suspend",
        targetType: "Clinic",
        targetId: clinic.id,
        meta: { name: clinic.name },
      },
    });
  });

  return { success: true };
}