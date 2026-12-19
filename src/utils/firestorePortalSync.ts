import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AuthUserProfile,
  ClinicalPersonnelRecord,
  LogbookEntry,
  PdpaConsentRecord,
  PdpaDataRequest,
  RoomBooking,
  RoomEquipmentItem,
  RotationScheduleBlock,
  UserRole,
} from '../types/medicalSchool';
import { sanitizeCloudAttachmentUrl } from './attachmentUtils';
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
  siteBranding?: unknown;
  entryPromoPopup?: unknown;
  customExternalPages?: unknown;
  customNavMenus?: unknown;
  orgProfile?: unknown;
  historyMilestones?: unknown;
  executives?: unknown;
  supportStaff?: unknown;
  announcements?: unknown;
  publicDocuments?: unknown;
  activityEvents?: unknown;
  activityGallery?: unknown;
  conferences?: unknown;
  departments?: unknown;
  rooms?: unknown;
  roomEquipment?: RoomEquipmentItem[];
  cpgProtocols?: unknown;
  researchProjects?: unknown;
  referenceMaterials?: unknown;
  clinicalPersonnel?: ClinicalPersonnelRecord[];
  rotationBlocks?: RotationScheduleBlock[];
}): Record<string, unknown> {
  const safeAnnouncements = Array.isArray(raw.announcements)
    ? (raw.announcements as Array<Record<string, unknown>>).map((item) => ({
        ...item,
        attachmentUrl:
          typeof item.attachmentUrl === 'string'
            ? sanitizeCloudAttachmentUrl(item.attachmentUrl)
            : undefined,
      }))
    : raw.announcements;

  let safeEntryPromo = raw.entryPromoPopup;
  if (safeEntryPromo && typeof safeEntryPromo === 'object') {
    const src = safeEntryPromo as Record<string, unknown>;
    const rawVideo = typeof src.videoUrl === 'string' ? src.videoUrl.trim() : '';
    safeEntryPromo = {
      ...src,
      videoUrl:
        rawVideo.startsWith('https://') ||
        rawVideo.startsWith('http://') ||
        rawVideo.startsWith('/uploads/') ||
        rawVideo.startsWith('./')
          ? rawVideo
          : '',
    };
  }

  const out: Record<string, unknown> = {
    siteBranding: compactLargeDataUrisForCloud(raw.siteBranding, 200_000),
    entryPromoPopup: compactLargeDataUrisForCloud(safeEntryPromo, 220_000),
    customExternalPages: compactLargeDataUrisForCloud(raw.customExternalPages, 120_000),
    customNavMenus: compactLargeDataUrisForCloud(raw.customNavMenus, 80_000),
    orgProfile: compactLargeDataUrisForCloud(raw.orgProfile),
    historyMilestones: compactLargeDataUrisForCloud(raw.historyMilestones),
    executives: compactLargeDataUrisForCloud(raw.executives),
    supportStaff: compactLargeDataUrisForCloud(raw.supportStaff),
    announcements: compactLargeDataUrisForCloud(safeAnnouncements),
    publicDocuments: compactLargeDataUrisForCloud(raw.publicDocuments),
    activityEvents: compactLargeDataUrisForCloud(raw.activityEvents),
    activityGallery: compactLargeDataUrisForCloud(raw.activityGallery),
    conferences: compactLargeDataUrisForCloud(raw.conferences),
    departments: compactLargeDataUrisForCloud(raw.departments),
    rooms: compactLargeDataUrisForCloud(raw.rooms),
    roomEquipment: compactLargeDataUrisForCloud(raw.roomEquipment),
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
      phoneOrPager: 'ติดต่อผ่านสำนักงาน ศศค.',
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

    const safeAttachmentUrl = sanitizeCloudAttachmentUrl(booking.attachmentUrl);
    const safeEquipment =
      Array.isArray(booking.requestedEquipment) && booking.requestedEquipment.length > 0
        ? booking.requestedEquipment.slice(0, 10).map((eq) => ({
            equipmentId: eq.equipmentId.slice(0, 64),
            equipmentName: eq.equipmentName.slice(0, 140),
            quantity: Math.max(1, Math.min(50, Math.round(eq.quantity))),
          }))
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
        ...(booking.requestedAtIso ? { requestedAtIso: booking.requestedAtIso.slice(0, 40) } : {}),
        ...(booking.requestedDateIso ? { requestedDateIso: booking.requestedDateIso.slice(0, 10) } : {}),
        ...(Array.isArray(booking.reminderSentKeys) && booking.reminderSentKeys.length > 0
          ? { reminderSentKeys: booking.reminderSentKeys.slice(0, 40) }
          : {}),
        ...(booking.lastReminderLabel ? { lastReminderLabel: booking.lastReminderLabel.slice(0, 180) } : {}),
        ...(safeEquipment ? { requestedEquipment: safeEquipment } : {}),
        ...(booking.checkedInAt ? { checkedInAt: booking.checkedInAt.slice(0, 40) } : {}),
        ...(booking.checkInMethod ? { checkInMethod: booking.checkInMethod } : {}),
        ...(booking.autoReleasedAt ? { autoReleasedAt: booking.autoReleasedAt.slice(0, 40) } : {}),
        ...(safeAttachmentUrl ? { attachmentUrl: safeAttachmentUrl.slice(0, 500) } : {}),
        ...(booking.attachmentName ? { attachmentName: booking.attachmentName.slice(0, 140) } : {}),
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
        ...(Array.isArray(booking.reminderSentKeys)
          ? { reminderSentKeys: booking.reminderSentKeys.slice(0, 40) }
          : {}),
        ...(booking.lastReminderLabel ? { lastReminderLabel: booking.lastReminderLabel.slice(0, 180) } : {}),
        ...(booking.checkedInAt ? { checkedInAt: booking.checkedInAt.slice(0, 40) } : {}),
        ...(booking.checkInMethod ? { checkInMethod: booking.checkInMethod } : {}),
        ...(booking.autoReleasedAt ? { autoReleasedAt: booking.autoReleasedAt.slice(0, 40) } : {}),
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
          requestedAtIso:
            typeof data.requestedAtIso === 'string' ? data.requestedAtIso : undefined,
          requestedDateIso:
            typeof data.requestedDateIso === 'string' ? data.requestedDateIso : undefined,
          reminderSentKeys: Array.isArray(data.reminderSentKeys)
            ? (data.reminderSentKeys as string[])
            : undefined,
          lastReminderLabel:
            typeof data.lastReminderLabel === 'string' ? data.lastReminderLabel : undefined,
          requestedEquipment: Array.isArray(data.requestedEquipment)
            ? (data.requestedEquipment as RoomBooking['requestedEquipment'])
            : undefined,
          checkedInAt: typeof data.checkedInAt === 'string' ? data.checkedInAt : undefined,
          checkInMethod:
            data.checkInMethod === 'qr_scan' || data.checkInMethod === 'manual'
              ? data.checkInMethod
              : undefined,
          autoReleasedAt:
            typeof data.autoReleasedAt === 'string' ? data.autoReleasedAt : undefined,
          attachmentUrl:
            typeof data.attachmentUrl === 'string' ? data.attachmentUrl : undefined,
          attachmentName:
            typeof data.attachmentName === 'string' ? data.attachmentName : undefined,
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

export async function upsertPdpaRequestFirestore(
  requestItem: PdpaDataRequest
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  const cleanId = requestItem.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return false;
  const docPath = `pdpaRequests/${cleanId}`;
  const docRef = doc(db, 'pdpaRequests', cleanId);

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        id: cleanId,
        authorUid: user.uid,
        requesterUsername: requestItem.requesterUsername.slice(0, 64) || 'member',
        requesterName: requestItem.requesterName.slice(0, 120) || 'Member',
        requesterRole: requestItem.requesterRole,
        requestType: requestItem.requestType,
        detail: requestItem.detail.slice(0, 1000),
        status: requestItem.status,
        submittedAtLabel: requestItem.submittedAtLabel.slice(0, 60),
        ...(requestItem.resolutionNote
          ? { resolutionNote: requestItem.resolutionNote.slice(0, 500) }
          : {}),
        ...(requestItem.resolvedBy ? { resolvedBy: requestItem.resolvedBy.slice(0, 120) } : {}),
        ...(requestItem.resolvedAtLabel
          ? { resolvedAtLabel: requestItem.resolvedAtLabel.slice(0, 60) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        status: requestItem.status,
        ...(requestItem.resolutionNote
          ? { resolutionNote: requestItem.resolutionNote.slice(0, 500) }
          : {}),
        ...(requestItem.resolvedBy ? { resolvedBy: requestItem.resolvedBy.slice(0, 120) } : {}),
        ...(requestItem.resolvedAtLabel
          ? { resolvedAtLabel: requestItem.resolvedAtLabel.slice(0, 60) }
          : {}),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
    return false;
  }
}

export async function fetchPdpaRequestsFirestore(): Promise<PdpaDataRequest[]> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const q = isFirebaseBootstrapAdminSignedIn()
      ? collection(db, 'pdpaRequests')
      : query(collection(db, 'pdpaRequests'), where('authorUid', '==', user.uid));
    const snap = await getDocs(q);
    const list: PdpaDataRequest[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (typeof data.id === 'string' && typeof data.detail === 'string') {
        list.push({
          id: data.id,
          requesterUsername: String(data.requesterUsername ?? ''),
          requesterName: String(data.requesterName ?? ''),
          requesterRole: data.requesterRole,
          requestType: data.requestType,
          detail: data.detail,
          status: data.status,
          resolutionNote:
            typeof data.resolutionNote === 'string' ? data.resolutionNote : undefined,
          resolvedBy: typeof data.resolvedBy === 'string' ? data.resolvedBy : undefined,
          submittedAtLabel: String(data.submittedAtLabel ?? ''),
          resolvedAtLabel:
            typeof data.resolvedAtLabel === 'string' ? data.resolvedAtLabel : undefined,
        });
      }
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'pdpaRequests');
    return [];
  }
}

export const STUDENT_READABLE_ACADEMIC_SLICES = [
  'dutyShifts',
  'gradingConfigs',
  'exams',
  'customQrStations',
] as const;

export const STAFF_ACADEMIC_SYNC_SLICES = [
  'dutyShifts',
  'gradingConfigs',
  'exams',
  'customQrStations',
  'studentScores',
  'facultySubmissions',
  'courseGradeSignOffs',
  'leaveRequests',
  'advisingNotes',
  'preceptorFeedbacks',
  'clinicalSkills',
  'epas',
  'evaluations',
  'cohortStudents',
  'quotas',
] as const;

export type AcademicSyncSliceId = (typeof STAFF_ACADEMIC_SYNC_SLICES)[number];

const lastAcademicSliceJsonCache = new Map<string, string>();

export function parseRoomBookingDoc(data: Record<string, unknown>): RoomBooking | null {
  if (typeof data.id !== 'string' || typeof data.roomId !== 'string') return null;
  return {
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
    requestedAtIso:
      typeof data.requestedAtIso === 'string' ? data.requestedAtIso : undefined,
    requestedDateIso:
      typeof data.requestedDateIso === 'string' ? data.requestedDateIso : undefined,
    reminderSentKeys: Array.isArray(data.reminderSentKeys)
      ? (data.reminderSentKeys as string[])
      : undefined,
    lastReminderLabel:
      typeof data.lastReminderLabel === 'string' ? data.lastReminderLabel : undefined,
    requestedEquipment: Array.isArray(data.requestedEquipment)
      ? (data.requestedEquipment as RoomBooking['requestedEquipment'])
      : undefined,
    checkedInAt: typeof data.checkedInAt === 'string' ? data.checkedInAt : undefined,
    checkInMethod:
      data.checkInMethod === 'qr_scan' || data.checkInMethod === 'manual'
        ? data.checkInMethod
        : undefined,
    autoReleasedAt:
      typeof data.autoReleasedAt === 'string' ? data.autoReleasedAt : undefined,
    attachmentUrl:
      typeof data.attachmentUrl === 'string' ? data.attachmentUrl : undefined,
    attachmentName:
      typeof data.attachmentName === 'string' ? data.attachmentName : undefined,
  };
}

export async function upsertUserProfileFirestore(
  profile: AuthUserProfile
): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return false;
  const uid = fbUser.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!uid) return false;

  const docPath = `users/${uid}`;
  const docRef = doc(db, 'users', uid);
  const canAssignStaffRole = isFirebaseBootstrapAdminSignedIn();
  const safeRole: UserRole = canAssignStaffRole ? profile.role : 'student';

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        uid,
        username: profile.username.slice(0, 64) || 'member',
        displayName: profile.displayName.slice(0, 120) || fbUser.displayName || 'Member',
        role: safeRole,
        ...(profile.department ? { department: profile.department.slice(0, 120) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        displayName: profile.displayName.slice(0, 120) || fbUser.displayName || 'Member',
        ...(profile.department ? { department: profile.department.slice(0, 120) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
    return false;
  }
}

export async function checkFirestoreStaffWriteCapability(): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return false;
  if (isFirebaseBootstrapAdminSignedIn()) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (adminSnap.exists()) return true;
    const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
    const role = userSnap.data()?.role;
    return role === 'faculty' || role === 'course_officer' || role === 'admin';
  } catch {
    return false;
  }
}

export async function fetchAcademicSlicesFromFirestore(
  role: UserRole
): Promise<Record<string, unknown>> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return {};

  const isStaff =
    role === 'faculty' ||
    role === 'course_officer' ||
    role === 'admin' ||
    isFirebaseBootstrapAdminSignedIn();
  const canReadStaffSlices = isStaff ? await checkFirestoreStaffWriteCapability() : false;

  const allowedSliceIds: readonly string[] = canReadStaffSlices
    ? STAFF_ACADEMIC_SYNC_SLICES
    : STUDENT_READABLE_ACADEMIC_SLICES;

  const result: Record<string, unknown> = {};
  await Promise.all(
    allowedSliceIds.map(async (sliceId) => {
      const docPath = `academicSync/${sliceId}`;
      try {
        const snap = await getDoc(doc(db, 'academicSync', sliceId));
        if (!snap.exists()) return;
        const data = snap.data();
        if (typeof data.payloadJson === 'string') {
          lastAcademicSliceJsonCache.set(sliceId, data.payloadJson);
          result[sliceId] = JSON.parse(data.payloadJson);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, docPath);
      }
    })
  );
  return result;
}

export async function syncAcademicSlicesToFirestore(
  slices: Partial<Record<AcademicSyncSliceId, unknown>>,
  updatedByName: string
): Promise<{ ok: boolean; syncedCount: number }> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return { ok: false, syncedCount: 0 };

  const canWrite = await checkFirestoreStaffWriteCapability();
  if (!canWrite) return { ok: false, syncedCount: 0 };

  let syncedCount = 0;
  for (const [sliceId, val] of Object.entries(slices)) {
    if (val === undefined || !/^[a-zA-Z0-9_-]{1,64}$/.test(sliceId)) continue;
    const compacted = compactLargeDataUrisForCloud(val, 140_000);
    const payloadJson = JSON.stringify(compacted);
    if (payloadJson.length > MAX_PUBLIC_SECTION_JSON_CHARS) continue;
    if (lastAcademicSliceJsonCache.get(sliceId) === payloadJson) continue;

    const docPath = `academicSync/${sliceId}`;
    const docRef = doc(db, 'academicSync', sliceId);
    try {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        await updateDoc(docRef, {
          payloadJson,
          updatedByUid: fbUser.uid,
          updatedByName: updatedByName.slice(0, 120) || 'Staff',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(docRef, {
          sliceId,
          payloadJson,
          updatedByUid: fbUser.uid,
          updatedByName: updatedByName.slice(0, 120) || 'Staff',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      lastAcademicSliceJsonCache.set(sliceId, payloadJson);
      syncedCount += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  }
  return { ok: syncedCount > 0, syncedCount };
}

export function subscribePublicPortalFirestore(
  onUpdate: (slices: Record<string, unknown>) => void
): Unsubscribe {
  const q = query(collection(db, 'publicPortal'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.metadata.hasPendingWrites) return;
      const result: Record<string, unknown> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.sectionId === 'string' && typeof data.payloadJson === 'string') {
          try {
            result[data.sectionId] = JSON.parse(data.payloadJson);
          } catch {
            // Skip malformed slice
          }
        }
      });
      if (Object.keys(result).length > 0) {
        onUpdate(result);
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'publicPortal');
    }
  );
}

export function subscribeRoomBookingsFirestore(
  onUpdate: (bookings: RoomBooking[]) => void
): Unsubscribe {
  const q = query(collection(db, 'roomBookings'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.metadata.hasPendingWrites) return;
      const list: RoomBooking[] = [];
      snapshot.forEach((d) => {
        const parsed = parseRoomBookingDoc(d.data() as Record<string, unknown>);
        if (parsed) list.push(parsed);
      });
      if (list.length > 0) {
        onUpdate(list);
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'roomBookings');
    }
  );
}

export function subscribeAcademicSliceFirestore(
  sliceId: AcademicSyncSliceId,
  onUpdate: (data: unknown) => void
): Unsubscribe {
  const docPath = `academicSync/${sliceId}`;
  return onSnapshot(
    doc(db, 'academicSync', sliceId),
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const data = snap.data();
      if (typeof data.payloadJson === 'string') {
        lastAcademicSliceJsonCache.set(sliceId, data.payloadJson);
        try {
          onUpdate(JSON.parse(data.payloadJson));
        } catch {
          // Ignore malformed JSON
        }
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
  );
}


