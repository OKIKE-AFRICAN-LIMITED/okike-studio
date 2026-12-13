"use client";

import { useState } from "react";
import { X, Send, Loader2, CheckCircle2, AlertCircle, Mail } from "lucide-react";

interface EmailComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientEmail: string;
  recipientName: string;
  defaultSubject?: string;
}

const QUICK_TEMPLATES = [
  {
    label: "Discovery Call",
    subject: "OKIKE Studio // Let's schedule your discovery call",
    body: "Thank you for sharing your project brief with OKIKE Studio. We've reviewed your scope and would love to hop on a quick 20-minute discovery call to align on goals, timeline, and final pricing.\n\nReply with two times that work best for you this week.",
  },
  {
    label: "Proposal Ready",
    subject: "OKIKE Studio // Your project proposal is ready",
    body: "We've prepared your tailored sprint plan and quote based on the brief you submitted.\n\nYou can log in to your Client Portal anytime at https://studio.okikeenterprises.com/portal to review updates, or reply directly here with any questions.",
  },
  {
    label: "Quick Follow-Up",
    subject: "OKIKE Studio // Following up on your project brief",
    body: "Checking in on the project brief you submitted with us. Let us know if you'd like to adjust the scope, timeline, or review next steps to kick off.",
  },
];

export function EmailComposerModal({
  isOpen,
  onClose,
  recipientEmail,
  recipientName,
  defaultSubject = "OKIKE Studio // Regarding Your Project Inquiry",
}: EmailComposerModalProps) {
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!subject.trim() || !message.trim()) {
      setError("Please enter both a subject and message.");
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/admin/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: recipientEmail,
          clientName: recipientName,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not send email.");
      }

      setSent(true);
      setTimeout(() => {
        setSent(false);
        setMessage("");
        onClose();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send email.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-xl border border-ink/20 bg-surface p-6 sm:p-8 shadow-2xl font-sans">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close email composer"
          className="absolute top-5 right-5 p-2 text-muted hover:bg-paper hover:text-ink transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {sent ? (
          <div className="py-12 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime text-ink">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold uppercase tracking-tight text-ink">
              Email Dispatched
            </h3>
            <p className="text-xs text-muted">
              Sent from OKIKE Studio directly to <strong>{recipientEmail}</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-lime text-ink text-[10px] font-extrabold uppercase px-2 py-0.5 tracking-wider inline-flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Studio Mail
                </span>
                <span className="text-[11px] font-mono text-muted">
                  From: studio@okikeenterprises.com
                </span>
              </div>
              <h2 className="mt-2 text-lg font-extrabold uppercase tracking-tight text-ink">
                Email {recipientName}
              </h2>
              <p className="text-xs text-muted font-mono">To: {recipientEmail}</p>
            </div>

            {/* Quick Templates */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Quick Templates:
              </span>
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setSubject(tpl.subject);
                    setMessage(tpl.body);
                  }}
                  className="border border-ink/20 bg-paper px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink hover:bg-ink hover:text-white transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="flex items-center gap-2 border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="admin-email-subject" className="block text-[11px] font-extrabold uppercase tracking-wider text-ink">
                Subject
              </label>
              <input
                id="admin-email-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-ink/25 bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-email-body" className="block text-[11px] font-extrabold uppercase tracking-wider text-ink">
                Message
              </label>
              <textarea
                id="admin-email-body"
                rows={6}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your reply to the client..."
                className="w-full border border-ink/25 bg-paper p-3 text-xs leading-relaxed text-ink outline-none focus:border-ink resize-y"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-ink/10 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-2 bg-ink text-white hover:bg-lime hover:text-ink px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Send from OKIKE Studio</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
