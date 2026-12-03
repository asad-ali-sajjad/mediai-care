/* DEV ONLY: wipes every table and loads a clean, realistic, role-obvious test dataset. */
import {
  PrismaClient,
  Role,
  ApptStatus,
  ApptSource,
  ApptMode,
  Gender,
  PaymentMethod,
  PaymentKind,
  Channel,
  NotifStatus,
  DocType,
  FollowUpStatus,
  RiskBand,
  AssessStatus,
  ReviewDecision,
  WaitlistStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";

const db = new PrismaClient();
const TZ = "Asia/Karachi";
const PASSWORD = "Password123!";

// ── Deterministic helper ──
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(2026);
const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];

// ── Clinic-local date helpers ──
const todayStr = formatInTimeZone(new Date(), TZ, "yyyy-MM-dd");
const dayStr = (offsetDays: number) => {
  const d = new Date(`${todayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};
const dateOnly = (s: string) => new Date(`${s}T00:00:00Z`);
const weekdayOf = (s: string) => dateOnly(s).getUTCDay();
const at = (s: string, hhmm: string) => fromZonedTime(`${s}T${hhmm}:00`, TZ);
const hhmm = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

let phoneSeq = 1000001;
const nextPhone = () => `+92300${String(phoneSeq++).padStart(7, "0")}`;

async function main() {
  if (
    /supabase\.(co|com)/.test(process.env.DATABASE_URL ?? "") &&
    process.env.ALLOW_SEED !== "yes"
  ) {
    throw new Error(
      "Refusing to seed a Supabase database. Set ALLOW_SEED=yes only for a dev/staging project."
    );
  }

  // Safely truncate all tables except migrations
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length > 0) {
    await db.$executeRawUnsafe(
      `TRUNCATE TABLE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`
    );
  }

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const now = new Date();

  // ── 1. Specializations ──
  const specNames = [
    "Dermatology",
    "General Physician",
    "Cardiology",
    "Pediatrics",
    "Gynecology",
    "ENT",
    "Orthopedics",
  ];
  await db.specialization.createMany({
    data: specNames.map((name) => ({ name })),
  });
  const spec = Object.fromEntries(
    (await db.specialization.findMany()).map((s) => [s.name, s.id])
  );

  // ── 2. Platform Super Admin (Global: clinicId = null) ──
  const superAdmin = await db.user.create({
    data: {
      role: Role.SUPER_ADMIN,
      name: "Asad Ali (Super Admin)",
      email: "super@mediai.pk",
      phone: "+923001000000",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  // ── 3. Partner Clinics ──
  const shifa = await db.clinic.create({
    data: {
      name: "Shifa Medical Center",
      slug: "shifa-lahore",
      city: "Lahore",
      phone: "+924235761200",
      email: "desk@shifa-lahore.pk",
      address: "42-B Main Boulevard, Gulberg III, Lahore",
      brandColor: "#0f766e", // Teal-700
      cancelWindowHrs: 2,
      advanceBookingDays: 30,
      minLeadMinutes: 30,
      noShowGraceMinutes: 15,
    },
  });

  const noor = await db.clinic.create({
    data: {
      name: "Noor Skin & Family Clinic",
      slug: "noor-islamabad",
      city: "Islamabad",
      phone: "+92512650900",
      email: "desk@noor-isb.pk",
      address: "Plot 14, F-7 Markaz, Jinnah Super, Islamabad",
      brandColor: "#115e59", // Teal-800
      cancelWindowHrs: 4,
      advanceBookingDays: 21,
      minLeadMinutes: 30,
      noShowGraceMinutes: 15,
    },
  });

  // ── 4. Clinic Staff (Admins & Receptionists) ──
  const shifaAdmin = await db.user.create({
    data: {
      clinicId: shifa.id,
      role: Role.CLINIC_ADMIN,
      name: "Tariq Mahmood (Shifa Admin)",
      email: "admin.shifa@mediai.pk",
      phone: "+923001000001",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  const shifaReception = await db.user.create({
    data: {
      clinicId: shifa.id,
      role: Role.RECEPTIONIST,
      name: "Hina Altaf (Shifa Reception)",
      email: "reception.shifa@mediai.pk",
      phone: "+923001000002",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  const noorAdmin = await db.user.create({
    data: {
      clinicId: noor.id,
      role: Role.CLINIC_ADMIN,
      name: "Kamran Siddiqui (Noor Admin)",
      email: "admin.noor@mediai.pk",
      phone: "+923001000003",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  const noorReception = await db.user.create({
    data: {
      clinicId: noor.id,
      role: Role.RECEPTIONIST,
      name: "Mahnoor Javed (Noor Reception)",
      email: "reception.noor@mediai.pk",
      phone: "+923001000004",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  // ── 5. Doctors & Weekly Schedules ──
  type DocSeed = {
    clinicId: string;
    name: string;
    email: string;
    phone: string;
    spec: string;
    qual: string;
    license: string;
    years: number;
    fee: number;
    slot: number;
    video: boolean;
    bio: string;
  };

  async function createDoctor(d: DocSeed) {
    const user = await db.user.create({
      data: {
        clinicId: d.clinicId,
        role: Role.DOCTOR,
        name: d.name,
        email: d.email,
        phone: d.phone,
        passwordHash,
        emailVerifiedAt: now,
      },
    });
    const doctor = await db.doctor.create({
      data: {
        clinicId: d.clinicId,
        userId: user.id,
        specializationId: spec[d.spec],
        qualification: d.qual,
        licenseNo: d.license,
        experienceYears: d.years,
        fee: d.fee,
        slotMinutes: d.slot,
        videoEnabled: d.video,
        acceptsOnline: true,
        isActive: true,
        bio: d.bio,
      },
    });

    // Mon–Sat morning (09:00–13:00) & evening (17:00–20:00)
    const shifts = [];
    for (let wd = 1; wd <= 6; wd++) {
      shifts.push({ doctorId: doctor.id, weekday: wd, startTime: "09:00", endTime: "13:00" });
      shifts.push({ doctorId: doctor.id, weekday: wd, startTime: "17:00", endTime: "20:00" });
    }
    await db.doctorSchedule.createMany({ data: shifts });
    return { user, doctor };
  }

  // Shifa Medical Center Doctors
  const drAyesha = await createDoctor({
    clinicId: shifa.id,
    name: "Dr. Ayesha Khan",
    email: "dr.ayesha.shifa@mediai.pk",
    phone: "+923002000001",
    spec: "Dermatology",
    qual: "MBBS, FCPS (Dermatology)",
    license: "PMC-48219-P",
    years: 11,
    fee: 2500,
    slot: 15,
    video: true,
    bio: "Consultant Dermatologist specializing in dermoscopy, pigmented lesions, and acne therapy.",
  });

  const drUsman = await createDoctor({
    clinicId: shifa.id,
    name: "Dr. Usman Raza",
    email: "dr.usman.shifa@mediai.pk",
    phone: "+923002000002",
    spec: "General Physician",
    qual: "MBBS, FCPS (Internal Medicine)",
    license: "PMC-51904-P",
    years: 9,
    fee: 1500,
    slot: 15,
    video: true,
    bio: "Internal Medicine specialist focusing on hypertension, diabetes care, and acute infections.",
  });

  const drImran = await createDoctor({
    clinicId: shifa.id,
    name: "Dr. Imran Sheikh",
    email: "dr.imran.shifa@mediai.pk",
    phone: "+923002000003",
    spec: "Cardiology",
    qual: "MBBS, FCPS (Cardiology)",
    license: "PMC-39102-P",
    years: 15,
    fee: 3500,
    slot: 20,
    video: false,
    bio: "Senior Interventional Cardiologist for preventive heart care and ECG/Echo evaluation.",
  });

  // Noor Skin & Family Clinic Doctors
  const drMehwish = await createDoctor({
    clinicId: noor.id,
    name: "Dr. Mehwish Zafar",
    email: "dr.mehwish.noor@mediai.pk",
    phone: "+923002000004",
    spec: "Dermatology",
    qual: "MBBS, MCPS (Dermatology)",
    license: "PMC-60118-F",
    years: 8,
    fee: 2800,
    slot: 15,
    video: true,
    bio: "Clinical & Aesthetic Dermatologist with focus on skin lesion triage and eczema.",
  });

  const drHassan = await createDoctor({
    clinicId: noor.id,
    name: "Dr. Hassan Ali",
    email: "dr.hassan.noor@mediai.pk",
    phone: "+923002000005",
    spec: "Pediatrics",
    qual: "MBBS, DCH, FCPS (Pediatrics)",
    license: "PMC-55821-F",
    years: 10,
    fee: 2000,
    slot: 15,
    video: false,
    bio: "Pediatrician dedicated to infant nutrition, immunization, and childhood respiratory care.",
  });

  // Leave block for Dr. Usman (days +4 and +5) so booking engine leave-blocking can be tested
  await db.doctorLeave.create({
    data: {
      doctorId: drUsman.doctor.id,
      startDate: dateOnly(dayStr(4)),
      endDate: dateOnly(dayStr(5)),
      reason: "Annual Medical Conference (Lahore)",
    },
  });

  // ── 6. Portal Patients (Global User accounts + Clinic Patient profiles) ──
  const sanaUser = await db.user.create({
    data: {
      role: Role.PATIENT,
      name: "Sana Malik",
      email: "sana.patient@mediai.pk",
      phone: "+923003000001",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  const hamzaUser = await db.user.create({
    data: {
      role: Role.PATIENT,
      name: "Hamza Tariq",
      email: "hamza.patient@mediai.pk",
      phone: "+923003000002",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  const bilalUser = await db.user.create({
    data: {
      role: Role.PATIENT,
      name: "Bilal Ahmed",
      email: "bilal.patient@mediai.pk",
      phone: "+923003000003",
      passwordHash,
      emailVerifiedAt: now,
    },
  });

  // Sana is registered at BOTH Shifa & Noor (great for testing multi-clinic isolation!)
  const sanaShifa = await db.patient.create({
    data: {
      clinicId: shifa.id,
      userId: sanaUser.id,
      name: sanaUser.name,
      phone: sanaUser.phone!,
      email: sanaUser.email,
      gender: Gender.FEMALE,
      dob: new Date("1995-04-18T00:00:00Z"),
      fileNo: "SHF-1001",
      address: "House 18, Block K, Model Town, Lahore",
    },
  });

  const sanaNoor = await db.patient.create({
    data: {
      clinicId: noor.id,
      userId: sanaUser.id,
      name: sanaUser.name,
      phone: sanaUser.phone!,
      email: sanaUser.email,
      gender: Gender.FEMALE,
      dob: new Date("1995-04-18T00:00:00Z"),
      fileNo: "NOOR-2001",
      address: "Sector F-8/3, Islamabad",
    },
  });

  const hamzaShifa = await db.patient.create({
    data: {
      clinicId: shifa.id,
      userId: hamzaUser.id,
      name: hamzaUser.name,
      phone: hamzaUser.phone!,
      email: hamzaUser.email,
      gender: Gender.MALE,
      dob: new Date("1989-11-02T00:00:00Z"),
      fileNo: "SHF-1002",
      address: "Johar Town, Lahore",
    },
  });

  const bilalNoor = await db.patient.create({
    data: {
      clinicId: noor.id,
      userId: bilalUser.id,
      name: bilalUser.name,
      phone: bilalUser.phone!,
      email: bilalUser.email,
      gender: Gender.MALE,
      dob: new Date("1992-07-24T00:00:00Z"),
      fileNo: "NOOR-2002",
      address: "G-11/2, Islamabad",
    },
  });

  // Walk-in / Reception-only patients (no login account)
  const walkInNamesShifa = [
    { name: "Zainab Fatima", gender: Gender.FEMALE, fileNo: "SHF-1003" },
    { name: "Ahmed Raza", gender: Gender.MALE, fileNo: "SHF-1004" },
    { name: "Nadia Hussain", gender: Gender.FEMALE, fileNo: "SHF-1005" },
    { name: "Farhan Saeed", gender: Gender.MALE, fileNo: "SHF-1006" },
    { name: "Rabia Khan", gender: Gender.FEMALE, fileNo: "SHF-1007" },
    { name: "Waqas Ahmad", gender: Gender.MALE, fileNo: "SHF-1008" },
  ];
  const shifaWalkIns = [];
  for (const w of walkInNamesShifa) {
    shifaWalkIns.push(
      await db.patient.create({
        data: {
          clinicId: shifa.id,
          name: w.name,
          phone: nextPhone(),
          gender: w.gender,
          fileNo: w.fileNo,
          dob: new Date("1986-03-12T00:00:00Z"),
        },
      })
    );
  }

  const noorWalkIns = [];
  for (const [idx, name] of ["Noreen Bibi", "Rashid Minhas", "Shaista Gul"].entries()) {
    noorWalkIns.push(
      await db.patient.create({
        data: {
          clinicId: noor.id,
          name,
          phone: nextPhone(),
          gender: idx % 2 === 0 ? Gender.FEMALE : Gender.MALE,
          fileNo: `NOOR-200${idx + 3}`,
          dob: new Date("1990-09-10T00:00:00Z"),
        },
      })
    );
  }

  // ── 7. Rich Past Clinical Visits, Prescriptions, Follow-Ups & Ledger Payments ──
  // Past Visit #1: Sana Malik @ Shifa (Dermatology - Completed with Diagnosis, Rx Doc & Follow-up)
  const pastDay1 = dayStr(-12);
  const pastAppt1Start = at(pastDay1, "10:00");
  const pastAppt1End = at(pastDay1, "10:15");
  const pastAppt1 = await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drAyesha.doctor.id,
      patientId: sanaShifa.id,
      startsAt: pastAppt1Start,
      endsAt: pastAppt1End,
      apptDate: dateOnly(pastDay1),
      status: ApptStatus.COMPLETED,
      source: ApptSource.ONLINE,
      mode: ApptMode.IN_PERSON,
      tokenNo: 1,
      reason: "Pigmented mole check on left forearm & mild eczema",
      fee: drAyesha.doctor.fee,
      checkedInAt: new Date(pastAppt1Start.getTime() - 10 * 60000),
      startedAt: pastAppt1Start,
      completedAt: pastAppt1End,
    },
  });

  const visit1 = await db.visit.create({
    data: {
      clinicId: shifa.id,
      appointmentId: pastAppt1.id,
      patientId: sanaShifa.id,
      doctorId: drAyesha.doctor.id,
      diagnosisText: "Benign compound melanocytic nevus; mild atopic dermatitis",
      notes: "Dermoscopy symmetric pigment network. No atypical vessels. Mild xerosis on flexural forearm.",
      advice: "Apply ceramide moisturizer twice daily, broad-spectrum SPF 50+ sunscreen outdoors, and re-evaluate in 2 weeks.",
      vitals: { bp: "118/76", pulse: 74, tempF: 98.4 },
    },
  });

  await db.payment.create({
    data: {
      clinicId: shifa.id,
      appointmentId: pastAppt1.id,
      amount: drAyesha.doctor.fee,
      kind: PaymentKind.PAYMENT,
      method: PaymentMethod.ONLINE,
      receivedById: shifaReception.id,
      note: "Online consultation fee settled",
    },
  });

  await db.clinicalDocument.create({
    data: {
      clinicId: shifa.id,
      patientId: sanaShifa.id,
      visitId: visit1.id,
      type: DocType.PRESCRIPTION,
      fileName: "Rx_Sana_Malik_Dermatology.pdf",
      mimeType: "application/pdf",
      sizeBytes: 142800,
      storagePath: `clinics/${shifa.id}/patients/${sanaShifa.id}/rx-dermatology.pdf`,
      uploadedById: drAyesha.user.id,
    },
  });

  await db.followUp.create({
    data: {
      clinicId: shifa.id,
      visitId: visit1.id,
      patientId: sanaShifa.id,
      dueDate: dateOnly(dayStr(3)),
      status: FollowUpStatus.OPEN,
      note: "Check response to topical barrier therapy and repeat dermoscopy photo.",
    },
  });

  // Past Visit #2: Sana Malik @ Shifa (Cardiology - Completed with Lab Report)
  const pastDay2 = dayStr(-5);
  const pastAppt2Start = at(pastDay2, "11:20");
  const pastAppt2End = at(pastDay2, "11:40");
  const pastAppt2 = await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drImran.doctor.id,
      patientId: sanaShifa.id,
      startsAt: pastAppt2Start,
      endsAt: pastAppt2End,
      apptDate: dateOnly(pastDay2),
      status: ApptStatus.COMPLETED,
      source: ApptSource.ONLINE,
      mode: ApptMode.IN_PERSON,
      tokenNo: 2,
      reason: "Occasional palpitations & routine ECG check",
      fee: drImran.doctor.fee,
      checkedInAt: new Date(pastAppt2Start.getTime() - 8 * 60000),
      startedAt: pastAppt2Start,
      completedAt: pastAppt2End,
    },
  });

  const visit2 = await db.visit.create({
    data: {
      clinicId: shifa.id,
      appointmentId: pastAppt2.id,
      patientId: sanaShifa.id,
      doctorId: drImran.doctor.id,
      diagnosisText: "Normal sinus rhythm; mild iron-deficiency fatigue suspected",
      notes: "12-lead ECG normal sinus rhythm at 78 bpm. No ST-T changes.",
      advice: "Limit caffeine intake after 4 PM, maintain hydration, and complete CBC + Ferritin panel.",
      vitals: { bp: "116/74", pulse: 78, spo2: 99 },
    },
  });

  await db.payment.create({
    data: {
      clinicId: shifa.id,
      appointmentId: pastAppt2.id,
      amount: drImran.doctor.fee,
      kind: PaymentKind.PAYMENT,
      method: PaymentMethod.CARD,
      receivedById: shifaReception.id,
      note: "POS card receipt #8841",
    },
  });

  await db.clinicalDocument.create({
    data: {
      clinicId: shifa.id,
      patientId: sanaShifa.id,
      visitId: visit2.id,
      type: DocType.REPORT,
      fileName: "ECG_Report_Sana_Malik.pdf",
      mimeType: "application/pdf",
      sizeBytes: 218400,
      storagePath: `clinics/${shifa.id}/patients/${sanaShifa.id}/ecg-report.pdf`,
      uploadedById: drImran.user.id,
    },
  });

  // Past Visit #3: Hamza Tariq @ Shifa (General Physician - Completed + Partial Refund Example)
  const pastDay3 = dayStr(-3);
  const pastAppt3Start = at(pastDay3, "09:30");
  const pastAppt3End = at(pastDay3, "09:45");
  const pastAppt3 = await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drUsman.doctor.id,
      patientId: hamzaShifa.id,
      startsAt: pastAppt3Start,
      endsAt: pastAppt3End,
      apptDate: dateOnly(pastDay3),
      status: ApptStatus.COMPLETED,
      source: ApptSource.ONLINE,
      mode: ApptMode.VIDEO,
      tokenNo: 1,
      reason: "Seasonal viral fever and sore throat",
      fee: drUsman.doctor.fee,
      startedAt: pastAppt3Start,
      completedAt: pastAppt3End,
    },
  });

  await db.visit.create({
    data: {
      clinicId: shifa.id,
      appointmentId: pastAppt3.id,
      patientId: hamzaShifa.id,
      doctorId: drUsman.doctor.id,
      diagnosisText: "Acute viral pharyngitis",
      notes: "Afebrile on video exam, mild pharyngeal erythema, no exudate.",
      advice: "Warm saline gargles, paracetamol 500mg SOS for fever, rest for 48 hours.",
    },
  });

  await db.payment.createMany({
    data: [
      {
        clinicId: shifa.id,
        appointmentId: pastAppt3.id,
        amount: 1500,
        kind: PaymentKind.PAYMENT,
        method: PaymentMethod.ONLINE,
        receivedById: shifaReception.id,
        note: "Full fee collected",
      },
      {
        clinicId: shifa.id,
        appointmentId: pastAppt3.id,
        amount: 300,
        kind: PaymentKind.REFUND,
        method: PaymentMethod.CASH,
        receivedById: shifaAdmin.id,
        note: "Corporate partner 20% discount adjustment",
      },
    ],
  });

  // Past Visit #4: Sana Malik @ Noor Clinic (Cross-clinic record!)
  const pastDay4 = dayStr(-7);
  const pastAppt4Start = at(pastDay4, "11:00");
  const pastAppt4End = at(pastDay4, "11:15");
  const pastAppt4 = await db.appointment.create({
    data: {
      clinicId: noor.id,
      doctorId: drMehwish.doctor.id,
      patientId: sanaNoor.id,
      startsAt: pastAppt4Start,
      endsAt: pastAppt4End,
      apptDate: dateOnly(pastDay4),
      status: ApptStatus.COMPLETED,
      source: ApptSource.ONLINE,
      mode: ApptMode.IN_PERSON,
      tokenNo: 1,
      reason: "Sunburn & sensitivity follow-up in Islamabad",
      fee: drMehwish.doctor.fee,
      checkedInAt: new Date(pastAppt4Start.getTime() - 5 * 60000),
      startedAt: pastAppt4Start,
      completedAt: pastAppt4End,
    },
  });

  await db.visit.create({
    data: {
      clinicId: noor.id,
      appointmentId: pastAppt4.id,
      patientId: sanaNoor.id,
      doctorId: drMehwish.doctor.id,
      diagnosisText: "Mild solar erythema (resolved)",
      notes: "Skin barrier intact, no blistering.",
      advice: "Continue gentle cleanser and mineral sunscreen.",
    },
  });

  await db.payment.create({
    data: {
      clinicId: noor.id,
      appointmentId: pastAppt4.id,
      amount: drMehwish.doctor.fee,
      kind: PaymentKind.PAYMENT,
      method: PaymentMethod.CASH,
      receivedById: noorReception.id,
      note: "Cash received at Noor front desk",
    },
  });

  // Historical background completed visits across last 6 days for realistic reports
  for (let offset = -6; offset <= -1; offset++) {
    const d = dayStr(offset);
    if (weekdayOf(d) === 0) continue;
    const p = pick(shifaWalkIns);
    const s = at(d, "12:00");
    const e = at(d, "12:15");
    const a = await db.appointment.create({
      data: {
        clinicId: shifa.id,
        doctorId: drUsman.doctor.id,
        patientId: p.id,
        startsAt: s,
        endsAt: e,
        apptDate: dateOnly(d),
        status: ApptStatus.COMPLETED,
        source: ApptSource.WALK_IN,
        tokenNo: 10 + Math.abs(offset),
        reason: "Routine blood pressure & general check-up",
        fee: drUsman.doctor.fee,
        checkedInAt: s,
        startedAt: s,
        completedAt: e,
      },
    });
    await db.visit.create({
      data: {
        clinicId: shifa.id,
        appointmentId: a.id,
        patientId: p.id,
        doctorId: drUsman.doctor.id,
        diagnosisText: "Controlled essential hypertension",
        notes: "BP 126/82 mmHg. Adherent to morning regimen.",
        advice: "Low-sodium diet and 30 minutes brisk walk daily.",
      },
    });
    await db.payment.create({
      data: {
        clinicId: shifa.id,
        appointmentId: a.id,
        amount: drUsman.doctor.fee,
        kind: PaymentKind.PAYMENT,
        method: PaymentMethod.CASH,
        receivedById: shifaReception.id,
      },
    });
  }

  // ── 8. TODAY'S LIVE QUEUE (Ready to test Reception Desk & Doctor Workspace immediately!) ──
  const todayUtc = dateOnly(todayStr);

  // Dr. Ayesha (Shifa) Today's Queue:
  // Token #1: IN_PROGRESS (Currently inside consultation room)
  const todayAyesha1 = await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drAyesha.doctor.id,
      patientId: shifaWalkIns[0].id, // Zainab Fatima
      startsAt: at(todayStr, "09:30"),
      endsAt: at(todayStr, "09:45"),
      apptDate: todayUtc,
      status: ApptStatus.IN_PROGRESS,
      source: ApptSource.WALK_IN,
      tokenNo: 1,
      reason: "Persistent facial rash & itching",
      fee: drAyesha.doctor.fee,
      checkedInAt: new Date(now.getTime() - 25 * 60000),
      startedAt: new Date(now.getTime() - 8 * 60000),
    },
  });

  // Token #2: CHECKED_IN (Waiting in lobby — ready to click "Call to Room"!)
  const todayAyesha2 = await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drAyesha.doctor.id,
      patientId: hamzaShifa.id, // Hamza Tariq
      startsAt: at(todayStr, "10:00"),
      endsAt: at(todayStr, "10:15"),
      apptDate: todayUtc,
      status: ApptStatus.CHECKED_IN,
      source: ApptSource.ONLINE,
      tokenNo: 2,
      reason: "Scalp psoriasis follow-up",
      fee: drAyesha.doctor.fee,
      checkedInAt: new Date(now.getTime() - 12 * 60000),
    },
  });

  // Token #3: CHECKED_IN Walk-in (Waiting in lobby)
  await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drAyesha.doctor.id,
      patientId: shifaWalkIns[1].id, // Ahmed Raza
      startsAt: at(todayStr, "10:15"),
      endsAt: at(todayStr, "10:30"),
      apptDate: todayUtc,
      status: ApptStatus.CHECKED_IN,
      source: ApptSource.WALK_IN,
      tokenNo: 3,
      reason: "Fungal nail infection evaluation",
      fee: drAyesha.doctor.fee,
      checkedInAt: new Date(now.getTime() - 5 * 60000),
    },
  });

  // Scheduled BOOKED arrival for today (ready to click "Check In" at Reception!)
  await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drAyesha.doctor.id,
      patientId: sanaShifa.id, // Sana Malik
      startsAt: at(todayStr, "18:00"),
      endsAt: at(todayStr, "18:15"),
      apptDate: todayUtc,
      status: ApptStatus.BOOKED,
      source: ApptSource.ONLINE,
      reason: "Follow-up skin lesion check",
      fee: drAyesha.doctor.fee,
    },
  });

  await db.queueCounter.create({
    data: { doctorId: drAyesha.doctor.id, date: todayUtc, last: 3 },
  });

  // Dr. Usman (Shifa) Today's Queue:
  await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drUsman.doctor.id,
      patientId: shifaWalkIns[2].id, // Nadia Hussain
      startsAt: at(todayStr, "10:30"),
      endsAt: at(todayStr, "10:45"),
      apptDate: todayUtc,
      status: ApptStatus.CHECKED_IN,
      source: ApptSource.WALK_IN,
      tokenNo: 1,
      reason: "Migraine & blood pressure check",
      fee: drUsman.doctor.fee,
      checkedInAt: new Date(now.getTime() - 10 * 60000),
    },
  });

  await db.queueCounter.create({
    data: { doctorId: drUsman.doctor.id, date: todayUtc, last: 1 },
  });

  // Dr. Mehwish (Noor Clinic) Today's Queue:
  await db.appointment.create({
    data: {
      clinicId: noor.id,
      doctorId: drMehwish.doctor.id,
      patientId: noorWalkIns[0].id, // Noreen Bibi
      startsAt: at(todayStr, "11:00"),
      endsAt: at(todayStr, "11:15"),
      apptDate: todayUtc,
      status: ApptStatus.CHECKED_IN,
      source: ApptSource.WALK_IN,
      tokenNo: 1,
      reason: "Allergic contact dermatitis",
      fee: drMehwish.doctor.fee,
      checkedInAt: new Date(now.getTime() - 7 * 60000),
    },
  });

  await db.queueCounter.create({
    data: { doctorId: drMehwish.doctor.id, date: todayUtc, last: 1 },
  });

  // ── 9. Future Upcoming Appointments (For Patient Portal & Cancellation Testing) ──
  const futureDay1 = dayStr(2);
  const futureAppt1 = await db.appointment.create({
    data: {
      clinicId: shifa.id,
      doctorId: drImran.doctor.id,
      patientId: sanaShifa.id,
      startsAt: at(futureDay1, "10:20"),
      endsAt: at(futureDay1, "10:40"),
      apptDate: dateOnly(futureDay1),
      status: ApptStatus.BOOKED,
      source: ApptSource.ONLINE,
      mode: ApptMode.IN_PERSON,
      reason: "Review CBC & Ferritin lab results",
      fee: drImran.doctor.fee,
    },
  });

  const futureDay2 = dayStr(3);
  await db.appointment.create({
    data: {
      clinicId: noor.id,
      doctorId: drHassan.doctor.id,
      patientId: bilalNoor.id,
      startsAt: at(futureDay2, "11:30"),
      endsAt: at(futureDay2, "11:45"),
      apptDate: dateOnly(futureDay2),
      status: ApptStatus.BOOKED,
      source: ApptSource.ONLINE,
      mode: ApptMode.IN_PERSON,
      reason: "Child seasonal allergy consultation",
      fee: drHassan.doctor.fee,
    },
  });

  // ── 10. Skin-Lesion AI Screening Records & Clinician Reviews ──
  await db.consentRecord.createMany({
    data: [
      { clinicId: shifa.id, patientId: sanaShifa.id, purpose: "skin_analysis", version: "v1.0" },
      { clinicId: shifa.id, patientId: hamzaShifa.id, purpose: "skin_analysis", version: "v1.0" },
      { clinicId: noor.id, patientId: sanaNoor.id, purpose: "skin_analysis", version: "v1.0" },
    ],
  });

  const modelVer = await db.modelVersion.create({
    data: {
      name: "derm-effnet-b0",
      version: "1.2.0",
      checksum: "sha256:9f86d081884c7d659a2feaa0c55ad015",
      isActive: true,
      thresholds: {
        temperature: 1.15,
        abstain_max_prob: 0.55,
        entropy_max: 1.45,
        urgent_mel_prob: 0.30,
      },
      metrics: {
        auroc_macro: 0.914,
        sensitivity_urgent: 0.942,
        ece_calibrated: 0.031,
      },
    },
  });

  // Reviewed assessment (linked to Sana's past visit)
  const reviewedAssessment = await db.skinAssessment.create({
    data: {
      clinicId: shifa.id,
      patientId: sanaShifa.id,
      appointmentId: pastAppt1.id,
      modelVersionId: modelVer.id,
      createdById: drAyesha.user.id,
      imagePath: `clinics/${shifa.id}/assessments/sana-nevus-01.jpg`,
      imageHash: "img_hash_sana_001",
      qualityPassed: true,
      qualityInfo: { sharpness: 0.92, lighting: "GOOD", framing: "CENTERED" },
      probabilities: { nv: 0.84, bkl: 0.09, mel: 0.03, bcc: 0.02, akiec: 0.02 },
      topClass: "nv",
      confidence: 0.84,
      entropy: 0.61,
      riskBand: RiskBand.LOW_CONCERN,
      status: AssessStatus.PREDICTED,
      metadata: { age: 31, sex: "FEMALE", site: "left_forearm" },
      latencyMs: 340,
    },
  });

  await db.clinicianReview.create({
    data: {
      assessmentId: reviewedAssessment.id,
      doctorId: drAyesha.doctor.id,
      decision: ReviewDecision.AGREE,
      comments: "Consistent with benign compound nevus on dermoscopy. Routine annual monitoring advised.",
    },
  });

  // Unreviewed pending assessment (linked to Zainab Fatima's active room visit today!)
  await db.skinAssessment.create({
    data: {
      clinicId: shifa.id,
      patientId: shifaWalkIns[0].id,
      appointmentId: todayAyesha1.id,
      modelVersionId: modelVer.id,
      createdById: drAyesha.user.id,
      imagePath: `clinics/${shifa.id}/assessments/zainab-lesion-02.jpg`,
      imageHash: "img_hash_zainab_002",
      qualityPassed: true,
      qualityInfo: { sharpness: 0.88, lighting: "GOOD", framing: "CENTERED" },
      probabilities: { bkl: 0.46, mel: 0.34, nv: 0.12, bcc: 0.08 },
      topClass: "bkl",
      confidence: 0.46,
      entropy: 1.28,
      riskBand: RiskBand.URGENT_REVIEW,
      status: AssessStatus.PREDICTED,
      metadata: { age: 40, sex: "FEMALE", site: "upper_back" },
      latencyMs: 390,
    },
  });

  // ── 11. Clinical RAG Knowledge Protocols ──
  const globalFaqDoc = await db.knowledgeDoc.create({
    data: {
      clinicId: null,
      title: "MediAI Care Patient Booking & Triage Policy",
      source: "Platform Standard Operating Guidelines v2.1",
      approved: true,
    },
  });
  await db.knowledgeChunk.createMany({
    data: [
      {
        docId: globalFaqDoc.id,
        ordinal: 0,
        content:
          "Patients may cancel confirmed appointments up to 2 hours before the scheduled start time (4 hours at Noor Skin & Family Clinic).",
      },
      {
        docId: globalFaqDoc.id,
        ordinal: 1,
        content:
          "AI skin-lesion screening is strictly clinician decision-support. It never issues an autonomous medical diagnosis and requires sign-off by a qualified dermatologist.",
      },
      {
        docId: globalFaqDoc.id,
        ordinal: 2,
        content:
          "For acute chest pain, severe breathing difficulty, or heavy bleeding, patients must immediately call Rescue 1122 or visit the nearest hospital emergency department.",
      },
    ],
  });

  const shifaProtocol = await db.knowledgeDoc.create({
    data: {
      clinicId: shifa.id,
      title: "Shifa Dermatology Dermoscopy & Referral SOP",
      source: "Dr. Ayesha Khan • Dept. of Dermatology",
      approved: true,
    },
  });
  await db.knowledgeChunk.createMany({
    data: [
      {
        docId: shifaProtocol.id,
        ordinal: 0,
        content:
          "Any pigmented lesion scoring URGENT_REVIEW or confidence below 0.55 (ABSTAINED) must undergo in-person dermoscopic inspection before prescribing topical agents.",
      },
      {
        docId: shifaProtocol.id,
        ordinal: 1,
        content:
          "Walk-in dermatology patients are issued sequential daily tokens at Shifa Reception and seen between scheduled online appointment blocks.",
      },
    ],
  });

  // ── 12. Notification Outbox & Waitlist Sample Rows ──
  await db.notification.createMany({
    data: [
      {
        clinicId: shifa.id,
        userId: sanaUser.id,
        appointmentId: futureAppt1.id,
        channel: Channel.EMAIL,
        template: "reminder_24h",
        toAddress: sanaUser.email!,
        dedupeKey: `reminder_24h:${futureAppt1.id}`,
        status: NotifStatus.QUEUED,
        scheduledFor: new Date(futureAppt1.startsAt.getTime() - 24 * 3600 * 1000),
      },
      {
        clinicId: shifa.id,
        userId: hamzaUser.id,
        appointmentId: todayAyesha2.id,
        channel: Channel.EMAIL,
        template: "appt_confirmation",
        toAddress: hamzaUser.email!,
        dedupeKey: `confirm:${todayAyesha2.id}`,
        status: NotifStatus.SENT,
        sentAt: new Date(now.getTime() - 3600 * 1000),
      },
    ],
  });

  await db.waitlistEntry.create({
    data: {
      clinicId: shifa.id,
      doctorId: drAyesha.doctor.id,
      patientId: shifaWalkIns[3].id,
      preferredDate: dateOnly(dayStr(1)),
      status: WaitlistStatus.WAITING,
    },
  });

  // ── 13. Audit Trail ──
  await db.auditLog.create({
    data: {
      clinicId: shifa.id,
      actorId: superAdmin.id,
      action: "system.seed.completed",
      targetType: "System",
      targetId: "dev-seed-2026",
      meta: { clinics: [shifa.slug, noor.slug], seededAt: now.toISOString() },
    },
  });

  console.log(`
========================================================================
 MediAI Care Clean Test Database Ready!
 Universal Password for ALL accounts: ${PASSWORD}
========================================================================

 1. PLATFORM SUPER ADMIN (Global Access)
    Email: super@mediai.pk

 2. SHIFA MEDICAL CENTER (Lahore • slug: shifa-lahore)
    Clinic Admin : admin.shifa@mediai.pk      (Tariq Mahmood)
    Receptionist : reception.shifa@mediai.pk  (Hina Altaf — live queue ready!)
    Dermatology  : dr.ayesha.shifa@mediai.pk  (Dr. Ayesha Khan — 1 in room, 2 waiting)
    Gen Physician: dr.usman.shifa@mediai.pk   (Dr. Usman Raza — on leave +4/+5d)
    Cardiology   : dr.imran.shifa@mediai.pk   (Dr. Imran Sheikh)

 3. NOOR SKIN & FAMILY CLINIC (Islamabad • slug: noor-islamabad)
    Clinic Admin : admin.noor@mediai.pk       (Kamran Siddiqui)
    Receptionist : reception.noor@mediai.pk   (Mahnoor Javed)
    Dermatology  : dr.mehwish.noor@mediai.pk  (Dr. Mehwish Zafar)
    Pediatrics   : dr.hassan.noor@mediai.pk   (Dr. Hassan Ali)

 4. PATIENT PORTAL ACCOUNTS
    Sana Malik   : sana.patient@mediai.pk     (Has visits at BOTH Shifa & Noor, Rx PDFs, ECG report, today's booking & future visit)
    Hamza Tariq  : hamza.patient@mediai.pk    (Checked in at Shifa Token #2 + past video visit)
    Bilal Ahmed  : bilal.patient@mediai.pk    (Upcoming Pediatrics booking at Noor)
========================================================================
`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());