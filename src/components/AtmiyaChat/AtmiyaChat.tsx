import React, { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { CONSENT_CHANGED_EVENT, getStoredCookieConsent } from '../../utils/cookies.ts';
import { useIsOverLightSection } from '../../utils/glassTheme.ts';
import './atmiya-chat.css';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const STORAGE_KEY = 'atmiya_chat_history_v1';
const NAMASTE_GREETING =
  "Namaste 🙏 Welcome to Atmiya Ayurveda! I'm Atmiya, your virtual Ayurveda assistant. How may I help you today?";
const FALLBACK_REPLY =
  "Sorry, I'm having trouble responding right now. You can message the Atmiya Ayurveda team on WhatsApp at +91 97693 65699: https://wa.me/919769365699";

const TOKEN_REGEX = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>"')]+|\*\*[^*]+\*\*)/g;

function renderTextWithLinks(text: string): React.ReactNode[] {
  const parts = text.split(TOKEN_REGEX);
  return parts.map((part, idx) => {
    const mdMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (mdMatch) {
      return (
        <a key={idx} href={mdMatch[2]} target="_blank" rel="noopener noreferrer">
          {mdMatch[1]}
        </a>
      );
    }
    if (/^https?:\/\//.test(part)) {
      const cleanUrl = part.replace(/[.,;:!?]+$/, '');
      const trailing = part.slice(cleanUrl.length);
      return (
        <React.Fragment key={idx}>
          <a href={cleanUrl} target="_blank" rel="noopener noreferrer">
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function loadInitialMessages(): ChatMessage[] {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChatMessage[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string',
        );
      }
    }
  } catch {
    // ignore storage errors
  }
  return [
    {
      id: 'greeting-0',
      role: 'assistant',
      content: NAMASTE_GREETING,
    },
  ];
}

export const AtmiyaChat: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(loadInitialMessages);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [hasConsentChoice, setHasConsentChoice] = useState(() =>
    typeof window !== 'undefined' ? Boolean(getStoredCookieConsent()) : true,
  );
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );

  const launcherOverLight = useIsOverLightSection(
    () => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      const isLg = w >= 1024;
      const y = isLg ? h - 38 : Math.max(80, h - 108);
      return [
        { x: 36, y },
        { x: Math.min(w - 20, 95), y },
        { x: Math.min(w - 20, 150), y },
      ];
    },
    [],
    true,
  );

  useEffect(() => {
    const syncConsent = () => setHasConsentChoice(Boolean(getStoredCookieConsent()));
    const syncSize = () => setIsMobileViewport(window.innerWidth < 1024);
    syncConsent();
    syncSize();
    window.addEventListener(CONSENT_CHANGED_EVENT, syncConsent);
    window.addEventListener('resize', syncSize);
    return () => {
      window.removeEventListener(CONSENT_CHANGED_EVENT, syncConsent);
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  const launcherRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      document.body.classList.add('atmiya-chat-open');
      wasOpenRef.current = true;
      window.requestAnimationFrame(() => {
        textareaRef.current?.focus();
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      });
    } else {
      document.body.classList.remove('atmiya-chat-open');
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        window.requestAnimationFrame(() => {
          launcherRef.current?.focus();
        });
      }
    }
    return () => {
      document.body.classList.remove('atmiya-chat-open');
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (sending) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const last = messages[messages.length - 1];
    const prev = messages[messages.length - 2];
    if (last?.role === 'assistant' && prev?.role === 'user' && messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      const questionEl = container.querySelector<HTMLElement>(`[data-msg-id="${prev.id}"]`);
      if (questionEl) {
        const targetTop = Math.max(0, questionEl.offsetTop - container.offsetTop - 12);
        container.scrollTo({ top: targetTop, behavior: 'smooth' });
        return;
      }
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSend = async () => {
    const trimmed = input.trim().slice(0, 512);
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { reply?: string };
      const replyText =
        typeof data.reply === 'string' && data.reply.trim()
          ? data.reply.trim()
          : FALLBACK_REPLY;
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, role: 'assistant', content: replyText },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, role: 'assistant', content: FALLBACK_REPLY },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div id="atmiya-chat-root">
      {!open && (!isMobileViewport || hasConsentChoice) && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Atmiya chat"
          data-ios-glass-chrome="1"
          className={`atmiya-launcher ios-glass ${
            launcherOverLight ? 'ios-glass--light is-over-light' : ''
          }`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm0 14H5.17L4 17.17V4h16v12Z" />
          </svg>
          <span>Ask Atmiya</span>
        </button>
      )}

      {open && (
        <section role="dialog" aria-label="Atmiya chat" className="atmiya-window" data-lenis-prevent>
          <header className="atmiya-header">
            <div>
              <h2 className="atmiya-title">Atmiya</h2>
              <p className="atmiya-subtitle">Atmiya Ayurveda Assistant</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="atmiya-close"
            >
              <X size={20} strokeWidth={2} />
            </button>
          </header>

          <div ref={messagesContainerRef} className="atmiya-messages" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                data-msg-id={msg.id}
                className={`atmiya-msg-row ${msg.role === 'user' ? 'is-user' : 'is-bot'}`}
              >
                <div className={msg.role === 'user' ? 'atmiya-msg-user' : 'atmiya-msg-bot'}>
                  {renderTextWithLinks(msg.content)}
                </div>
              </div>
            ))}

            {sending && (
              <div className="atmiya-msg-row is-bot" aria-label="Atmiya is typing">
                <div className="atmiya-msg-bot atmiya-typing">
                  <span className="atmiya-dot" />
                  <span className="atmiya-dot" />
                  <span className="atmiya-dot" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            className="atmiya-input"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, 512))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              maxLength={512}
              rows={1}
              placeholder="Type your message..."
              aria-label="Message Atmiya"
              className="atmiya-textarea"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="atmiya-send"
            >
              <Send size={16} strokeWidth={2} />
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
