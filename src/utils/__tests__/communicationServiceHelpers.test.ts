import { describe, it, expect } from 'vitest';
import {
  ATTENDANCE_ALERT_BROADCAST_PREFIX,
  MASTER_ADMIN_KEY,
  PLATFORM_SCHOOL_ID,
  SCHOOL_ADMIN_KEY,
  buildAttendanceAlertBroadcastId,
  buildAttendanceAlertKind,
  buildAttendanceAlertTitle,
  buildCommStudentKey,
  buildCommThreadId,
  chunkArray,
  estimateSmsSegments,
  formatCallDuration,
  getAttendanceAlertDedupKey,
  isBroadcastVisibleToViewer,
  SCHOOL_INCOMING_CALL_TITLE_BN,
  VOICE_BROADCAST_PREFIX,
  buildVoiceBroadcastDocId,
  buildVoiceBroadcastId,
  extractVoiceIdFromBroadcastId,
  isCallForViewer,
  isStaffRole,
  isThreadVisibleToViewer,
  isTodayAttendanceDate,
  isVoiceBroadcast,
  shouldAutoPlayAttendanceAlert,
  shouldAutoPlayVoiceBroadcast,
} from '../communicationServiceHelpers';
import {
  CommBroadcastRecord,
  CommCallRecord,
  CommThreadRecord,
} from '../../types/communication';

describe('communicationServiceHelpers', () => {
  it('builds deterministic thread IDs independent of sender/receiver order', () => {
    const a = buildCommThreadId('SCH001', SCHOOL_ADMIN_KEY, buildCommStudentKey('std_101'));
    const b = buildCommThreadId('SCH001', buildCommStudentKey('std_101'), SCHOOL_ADMIN_KEY);
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-zA-Z0-9_-]{3,128}$/);
  });

  it('matches incoming calls for school admin, guardian, and master admin', () => {
    const guardianCallToSchool: CommCallRecord = {
      id: 'call_1',
      schoolId: 'SCH001',
      schoolName: 'Test School',
      callType: 'audio',
      status: 'ringing',
      callerUid: 'uid_g1',
      callerName: 'Guardian A',
      callerRole: 'guardian',
      callerKey: 'student_std_1',
      calleeKey: SCHOOL_ADMIN_KEY,
      calleeName: 'School Admin',
      calleeRole: 'super_admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    expect(
      isCallForViewer(guardianCallToSchool, {
        uid: 'uid_admin',
        role: 'super_admin',
        isMasterAdmin: false,
        schoolId: 'SCH001',
      })
    ).toBe(true);
    expect(
      isCallForViewer(guardianCallToSchool, {
        uid: 'uid_other_school_admin',
        role: 'super_admin',
        isMasterAdmin: false,
        schoolId: 'SCH002',
      })
    ).toBe(false);
    expect(
      isCallForViewer(guardianCallToSchool, {
        uid: 'uid_g1',
        role: 'guardian',
        isMasterAdmin: false,
        schoolId: 'SCH001',
        linkedStudentIds: ['std_1'],
      })
    ).toBe(false);

    const callToMaster: CommCallRecord = {
      ...guardianCallToSchool,
      id: 'call_2',
      callerUid: 'uid_admin',
      callerRole: 'super_admin',
      callerKey: SCHOOL_ADMIN_KEY,
      calleeKey: MASTER_ADMIN_KEY,
      calleeRole: 'master_admin',
    };
    expect(
      isCallForViewer(callToMaster, {
        uid: 'uid_master',
        role: 'master_admin',
        isMasterAdmin: true,
        schoolId: null,
      })
    ).toBe(true);
  });

  it('filters broadcasts by audience, school, class, and selected recipients', () => {
    const classBroadcast: CommBroadcastRecord = {
      id: 'b_1',
      schoolId: 'SCH001',
      schoolName: 'Test School',
      senderUid: 'uid_admin',
      senderName: 'Principal',
      senderRole: 'super_admin',
      audience: 'class',
      targetClasses: ['Class 6'],
      targetRecipientKeys: [],
      title: 'Exam Notice',
      message: 'Tomorrow exam starts at 10 AM.',
      channel: 'in_app',
      recipientCount: 30,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    expect(
      isBroadcastVisibleToViewer(classBroadcast, {
        uid: 'uid_g6',
        role: 'guardian',
        isMasterAdmin: false,
        schoolId: 'SCH001',
        classNames: ['Class 6'],
      })
    ).toBe(true);
    expect(
      isBroadcastVisibleToViewer(classBroadcast, {
        uid: 'uid_g7',
        role: 'guardian',
        isMasterAdmin: false,
        schoolId: 'SCH001',
        classNames: ['Class 7'],
      })
    ).toBe(false);

    const platformBroadcast: CommBroadcastRecord = {
      ...classBroadcast,
      id: 'b_2',
      schoolId: PLATFORM_SCHOOL_ID,
      audience: 'all_schools',
      targetClasses: [],
    };
    expect(
      isBroadcastVisibleToViewer(platformBroadcast, {
        uid: 'uid_any',
        role: 'super_admin',
        isMasterAdmin: false,
        schoolId: 'SCH009',
      })
    ).toBe(true);
  });

  it('checks thread visibility across roles and schools', () => {
    const thr: CommThreadRecord = {
      id: 'thr_1',
      schoolId: 'SCH001',
      threadType: 'school_admin',
      participantKeys: [SCHOOL_ADMIN_KEY, 'student_std_1'],
      participantMeta: {},
      ownerUid: 'uid_g1',
      lastMessageText: 'Hello',
      lastSenderUid: 'uid_g1',
      lastSenderName: 'Guardian',
      lastSenderRole: 'guardian',
      unreadByAdmin: true,
      unreadByCounterpart: false,
      unreadByMaster: false,
      messageCount: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    expect(
      isThreadVisibleToViewer(thr, {
        uid: 'uid_admin',
        role: 'admin',
        isMasterAdmin: false,
        schoolId: 'SCH001',
      })
    ).toBe(true);
    expect(
      isThreadVisibleToViewer(thr, {
        uid: 'uid_g2',
        role: 'guardian',
        isMasterAdmin: false,
        schoolId: 'SCH001',
        linkedStudentIds: ['std_2'],
      })
    ).toBe(false);
  });

  it('estimates Bengali Unicode and English GSM SMS segments accurately', () => {
    expect(estimateSmsSegments('').segments).toBe(0);
    expect(estimateSmsSegments('Hello parent!').isUnicode).toBe(false);
    expect(estimateSmsSegments('Hello parent!').segments).toBe(1);
    expect(estimateSmsSegments('a'.repeat(161)).segments).toBe(2);
    expect(estimateSmsSegments('সম্মানিত অভিভাবক').isUnicode).toBe(true);
    expect(estimateSmsSegments('সম্মানিত অভিভাবক').segments).toBe(1);
    expect(estimateSmsSegments('ক'.repeat(71)).segments).toBe(2);
  });

  it('chunks phone arrays and formats call duration cleanly', () => {
    const items = Array.from({ length: 120 }, (_, i) => i);
    const batches = chunkArray(items, 50);
    expect(batches.map((b) => b.length)).toEqual([50, 50, 20]);
    expect(formatCallDuration(0)).toBe('00:00');
    expect(formatCallDuration(65)).toBe('01:05');
    expect(formatCallDuration(3661)).toBe('01:01:01');
  });

  it('builds valid deterministic attendance alert IDs and dedupe keys', () => {
    const id1 = buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_101', 'Present');
    const id2 = buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_101', 'Present');
    const idOut = buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_101', 'Present', true);
    const idLong = buildAttendanceAlertBroadcastId(
      'VERY_LONG_SCHOOL_IDENTIFIER_123456',
      '2026-12-20',
      'VERY_LONG_STUDENT_IDENTIFIER_ABCDEFGHIJKLMNOPQRSTUVWXYZ_9876543210',
      'Late'
    );

    expect(id1).toBe(id2);
    expect(id1.startsWith(ATTENDANCE_ALERT_BROADCAST_PREFIX)).toBe(true);
    expect(id1).not.toBe(idOut);
    expect(idOut.endsWith('_out')).toBe(true);
    expect(idLong.length).toBeLessThanOrEqual(128);
    expect(idLong).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);

    expect(getAttendanceAlertDedupKey('SCH001', '2026-12-20', 'std_101', 'Present')).not.toBe(
      getAttendanceAlertDedupKey('SCH001', '2026-12-20', 'std_101', 'Late')
    );
    expect(getAttendanceAlertDedupKey('SCH001', '2026-12-20', 'std_101', 'Present', false)).not.toBe(
      getAttendanceAlertDedupKey('SCH001', '2026-12-20', 'std_101', 'Present', true)
    );
  });

  it('filters fresh unplayed attendance alerts and classifies alert kind accurately', () => {
    const now = Date.parse('2026-12-20T09:00:00.000Z');
    const fresh = {
      id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_1', 'Present'),
      createdAt: '2026-12-20T08:58:00.000Z',
    };
    const stale = {
      id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_2', 'Absent'),
      createdAt: '2026-12-20T08:50:00.000Z',
    };
    const manualNotice = {
      id: 'bcast_12345_abc',
      createdAt: '2026-12-20T08:59:30.000Z',
    };

    expect(shouldAutoPlayAttendanceAlert(fresh, new Set(), now)).toBe(true);
    expect(shouldAutoPlayAttendanceAlert(fresh, new Set([fresh.id]), now)).toBe(false);
    expect(shouldAutoPlayAttendanceAlert(stale, new Set(), now)).toBe(false);
    expect(shouldAutoPlayAttendanceAlert(manualNotice, new Set(), now)).toBe(false);

    expect(
      buildAttendanceAlertKind({
        id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_1', 'Present'),
        title: buildAttendanceAlertTitle('Present'),
      })
    ).toBe('present');
    expect(
      buildAttendanceAlertKind({
        id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_1', 'Late'),
        title: buildAttendanceAlertTitle('Late'),
      })
    ).toBe('late');
    expect(
      buildAttendanceAlertKind({
        id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_1', 'Absent'),
        title: buildAttendanceAlertTitle('Absent'),
      })
    ).toBe('absent');
    expect(
      buildAttendanceAlertKind({
        id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_1', 'Excused'),
        title: buildAttendanceAlertTitle('Excused'),
      })
    ).toBe('excused');
    expect(
      buildAttendanceAlertKind({
        id: buildAttendanceAlertBroadcastId('SCH001', '2026-12-20', 'std_1', 'Present', true),
        title: buildAttendanceAlertTitle('Present', true),
      })
    ).toBe('checkout');

    const refDate = new Date('2026-12-20T10:00:00.000Z');
    expect(isTodayAttendanceDate('2026-12-20', refDate)).toBe(true);
    expect(isTodayAttendanceDate('2026-12-18', refDate)).toBe(false);
    expect(isStaffRole('gatekeeper')).toBe(true);
    expect(isStaffRole('teacher')).toBe(true);
    expect(isStaffRole('guardian')).toBe(false);
    expect(isStaffRole('student')).toBe(false);
  });

  it('builds voice broadcast IDs, excludes sender from self-ringing, and enforces freshness', () => {
    const voiceId = buildVoiceBroadcastId();
    const docId = buildVoiceBroadcastDocId(voiceId);
    expect(docId.startsWith(VOICE_BROADCAST_PREFIX)).toBe(true);
    expect(docId.length).toBeLessThanOrEqual(128);
    expect(docId).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(extractVoiceIdFromBroadcastId(docId)).toBe(voiceId);
    expect(extractVoiceIdFromBroadcastId('bcast_att_123')).toBeNull();
    expect(isVoiceBroadcast({ id: docId })).toBe(true);
    expect(isVoiceBroadcast({ id: 'bcast_123' })).toBe(false);
    expect(SCHOOL_INCOMING_CALL_TITLE_BN).toContain('স্কুল থেকে আপনাকে কল করা হয়েছে');

    const now = Date.parse('2026-12-20T09:00:00.000Z');
    const freshVoice = {
      id: docId,
      senderUid: 'uid_admin',
      createdAt: '2026-12-20T08:57:00.000Z',
    };
    const oldVoice = {
      id: docId,
      senderUid: 'uid_admin',
      createdAt: '2026-12-20T08:30:00.000Z',
    };

    expect(shouldAutoPlayVoiceBroadcast(freshVoice, 'uid_guardian', new Set(), now)).toBe(true);
    expect(shouldAutoPlayVoiceBroadcast(freshVoice, 'uid_admin', new Set(), now)).toBe(false);
    expect(shouldAutoPlayVoiceBroadcast(freshVoice, 'uid_guardian', new Set([docId]), now)).toBe(false);
    expect(shouldAutoPlayVoiceBroadcast(oldVoice, 'uid_guardian', new Set(), now)).toBe(false);
  });
});
