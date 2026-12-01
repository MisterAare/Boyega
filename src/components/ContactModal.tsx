import { FormEvent, useEffect, useState } from 'react';
import { Check, Mail, Phone, Send, X } from 'lucide-react';
import { PROFILE } from '../data/towerData';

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

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111315]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-[#E2E4E0] rounded-xl shadow-2xl p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E8E9E5]">
          <div>
            <p className="text-xs text-[#5A6068]">{PROFILE.name} · Direct Contact</p>
            <h2
              id="contact-modal-title"
              className="font-display text-xl font-semibold text-[#111315] mt-0.5"
            >
              Get in Touch
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact form"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#E2E4E0] flex items-center justify-center text-[#111315] hover:bg-[#F7F7F5] lg:transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5A6068]">
          <a
            href={`mailto:${PROFILE.email}`}
            className="inline-flex items-center gap-1.5 hover:text-[#111315] lg:transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            {PROFILE.email}
          </a>
          <a
            href={`tel:${PROFILE.phone}`}
            className="inline-flex items-center gap-1.5 font-mono tabular-nums hover:text-[#111315] lg:transition-colors"
          >
            <Phone className="w-3.5 h-3.5" />
            {PROFILE.phone}
          </a>
        </div>

        {status === 'sent' ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#0284C7]/10 text-[#0284C7] flex items-center justify-center mx-auto">
              <Check className="w-5 h-5" />
            </div>
            <p className="font-display text-lg font-semibold text-[#111315]">
              Message ready for {name}
            </p>
            <p className="text-sm text-[#4B5158]">
              Reach me directly at{' '}
              <a
                href={`mailto:${PROFILE.email}`}
                className="text-[#0284C7] hover:underline font-medium"
              >
                {PROFILE.email}
              </a>{' '}
              or <span className="font-mono tabular-nums">{PROFILE.phone}</span>.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatus('idle');
                setName('');
                setEmail('');
                setMessage('');
                onClose();
              }}
              className="mt-2 px-4 py-2 text-sm font-medium text-white bg-[#111315] rounded-lg hover:bg-[#0284C7] lg:transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label htmlFor="modal-name" className="block text-xs font-medium text-[#111315] mb-1">
                Name
              </label>
              <input
                id="modal-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 text-sm border border-[#CFD2CB] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div>
              <label htmlFor="modal-email" className="block text-xs font-medium text-[#111315] mb-1">
                Email
              </label>
              <input
                id="modal-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3 py-2 text-sm border border-[#CFD2CB] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div>
              <label htmlFor="modal-topic" className="block text-xs font-medium text-[#111315] mb-1">
                Focus Area
              </label>
              <select
                id="modal-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CFD2CB] rounded-lg focus:outline-none focus:border-[#0284C7] bg-white"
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
              <label htmlFor="modal-msg" className="block text-xs font-medium text-[#111315] mb-1">
                Message
              </label>
              <textarea
                id="modal-msg"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Brief note..."
                className="w-full px-3 py-2 text-sm border border-[#CFD2CB] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            {status === 'error' && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#111315] rounded-lg hover:bg-[#0284C7] lg:transition-colors"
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
