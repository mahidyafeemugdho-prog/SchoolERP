import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  CommunicationRecipient,
  normalizePhoneNumber,
  recordCommDispatch,
  toBulkSmsHref,
  toSmsHref,
  toTelHref,
  toWhatsAppHref,
} from '../../utils/communicationHelper';

interface QuickCommButtonsProps {
  phone?: string | null;
  recipientName?: string;
  message?: string;
  contextLabel?: string;
  compact?: boolean;
  onDispatched?: (channel: 'call' | 'sms' | 'whatsapp') => void;
}

export const QuickCommButtons: React.FC<QuickCommButtonsProps> = ({
  phone,
  recipientName = 'Recipient',
  message = '',
  contextLabel = 'Communication',
  compact = false,
  onDispatched,
}) => {
  const { language } = useLanguage();
  const telHref = toTelHref(phone);
  const smsHref = toSmsHref(phone, message);
  const waHref = toWhatsAppHref(phone, message);

  if (!telHref) {
    return (
      <span className="text-[10px] text-slate-400 whitespace-nowrap">
        {language === 'bn' ? 'নম্বর নেই' : 'No Phone'}
      </span>
    );
  }

  const padClass = compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs';

  const track = (channel: 'call' | 'sms' | 'whatsapp') => {
    recordCommDispatch({
      recipientName,
      phone: phone || '',
      channel,
      context: contextLabel,
    });
    onDispatched?.(channel);
  };

  return (
    <div className="inline-flex items-center gap-1 shrink-0 print:hidden">
      <a
        href={telHref}
        onClick={() => track('call')}
        className={`inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition-colors whitespace-nowrap shrink-0 ${padClass}`}
        title={language === 'bn' ? `কল করুন: ${phone}` : `Call ${phone}`}
      >
        <Phone className="w-3 h-3 shrink-0" />
        {!compact && <span>{language === 'bn' ? 'কল' : 'Call'}</span>}
      </a>
      <a
        href={smsHref}
        onClick={() => track('sms')}
        className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition-colors whitespace-nowrap shrink-0 ${padClass}`}
        title={language === 'bn' ? `SMS পাঠান: ${phone}` : `Send SMS to ${phone}`}
      >
        <MessageSquare className="w-3 h-3 shrink-0" />
        {!compact && <span>SMS</span>}
      </a>
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track('whatsapp')}
        className={`inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold transition-colors whitespace-nowrap shrink-0 ${padClass}`}
        title={language === 'bn' ? `WhatsApp পাঠান: ${phone}` : `WhatsApp ${phone}`}
      >
        <MessageCircle className="w-3 h-3 shrink-0" />
        {!compact && <span>WhatsApp</span>}
      </a>
    </div>
  );
};

export interface CommFilterTab {
  id: string;
  label: string;
}

interface CommunicationDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  recipients: CommunicationRecipient[];
  defaultMessage: string;
  contextLabel: string;
  filterTabs?: CommFilterTab[];
  initialFilter?: string;
}

export const CommunicationDispatchModal: React.FC<CommunicationDispatchModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  recipients,
  defaultMessage,
  contextLabel,
  filterTabs,
  initialFilter = 'all',
}) => {
  const { language, toBnNumber } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialFilter);
  const [messageMode, setMessageMode] = useState<'personalized' | 'custom'>('personalized');
  const [customMessage, setCustomMessage] = useState(defaultMessage);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(recipients.map((r) => r.id)));
  const [dispatchedMap, setDispatchedMap] = useState<Record<string, ('call' | 'sms' | 'whatsapp')[]>>({});
  const [copiedBanner, setCopiedBanner] = useState<string>('');
  const [quickPhone, setQuickPhone] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setActiveFilter(initialFilter);
      setCustomMessage(defaultMessage);
      setMessageMode('personalized');
      setSelectedIds(new Set(recipients.map((r) => r.id)));
      setSearchTerm('');
      setCopiedBanner('');
      setDispatchedMap({});
    }
  }, [isOpen, initialFilter, defaultMessage, recipients]);

  const filteredRecipients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return recipients.filter((r) => {
      if (activeFilter !== 'all' && r.category !== activeFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.subLabel || '').toLowerCase().includes(q) ||
        (r.guardianName || '').toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q)
      );
    });
  }, [recipients, activeFilter, searchTerm]);

  const selectedFiltered = useMemo(
    () => filteredRecipients.filter((r) => selectedIds.has(r.id)),
    [filteredRecipients, selectedIds]
  );

  const bulkSmsHref = useMemo(() => {
    const phones = selectedFiltered.map((r) => r.phone);
    return toBulkSmsHref(phones, customMessage);
  }, [selectedFiltered, customMessage]);

  if (!isOpen) return null;

  const allFilteredSelected =
    filteredRecipients.length > 0 && filteredRecipients.every((r) => selectedIds.has(r.id));

  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (allFilteredSelected) {
      filteredRecipients.forEach((r) => next.delete(r.id));
    } else {
      filteredRecipients.forEach((r) => next.add(r.id));
    }
    setSelectedIds(next);
  };

  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const copyText = async (text: string, bannerMsg: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedBanner(bannerMsg);
        setTimeout(() => setCopiedBanner(''), 2500);
      }
    } catch {}
  };

  const handleTrackChannel = (id: string, channel: 'call' | 'sms' | 'whatsapp') => {
    setDispatchedMap((prev) => {
      const existing = prev[id] || [];
      if (existing.includes(channel)) return prev;
      return { ...prev, [id]: [...existing, channel] };
    });
  };

  const quickNormalized = normalizePhoneNumber(quickPhone);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs overflow-y-auto print:hidden"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Message Composer & Bulk Tools */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-white">
                <button
                  type="button"
                  onClick={() => setMessageMode('personalized')}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    messageMode === 'personalized'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {language === 'bn' ? 'প্রাপক অনুযায়ী বার্তা (Auto)' : 'Auto Personalized'}
                </button>
                <button
                  type="button"
                  onClick={() => setMessageMode('custom')}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    messageMode === 'custom'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {language === 'bn' ? 'কাস্টম বার্তা লিখুন' : 'Edit Custom Message'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      customMessage,
                      language === 'bn' ? 'বার্তা কপি করা হয়েছে' : 'Message copied'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'বার্তা কপি' : 'Copy Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      selectedFiltered.map((r) => normalizePhoneNumber(r.phone)).filter(Boolean).join(', '),
                      language === 'bn'
                        ? `${toBnNumber(selectedFiltered.length)}টি নম্বর কপি হয়েছে`
                        : `${selectedFiltered.length} numbers copied`
                    )
                  }
                  disabled={selectedFiltered.length === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {language === 'bn'
                      ? `নম্বর কপি (${toBnNumber(selectedFiltered.length)})`
                      : `Copy Numbers (${selectedFiltered.length})`}
                  </span>
                </button>
                {bulkSmsHref && (
                  <a
                    href={bulkSmsHref}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-2xs whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {language === 'bn'
                        ? `গ্রুপ SMS (${toBnNumber(selectedFiltered.length)})`
                        : `Group SMS (${selectedFiltered.length})`}
                    </span>
                  </a>
                )}
              </div>
            </div>

            {copiedBanner && (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>{copiedBanner}</span>
              </div>
            )}

            <textarea
              rows={3}
              value={customMessage}
              onChange={(e) => {
                setCustomMessage(e.target.value);
                if (messageMode === 'personalized') setMessageMode('custom');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={
                language === 'bn'
                  ? 'এখানে SMS বা WhatsApp-এর বার্তা লিখুন...'
                  : 'Write or customize your SMS / WhatsApp message...'
              }
            />

            {/* Direct Custom Number Dial / SMS / WhatsApp */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                  {language === 'bn' ? 'যেকোনো নম্বরে সরাসরি:' : 'Direct Number:'}
                </span>
                <input
                  type="tel"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="flex-1 max-w-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono text-xs tabular-nums"
                />
              </div>
              {quickNormalized && (
                <QuickCommButtons
                  phone={quickPhone}
                  recipientName="Direct Number"
                  message={customMessage}
                  contextLabel={contextLabel}
                />
              )}
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs && filterTabs.length > 0 && (
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {filterTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`px-3 py-1 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={toggleSelectAll}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 whitespace-nowrap shrink-0"
              >
                {allFilteredSelected
                  ? language === 'bn'
                    ? 'সব আনসিলেক্ট'
                    : 'Deselect All'
                  : language === 'bn'
                  ? 'সব সিলেক্ট করুন'
                  : 'Select All'}
              </button>
            </div>

            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  language === 'bn' ? 'নাম, রোল বা ফোন নম্বর খুঁজুন...' : 'Search name, roll, or phone...'
                }
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          {/* Recipients List */}
          <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
            {filteredRecipients.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                {language === 'bn'
                  ? 'এই তালিকায় বৈধ মোবাইল নম্বরসহ কোনো প্রাপক পাওয়া যায়নি।'
                  : 'No recipients with valid phone numbers found.'}
              </div>
            ) : (
              filteredRecipients.map((r) => {
                const activeMsg = messageMode === 'personalized' ? r.message || customMessage : customMessage;
                const sentChannels = dispatchedMap[r.id] || [];
                return (
                  <div
                    key={r.id}
                    className="p-3 bg-white hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleOne(r.id)}
                        className="w-4 h-4 mt-0.5 rounded text-blue-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-bold text-slate-900 truncate">{r.name}</span>
                          {r.subLabel && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-slate-500 font-medium">{r.subLabel}</span>
                            </>
                          )}
                          {sentChannels.length > 0 && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-emerald-700 font-semibold">
                                {language === 'bn' ? 'পাঠানো হয়েছে:' : 'Sent:'}{' '}
                                {sentChannels.join(', ').toUpperCase()}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span className="font-mono font-semibold text-blue-700 tabular-nums">
                            {r.phone}
                          </span>
                          {r.guardianName && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span>{r.guardianName}</span>
                            </>
                          )}
                        </div>
                        {messageMode === 'personalized' && r.message && (
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{r.message}</p>
                        )}
                      </div>
                    </div>

                    <QuickCommButtons
                      phone={r.phone}
                      recipientName={r.name}
                      message={activeMsg}
                      contextLabel={contextLabel}
                      onDispatched={(channel) => handleTrackChannel(r.id, channel)}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-500 tabular-nums">
            {language === 'bn'
              ? `মোট প্রাপক: ${toBnNumber(filteredRecipients.length)} জন · নির্বাচিত: ${toBnNumber(selectedFiltered.length)} জন`
              : `Total: ${filteredRecipients.length} · Selected: ${selectedFiltered.length}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold whitespace-nowrap shrink-0"
          >
            {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
