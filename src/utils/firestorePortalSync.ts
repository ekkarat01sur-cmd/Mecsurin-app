import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  ClinicalPersonnelRecord,
  LogbookEntry,
  PdpaConsentRecord,
  RoomBooking,
  RotationScheduleBlock,
} from '../types/medicalSchool';
import { compactLargeDataUrisForCloud } from './imageUtils';

export const BOOTSTRAP_ADMIN_EMAIL = 'ekkarat01.sur@gmail.com';

const MAX_PUBLIC_SECTION_JSON_CHARS = 820_000;

export function isFirebaseBootstrapAdminSignedIn(): boolean {
  const u = auth.currentUser;
  return Boolean(
    u &&
      u.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
      u.emailVerified === true
  );
}

export function sanitizePublicSlicesForFirestore(raw: {
  orgProfile?: unknown;
  historyMilestones?: unknown;
  executives?: unknown;
  supportStaff?: unknown;
  announcements?: unknown;
  activityEvents?: unknown;
  activityGallery?: unknown;
  conferences?: unknown;
  departments?: unknown;
  rooms?: unknown;
  cpgProtocols?: unknown;
  researchProjects?: unknown;
  referenceMaterials?: unknown;
  clinicalPersonnel?: ClinicalPersonnelRecord[];
  rotationBlocks?: RotationScheduleBlock[];
}): Record<string, unknown> {
  const out: Record<string, unknown> = {
    orgProfile: compactLargeDataUrisForCloud(raw.orgProfile),
    historyMilestones: compactLargeDataUrisForCloud(raw.historyMilestones),
    executives: compactLargeDataUrisForCloud(raw.executives),
    supportStaff: compactLargeDataUrisForCloud(raw.supportStaff),
    announcements: compactLargeDataUrisForCloud(raw.announcements),
    activityEvents: compactLargeDataUrisForCloud(raw.activityEvents),
    activityGallery: compactLargeDataUrisForCloud(raw.activityGallery),
    conferences: compactLargeDataUrisForCloud(raw.conferences),
    departments: compactLargeDataUrisForCloud(raw.departments),
    rooms: compactLargeDataUrisForCloud(raw.rooms),
    cpgProtocols: compactLargeDataUrisForCloud(raw.cpgProtocols),
    researchProjects: compactLargeDataUrisForCloud(raw.researchProjects),
    referenceMaterials: compactLargeDataUrisForCloud(raw.referenceMaterials),
  };

  if (Array.isArray(raw.clinicalPersonnel)) {
    out.clinicalPersonnel = raw.clinicalPersonnel.map((p) => ({
      id: p.id,
      personnelCode: p.personnelCode,
      fullName: p.fullName,
      photoUrl: compactLargeDataUrisForCloud(p.photoUrl),
      category: p.category,
      yearLevel: p.yearLevel,
      department: p.department,
      currentWard: p.currentWard,
      medicalLicenseNo: p.medicalLicenseNo,
      institutionOrBoard: p.institutionOrBoard,
      phoneOrPager: 'ติดต่อผ่านสำนักงาน ศพค.',
      clinicSchedule: p.clinicSchedule,
      advisoryTopics: p.advisoryTopics,
      supervisingNote: p.supervisingNote,
      status: p.status,
    }));
  }

  if (Array.isArray(raw.rotationBlocks)) {
    out.rotationBlocks = raw.rotationBlocks.map((blk) => ({
      ...blk,
      studentNames: Array.isArray(blk.studentNames)
        ? blk.studentNames.map((_n, idx) => `นศพ. (สงวนนาม PDPA #${idx + 1})`)
        : [],
    }));
  }

  return out;
}

export async function fetchPublicPortalFromFirestore(): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = {};
  try {
    const snap = await getDocs(collection(db, 'publicPortal'));
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.sectionId === 'string' && typeof data.payloadJson === 'string') {
        try {
          result[data.sectionId] = JSON.parse(data.payloadJson);
        } catch {
          // Skip malformed slice
        }
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'publicPortal');
  }
  return result;
}

export async function syncPublicSlicesToFirestore(
  slices: Record<string, unknown>,
  updatedByName: string
): Promise<{ ok: boolean; syncedCount: number }> {
  const user = auth.currentUser;
  if (!user || !isFirebaseBootstrapAdminSignedIn()) {
    return { ok: false, syncedCount: 0 };
  }

  let syncedCount = 0;
  for (const [sectionId, val] of Object.entries(slices)) {
    if (val === undefined || !/^[a-zA-Z0-9_-]{1,64}$/.test(sectionId)) continue;
    const payloadJson = JSON.stringify(val);
    if (payloadJson.length > MAX_PUBLIC_SECTION_JSON_CHARS) continue;

    const docPath = `publicPortal/${sectionId}`;
    const docRef = doc(db, 'publicPortal', sectionId);
    try {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        await updateDoc(docRef, {
          payloadJson,
          updatedByUid: user.uid,
          updatedByName: updatedByName.slice(0, 120) || 'Admin',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(docRef, {
          sectionId,
          payloadJson,
          updatedByUid: user.uid,
          updatedByName: updatedByName.slice(0, 120) || 'Admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      syncedCount += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  }
  return { ok: syncedCount > 0, syncedCount };
}

export async function upsertRoomBookingFirestore(booking: RoomBooking): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  const cleanId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return false;
  const docPath = `roomBookings/${cleanId}`;
  const docRef = doc(db, 'roomBookings', cleanId);

  try {
    const existing = await getDoc(docRef);
    const isStudent = booking.bookedByRole === 'student' || booking.bookedBy.includes('นศพ.');
    const safeBooker = isStudent ? 'นักศึกษาแพทย์ (สงวนนาม PDPA)' : booking.bookedBy.slice(0, 120);
    const coveredSlots =
      Array.isArray(booking.coveredTimeSlots) && booking.coveredTimeSlots.length > 0
        ? booking.coveredTimeSlots.slice(0, 8).map((s) => s.slice(0, 40))
        : undefined;
    const bookingDates =
      Array.isArray(booking.bookingDates) && booking.bookingDates.length > 0
        ? booking.bookingDates.slice(0, 60).map((d) => d.slice(0, 10))
        : undefined;

    if (!existing.exists()) {
      await setDoc(docRef, {
        id: cleanId,
        roomId: booking.roomId.slice(0, 64),
        dateIso: booking.dateIso.slice(0, 10),
        ...(booking.endDateIso ? { endDateIso: booking.endDateIso.slice(0, 10) } : {}),
        timeSlot: booking.timeSlot.slice(0, 80),
        ...(booking.durationMode ? { durationMode: booking.durationMode } : {}),
        ...(coveredSlots ? { coveredTimeSlots: coveredSlots } : {}),
        ...(bookingDates ? { bookingDates } : {}),
        ...(booking.recurrenceLabel ? { recurrenceLabel: booking.recurrenceLabel.slice(0, 140) } : {}),
        title: booking.title.slice(0, 180),
        ...(booking.bookingReason ? { bookingReason: booking.bookingReason.slice(0, 600) } : {}),
        bookedBy: safeBooker,
        bookedByRole: booking.bookedByRole,
        attendeesCount: Math.max(1, Math.round(booking.attendeesCount)),
        purpose: booking.purpose,
        status: booking.status,
        ...(booking.approvedBy ? { approvedBy: booking.approvedBy.slice(0, 120) } : {}),
        ...(booking.rejectionNote ? { rejectionNote: booking.rejectionNote.slice(0, 300) } : {}),
        ...(booking.notificationLog ? { notificationLog: booking.notificationLog.slice(0, 240) } : {}),
        authorUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        status: booking.status,
        ...(booking.approvedBy ? { approvedBy: booking.approvedBy.slice(0, 120) } : {}),
        ...(booking.rejectionNote ? { rejectionNote: booking.rejectionNote.slice(0, 300) } : {}),
        ...(booking.notificationLog ? { notificationLog: booking.notificationLog.slice(0, 240) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
    return false;
  }
}

export async function fetchRoomBookingsFromFirestore(): Promise<RoomBooking[]> {
  try {
    const snap = await getDocs(collection(db, 'roomBookings'));
    const list: RoomBooking[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (typeof data.id === 'string' && typeof data.roomId === 'string') {
        list.push({
          id: data.id,
          roomId: data.roomId,
          dateIso: typeof data.dateIso === 'string' ? data.dateIso : '',
          endDateIso: typeof data.endDateIso === 'string' ? data.endDateIso : undefined,
          timeSlot: typeof data.timeSlot === 'string' ? data.timeSlot : '',
          durationMode:
            typeof data.durationMode === 'string'
              ? (data.durationMode as RoomBooking['durationMode'])
              : undefined,
          coveredTimeSlots: Array.isArray(data.coveredTimeSlots)
            ? (data.coveredTimeSlots as string[])
            : undefined,
          bookingDates: Array.isArray(data.bookingDates)
            ? (data.bookingDates as string[])
            : undefined,
          recurrenceLabel:
            typeof data.recurrenceLabel === 'string' ? data.recurrenceLabel : undefined,
          title: typeof data.title === 'string' ? data.title : '',
          bookingReason:
            typeof data.bookingReason === 'string' ? data.bookingReason : undefined,
          bookedBy: typeof data.bookedBy === 'string' ? data.bookedBy : '',
          bookedByRole: (data.bookedByRole as RoomBooking['bookedByRole']) ?? 'student',
          attendeesCount: Number(data.attendeesCount) || 1,
          purpose: (data.purpose as RoomBooking['purpose']) ?? 'กลุ่มติว / Study Group',
          status: (data.status as RoomBooking['status']) ?? 'รออนุมัติ',
          approvedBy: typeof data.approvedBy === 'string' ? data.approvedBy : undefined,
          rejectionNote: typeof data.rejectionNote === 'string' ? data.rejectionNote : undefined,
          notificationLog:
            typeof data.notificationLog === 'string' ? data.notificationLog : undefined,
        });
      }
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'roomBookings');
    return [];
  }
}

export async function upsertLogbookEntryFirestore(entry: LogbookEntry): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  const cleanId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return false;
  const docPath = `logbookEntries/${cleanId}`;
  const docRef = doc(db, 'logbookEntries', cleanId);

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        id: cleanId,
        date: entry.date.slice(0, 40),
        department: entry.department.slice(0, 120),
        setting: entry.setting,
        caseCode: entry.caseCode.slice(0, 64),
        patientSummary: entry.patientSummary.slice(0, 500),
        icd10: entry.icd10.slice(0, 24),
        diagnosis: entry.diagnosis.slice(0, 240),
        procedure: entry.procedure.slice(0, 240),
        role: entry.role,
        preceptor: entry.preceptor.slice(0, 120),
        reflection: entry.reflection.slice(0, 2000),
        status: entry.status,
        ...(entry.feedback ? { feedback: entry.feedback.slice(0, 600) } : {}),
        authorUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        status: entry.status,
        ...(entry.feedback ? { feedback: entry.feedback.slice(0, 600) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
    return false;
  }
}

export async function fetchScopedLogbookEntriesFirestore(): Promise<LogbookEntry[]> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const q = isFirebaseBootstrapAdminSignedIn()
      ? collection(db, 'logbookEntries')
      : query(collection(db, 'logbookEntries'), where('authorUid', '==', user.uid));
    const snap = await getDocs(q);
    const list: LogbookEntry[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (typeof data.id === 'string' && typeof data.diagnosis === 'string') {
        list.push({
          id: data.id,
          date: String(data.date ?? ''),
          department: String(data.department ?? ''),
          setting: data.setting,
          caseCode: String(data.caseCode ?? ''),
          patientSummary: String(data.patientSummary ?? ''),
          icd10: String(data.icd10 ?? ''),
          diagnosis: String(data.diagnosis ?? ''),
          procedure: String(data.procedure ?? ''),
          role: data.role,
          preceptor: String(data.preceptor ?? ''),
          reflection: String(data.reflection ?? ''),
          status: data.status,
          feedback: typeof data.feedback === 'string' ? data.feedback : undefined,
        });
      }
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'logbookEntries');
    return [];
  }
}

export async function savePdpaConsentToFirestore(
  consent: PdpaConsentRecord
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  const consentId = `consent_${user.uid}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const docPath = `pdpaConsents/${consentId}`;
  const docRef = doc(db, 'pdpaConsents', consentId);
  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        id: consentId,
        authorUid: user.uid,
        displayName: consent.displayName.slice(0, 120) || user.displayName || 'Member',
        role: consent.role,
        policyVersion: consent.policyVersion.slice(0, 32),
        analyticsAccepted: Boolean(consent.analyticsAccepted),
        clinicalDataAccepted: Boolean(consent.clinicalDataAccepted),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        policyVersion: consent.policyVersion.slice(0, 32),
        analyticsAccepted: Boolean(consent.analyticsAccepted),
        clinicalDataAccepted: Boolean(consent.clinicalDataAccepted),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
    return false;
  }
}
