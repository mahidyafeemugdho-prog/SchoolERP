import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, Trash2, Volume2, Loader2, AlertCircle } from 'lucide-react';
import {
  MAX_VOICE_AUDIO_BYTES,
  MAX_VOICE_RECORD_SECONDS,
  formatCallDuration,
} from '../../utils/communicationServiceHelpers';
import { fetchCommVoiceAudio } from '../../services/communicationService';

export interface RecordedVoicePayload {
  audioDataUrl: string;
  mimeType: string;
  durationSeconds: number;
  sizeBytes: number;
}

interface VoiceBroadcastRecorderProps {
  value: RecordedVoicePayload | null;
  onChange: (payload: RecordedVoicePayload | null) => void;
  disabled?: boolean;
}

function pickSupportedAudioMime(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {}
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read audio'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read audio'));
    reader.readAsDataURL(blob);
  });
}

function formatKb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const VoiceBroadcastRecorder: React.FC<VoiceBroadcastRecorderProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startMsRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupRecordingResources = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecordingResources();
    };
  }, []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        'এই ব্রাউজারে সরাসরি মাইক রেকর্ডিং সাপোর্ট করে না। অনুগ্রহ করে নিচ থেকে ছোট অডিও ফাইল আপলোড করুন।'
      );
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('এই ব্রাউজারে অডিও রেকর্ডার পাওয়া যায়নি। একটি ছোট অডিও ফাইল আপলোড করুন।');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedAudioMime();
      const options: MediaRecorderOptions = mimeType
        ? { mimeType, audioBitsPerSecond: 16000 }
        : { audioBitsPerSecond: 16000 };

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recorderRef.current = recorder;
      startMsRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          chunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        const elapsed = Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000));
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        cleanupRecordingResources();
        setIsRecording(false);

        if (blob.size < 200) {
          setErrorMsg('কোনো পরিষ্কার ভয়েস রেকর্ড হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
          return;
        }
        if (blob.size > MAX_VOICE_AUDIO_BYTES) {
          setErrorMsg(
            `রেকর্ডিংটি বড় হয়ে গেছে (${formatKb(blob.size)})। সর্বোচ্চ ৪৫০ KB / ${MAX_VOICE_RECORD_SECONDS} সেকেন্ড রেকর্ড করুন।`
          );
          return;
        }
        try {
          const dataUrl = await blobToDataUrl(blob);
          onChange({
            audioDataUrl: dataUrl,
            mimeType: finalMime,
            durationSeconds: Math.min(MAX_VOICE_RECORD_SECONDS, elapsed),
            sizeBytes: blob.size,
          });
        } catch {
          setErrorMsg('অডিও প্রসেস করা যায়নি। আবার চেষ্টা করুন।');
        }
      };

      recorder.start(250);
      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startMsRef.current) / 1000);
        setRecordSeconds(sec);
        if (sec >= MAX_VOICE_RECORD_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err: any) {
      cleanupRecordingResources();
      setIsRecording(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setErrorMsg('ভয়েস রেকর্ড করতে ব্রাউজারে মাইক্রোফোন পারমিশন Allow করুন।');
      } else {
        setErrorMsg('মাইক্রোফোন চালু করা যায়নি। ডিভাইসের মাইক চেক করুন অথবা অডিও ফাইল আপলোড করুন।');
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
      setErrorMsg('অনুগ্রহ করে শুধুমাত্র অডিও ফাইল (MP3, M4A, WebM, OGG) নির্বাচন করুন।');
      return;
    }
    if (file.size > MAX_VOICE_AUDIO_BYTES) {
      setErrorMsg(
        `অডিও ফাইলটি বড় (${formatKb(file.size)})। সর্বোচ্চ ৪৫০ KB সাইজের ছোট ভয়েস ফাইল দিন।`
      );
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      let durationSeconds = 10;
      try {
        const probe = new Audio(dataUrl);
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 1500);
          probe.onloadedmetadata = () => {
            clearTimeout(timer);
            if (Number.isFinite(probe.duration) && probe.duration > 0) {
              durationSeconds = Math.round(probe.duration);
            }
            resolve();
          };
          probe.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      } catch {}

      onChange({
        audioDataUrl: dataUrl,
        mimeType: file.type,
        durationSeconds: Math.max(1, durationSeconds),
        sizeBytes: file.size,
      });
    } catch {
      setErrorMsg('অডিও ফাইল পড়া যায়নি। আবার চেষ্টা করুন।');
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-black text-emerald-900">
            ভয়েস রেকর্ড করুন (সর্বোচ্চ {MAX_VOICE_RECORD_SECONDS} সেকেন্ড)
          </div>
          <p className="text-[11px] text-emerald-800/80">
            একবার রেকর্ড করে পাঠালে সবার ফোনে &ldquo;স্কুল থেকে আপনাকে কল করা হয়েছে&rdquo; টোনে রিং যাবে।
          </p>
        </div>
        {isRecording && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-black animate-pulse">
            <span className="w-2 h-2 rounded-full bg-white" />
            <span>
              রেকর্ড হচ্ছে {formatCallDuration(recordSeconds)} / {formatCallDuration(MAX_VOICE_RECORD_SECONDS)}
            </span>
          </span>
        )}
      </div>

      {!value ? (
        <div className="flex flex-wrap items-center gap-2.5">
          {isRecording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="flex-1 min-w-[170px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-sm cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>রেকর্ডিং শেষ করুন</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => void startRecording()}
              className="flex-1 min-w-[170px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-sm cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>মাইক দিয়ে ভয়েস রেকর্ড করুন</span>
            </button>
          )}

          {!isRecording && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl bg-white hover:bg-slate-50 border border-emerald-300 text-emerald-800 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>অডিও ফাইল দিন</span>
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-emerald-200 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
              <Volume2 className="w-4 h-4" />
              <span>
                রেকর্ড প্রস্তুত ({formatCallDuration(value.durationSeconds)} • {formatKb(value.sizeBytes)})
              </span>
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-[11px] font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>মুছে নতুন করুন</span>
            </button>
          </div>
          <audio src={value.audioDataUrl} controls className="w-full h-10" />
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-1.5 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};

interface InlineVoiceBroadcastPlayerProps {
  schoolId: string;
  voiceId: string;
}

export const InlineVoiceBroadcastPlayer: React.FC<InlineVoiceBroadcastPlayerProps> = ({
  schoolId,
  voiceId,
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoad = async () => {
    setLoading(true);
    setError(null);
    const data = await fetchCommVoiceAudio(schoolId, voiceId);
    setLoading(false);
    if (!data?.audioDataUrl) {
      setError('ভয়েস অডিওটি পাওয়া যায়নি (হয়তো মুছে ফেলা হয়েছে)।');
      return;
    }
    setAudioUrl(data.audioDataUrl);
    setDurationSec(data.durationSeconds || 0);
  };

  if (audioUrl) {
    return (
      <div className="mt-2 rounded-xl bg-white border border-emerald-200 p-2.5 space-y-1.5">
        <div className="text-[10px] font-bold text-emerald-700 flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5" />
          <span>স্কুলের ভয়েস কল মেসেজ {durationSec ? `(${formatCallDuration(durationSec)})` : ''}</span>
        </div>
        <audio src={audioUrl} autoPlay controls className="w-full h-9" />
      </div>
    );
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleLoad()}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
        <span>{loading ? 'ভয়েস লোড হচ্ছে...' : 'ভয়েস কল শুনুন'}</span>
      </button>
      {error && <p className="text-[11px] text-rose-600 mt-1">{error}</p>}
    </div>
  );
};
