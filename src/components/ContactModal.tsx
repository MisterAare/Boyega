import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Mail, Phone, Send, X } from 'lucide-react';
import { PROFILE } from '../data/villageData';
import { EraTheme } from '../utils/townTheme';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: EraTheme;
  initialTopic?: string;
  initialMessage?: string;
}

export function ContactModal({
  isOpen,
  onClose,
  theme,
  initialTopic,
  initialMessage,
}: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(initialTopic || 'Business Intelligence & Dashboards');
  const [message, setMessage] = useState(initialMessage || '');
  const [status, setStatus] = useState<'idle' | 'error' | 'sent'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedBody, setCopiedBody] = useState(false);
  const [copiedChannel, setCopiedChannel] = useState<'email' | 'phone' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTopic) setTopic(initialTopic);
    if (initialMessage) setMessage(initialMessage);
    setStatus('idle');
    setErrorMsg('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, initialTopic, initialMessage]);

  if (!isOpen) return null;

  const formattedBody = `Hi Aare,\n\nMy name is ${name.trim()} (${email.trim()}).\nTopic: ${topic}\n\n${message.trim()}`;
  const mailtoHref = `mailto:${PROFILE.email}?subject=${encodeURIComponent(
    `${topic} — Inquiry from ${name.trim() || 'Portfolio Visitor'}`,
  )}&body=${encodeURIComponent(formattedBody)}`;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus('error');
      setErrorMsg('Please fill out your name, email, and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus('error');
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setStatus('sent');
    setErrorMsg('');
    window.location.href = mailtoHref;
  };

  const handleCopyMessage = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(formattedBody).catch(() => {});
    }
    setCopiedBody(true);
    setTimeout(() => setCopiedBody(false), 1800);
  };

  const handleCopyChannel = (type: 'email' | 'phone', val: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
    }
    setCopiedChannel(type);
    setTimeout(() => setCopiedChannel(null), 1600);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md max-h-[92dvh] overflow-y-auto drawer-scroll ${theme.surfaceBg} border-t sm:border ${theme.border} rounded-t-2xl sm:rounded-2xl shadow-xl px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden [@media(max-height:500px)]:hidden flex justify-center pb-2.5">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        <div className={`flex items-start justify-between gap-4 pb-3.5 border-b ${theme.border}`}>
          <div className="min-w-0">
            <p className={`text-xs ${theme.mutedInk} truncate`}>
              {PROFILE.name} · Direct Contact
            </p>
            <h2
              id="contact-modal-title"
              className={`font-display text-xl font-semibold ${theme.ink} mt-0.5`}
            >
              Get in Touch
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact form"
            className={`w-11 h-11 sm:w-10 sm:h-10 rounded-lg border ${theme.border} flex items-center justify-center ${theme.ink} ${theme.softHover} transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Direct Contact Chips with instant Copy */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className={`flex items-center justify-between gap-2 rounded-xl ${theme.panelBg} border ${theme.border} px-3 py-2 min-w-0`}>
            <a
              href={`mailto:${PROFILE.email}`}
              className={`inline-flex items-center gap-1.5 ${theme.ink} hover:underline truncate min-w-0`}
            >
              <Mail className={`w-3.5 h-3.5 ${theme.accentText} shrink-0`} />
              <span className="truncate">{PROFILE.email}</span>
            </a>
            <button
              type="button"
              onClick={() => handleCopyChannel('email', PROFILE.email)}
              aria-label="Copy email address"
              className={`p-2 sm:p-1.5 rounded ${theme.softHover} ${theme.mutedInk} shrink-0`}
            >
              {copiedChannel === 'email' ? (
                <Check className={`w-3.5 h-3.5 ${theme.accentText}`} />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className={`flex items-center justify-between gap-2 rounded-xl ${theme.panelBg} border ${theme.border} px-3 py-2 min-w-0`}>
            <a
              href={`tel:${PROFILE.phone}`}
              className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${theme.ink} hover:underline truncate min-w-0`}
            >
              <Phone className={`w-3.5 h-3.5 ${theme.accentText} shrink-0`} />
              <span className="truncate">{PROFILE.phone}</span>
            </a>
            <button
              type="button"
              onClick={() => handleCopyChannel('phone', PROFILE.phone)}
              aria-label="Copy phone number"
              className={`p-2 sm:p-1.5 rounded ${theme.softHover} ${theme.mutedInk} shrink-0`}
            >
              {copiedChannel === 'phone' ? (
                <Check className={`w-3.5 h-3.5 ${theme.accentText}`} />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {status === 'sent' ? (
          <div className="py-7 text-center space-y-3">
            <div className={`w-10 h-10 rounded-xl ${theme.softBg} ${theme.accentText} flex items-center justify-center mx-auto`}>
              <Check className="w-5 h-5" />
            </div>
            <p className={`font-display text-lg font-semibold ${theme.ink}`}>
              Email draft opened for {name}
            </p>
            <p className={`text-sm ${theme.mutedInk}`}>
              If your mail client did not open automatically, copy the note or email{' '}
              <a href={mailtoHref} className={`${theme.accentText} hover:underline font-medium`}>
                {PROFILE.email}
              </a>
              .
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyMessage}
                className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs sm:text-sm font-medium ${theme.ink} ${theme.softBg} border ${theme.border} rounded-xl ${theme.softHover} transition-colors`}
              >
                {copiedBody ? <Check className={`w-3.5 h-3.5 ${theme.accentText}`} /> : <Copy className="w-3.5 h-3.5" />}
                {copiedBody ? 'Copied' : 'Copy Message'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus('idle');
                  setName('');
                  setEmail('');
                  setMessage('');
                  onClose();
                }}
                className={`px-4 min-h-[40px] text-xs sm:text-sm font-medium text-white ${theme.accentBg} ${theme.accentHoverBg} rounded-xl transition-colors`}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label htmlFor="modal-name" className={`block text-xs font-medium ${theme.ink} mb-1`}>
                Name
              </label>
              <input
                id="modal-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (status === 'error') setStatus('idle');
                }}
                placeholder="Your name"
                className={`w-full px-3 py-2 text-base sm:text-sm ${theme.panelBg} border ${theme.border} rounded-xl ${theme.ink} focus:outline-none focus:ring-2 ${theme.ringFocus}`}
              />
            </div>

            <div>
              <label htmlFor="modal-email" className={`block text-xs font-medium ${theme.ink} mb-1`}>
                Email
              </label>
              <input
                id="modal-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status === 'error') setStatus('idle');
                }}
                placeholder="you@company.com"
                className={`w-full px-3 py-2 text-base sm:text-sm ${theme.panelBg} border ${theme.border} rounded-xl ${theme.ink} focus:outline-none focus:ring-2 ${theme.ringFocus}`}
              />
            </div>

            <div>
              <label htmlFor="modal-topic" className={`block text-xs font-medium ${theme.ink} mb-1`}>
                Focus Area
              </label>
              <select
                id="modal-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className={`w-full px-3 py-2 text-base sm:text-sm ${theme.panelBg} border ${theme.border} rounded-xl ${theme.ink} focus:outline-none focus:ring-2 ${theme.ringFocus}`}
              >
                <option value="Business Intelligence & Dashboards">
                  Business Intelligence &amp; Dashboards
                </option>
                <option value="Data Science & Forecasting">Data Science &amp; Forecasting</option>
                <option value="Data & Product Analytics">Data &amp; Product Analytics</option>
                <option value="Market Intelligence & Pricing">
                  Market Intelligence &amp; Pricing
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="modal-msg" className={`block text-xs font-medium ${theme.ink} mb-1`}>
                Message
              </label>
              <textarea
                id="modal-msg"
                rows={3}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (status === 'error') setStatus('idle');
                }}
                placeholder="Brief note..."
                className={`w-full px-3 py-2 text-base sm:text-sm ${theme.panelBg} border ${theme.border} rounded-xl ${theme.ink} focus:outline-none focus:ring-2 ${theme.ringFocus}`}
              />
            </div>

            {status === 'error' && (
              <p className="text-xs text-red-600 font-medium" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className={`w-full inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-sm font-medium text-white ${theme.accentBg} ${theme.accentHoverBg} rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 ${theme.ringFocus}`}
            >
              <Send className="w-4 h-4" />
              Send Message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
