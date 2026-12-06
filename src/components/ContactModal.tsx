import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Mail, Phone, Send, X } from 'lucide-react';
import { PROFILE } from '../data/villageData';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ContactModal({ isOpen, onClose }: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Business Intelligence & Dashboards');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'sent'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedBody, setCopiedBody] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172114]/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#FAFDF8] border border-[#D8E2D0] rounded-2xl shadow-2xl p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5ECE0]">
          <div>
            <p className="text-xs text-[#52604D]">{PROFILE.name} · Direct Contact</p>
            <h2
              id="contact-modal-title"
              className="font-display text-xl font-semibold text-[#172114] mt-0.5"
            >
              Get in Touch
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact form"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full border border-[#DCE5D5] flex items-center justify-center text-[#172114] hover:bg-[#EFF5EA] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#52604D]">
          <a
            href={`mailto:${PROFILE.email}`}
            className="inline-flex items-center gap-1.5 hover:text-[#172114] transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-[#2F6B2D]" />
            {PROFILE.email}
          </a>
          <a
            href={`tel:${PROFILE.phone}`}
            className="inline-flex items-center gap-1.5 font-mono tabular-nums hover:text-[#172114] transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-[#2F6B2D]" />
            {PROFILE.phone}
          </a>
        </div>

        {status === 'sent' ? (
          <div className="py-7 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#2F6B2D]/12 text-[#2F6B2D] flex items-center justify-center mx-auto">
              <Check className="w-5 h-5" />
            </div>
            <p className="font-display text-lg font-semibold text-[#172114]">
              Email draft opened for {name}
            </p>
            <p className="text-sm text-[#354430]">
              If your mail client did not open automatically, copy the note or email{' '}
              <a
                href={mailtoHref}
                className="text-[#2F6B2D] hover:underline font-medium"
              >
                {PROFILE.email}
              </a>
              .
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs sm:text-sm font-medium text-[#172114] bg-[#EFF5EA] border border-[#D4E1CC] rounded-xl hover:bg-[#E2EDD9] transition-colors"
              >
                {copiedBody ? <Check className="w-3.5 h-3.5 text-[#2F6B2D]" /> : <Copy className="w-3.5 h-3.5" />}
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
                className="px-4 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-[#172114] rounded-xl hover:bg-[#2F6B2D] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label htmlFor="modal-name" className="block text-xs font-medium text-[#172114] mb-1">
                Name
              </label>
              <input
                id="modal-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 text-sm bg-white border border-[#CFD9C7] rounded-xl focus:outline-none focus:border-[#2F6B2D]"
              />
            </div>

            <div>
              <label htmlFor="modal-email" className="block text-xs font-medium text-[#172114] mb-1">
                Email
              </label>
              <input
                id="modal-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3 py-2 text-sm bg-white border border-[#CFD9C7] rounded-xl focus:outline-none focus:border-[#2F6B2D]"
              />
            </div>

            <div>
              <label htmlFor="modal-topic" className="block text-xs font-medium text-[#172114] mb-1">
                Focus Area
              </label>
              <select
                id="modal-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CFD9C7] rounded-xl focus:outline-none focus:border-[#2F6B2D]"
              >
                <option value="Business Intelligence & Dashboards">
                  Business Intelligence & Dashboards
                </option>
                <option value="Data Science & Forecasting">Data Science & Forecasting</option>
                <option value="Data & Product Analytics">Data & Product Analytics</option>
                <option value="Market Intelligence & Pricing">
                  Market Intelligence & Pricing
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="modal-msg" className="block text-xs font-medium text-[#172114] mb-1">
                Message
              </label>
              <textarea
                id="modal-msg"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Brief note..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#CFD9C7] rounded-xl focus:outline-none focus:border-[#2F6B2D]"
              />
            </div>

            {status === 'error' && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#172114] rounded-xl hover:bg-[#2F6B2D] transition-colors"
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
