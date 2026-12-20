export type CommBroadcastAudience =
  | 'all_guardians'
  | 'class'
  | 'all_staff'
  | 'all_school'
  | 'selected'
  | 'all_schools';

export type CommBroadcastChannel = 'in_app' | 'sms_app' | 'whatsapp' | 'multi';

export interface CommBroadcastRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  audience: CommBroadcastAudience;
  targetClasses: string[];
  targetRecipientKeys: string[];
  title: string;
  message: string;
  channel: CommBroadcastChannel;
  recipientCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommVoiceBroadcastAudioRecord {
  id: string;
  schoolId: string;
  mimeType: string;
  audioDataUrl: string;
  durationSeconds: number;
  sizeBytes: number;
  createdByUid: string;
  createdAt: string;
}

export type CommThreadType = 'direct' | 'school_admin' | 'master_support';

export interface CommParticipantMeta {
  key: string;
  name: string;
  role: string;
  subLabel?: string;
  phone?: string;
  uid?: string;
}

export interface CommThreadRecord {
  id: string;
  schoolId: string;
  threadType: CommThreadType;
  participantKeys: string[];
  participantMeta: Record<string, CommParticipantMeta>;
  studentId?: string;
  staffId?: string;
  ownerUid: string;
  targetUid?: string;
  lastMessageText: string;
  lastSenderUid: string;
  lastSenderName: string;
  lastSenderRole: string;
  unreadByAdmin: boolean;
  unreadByCounterpart: boolean;
  unreadByMaster: boolean;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommMessageRecord {
  id: string;
  threadId: string;
  schoolId: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  text: string;
  createdAt: string;
}

export type CommCallType = 'audio' | 'video';
export type CommCallStatus = 'ringing' | 'accepted' | 'rejected' | 'ended' | 'missed' | 'busy';

export interface CommSdpPayload {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface CommCallRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  callType: CommCallType;
  status: CommCallStatus;
  callerUid: string;
  callerName: string;
  callerRole: string;
  callerKey: string;
  calleeKey: string;
  calleeUid?: string;
  calleeName: string;
  calleeRole: string;
  calleePhone?: string;
  answeredByUid?: string;
  answeredByName?: string;
  offer?: CommSdpPayload;
  answer?: CommSdpPayload;
  durationSeconds?: number;
  createdAt: string;
  updatedAt: string;
  endedAt?: string;
}

export interface CommIceCandidateRecord {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  senderUid: string;
  createdAt: string;
}

export interface CommContactItem {
  key: string;
  schoolId: string;
  schoolName?: string;
  name: string;
  subLabel?: string;
  role: string;
  category: 'guardian' | 'student' | 'teacher' | 'staff' | 'school_admin' | 'master_admin';
  phone?: string;
  guardianName?: string;
  uid?: string;
  studentId?: string;
  staffId?: string;
  className?: string;
  photoUrl?: string;
}
