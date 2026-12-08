import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelProps, SelectableValue } from '@grafana/data';
import { Button, Input, Select } from '@grafana/ui';
import { getBackendSrv, config } from '@grafana/runtime';
import robotIcon from '../img/opening_icon.png';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const currentUser = config.bootData.user;
const userName = currentUser.name || currentUser.login || 'User';

// --- Types ---
interface Options {
  apiUrl: string;
  method?: string;
  tenantId?: string;
  apiKey?: string;
  customHeaders?: string;
  applications?: string[];
}

interface ChatHistoryItem {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
}

interface ChatMessage {
  id: string;
  text: string;
  json?: any;
  time: string;
  isUser?: boolean;
  isStreaming?: boolean;
  isComplete?: boolean;
  vote?: 'like' | 'dislike' | null;
  isError?: boolean;
}

interface StarterQuestion {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  prompt: string;
}

const DEFAULT_APPLICATIONS = [
  'DocFind',
  'DocumentInquiryv1',
  'MBUEdifecsEncounters',
  'MBUProFax',
  'MBUSPlunkDashboard',
];

const STARTER_QUESTIONS: StarterQuestion[] = [
  {
    id: 'critical-alerts',
    icon: '🚨',
    title: 'Critical Alerts',
    subtitle: 'Active P1/P2 alerts and affected components',
    prompt: 'Show active P1/P2 critical alerts and affected components',
  },
  {
    id: 'infra-health',
    icon: '🫀',
    title: 'Infrastructure Health',
    subtitle: 'Overall compute and platform health',
    prompt: 'Check overall compute and platform infrastructure health',
  },
  {
    id: 'pod-health',
    icon: '🔄',
    title: 'Pod Health & Restarts',
    subtitle: 'Unhealthy pods and recent restarts',
    prompt: 'List unhealthy pods and recent container restarts',
  },
  {
    id: 'perf-latency',
    icon: '📈',
    title: 'Performance & Latency',
    subtitle: 'Response time, errors and traffic',
    prompt: 'Analyze response time latency, error rate, and request traffic',
  },
  {
    id: 'recent-errors',
    icon: '📋',
    title: 'Recent Errors',
    subtitle: 'Top errors and exceptions',
    prompt: 'Show top recent errors and stack exceptions from logs',
  },
  {
    id: 'slow-txns',
    icon: '🔍',
    title: 'Slow / Failed Transactions',
    subtitle: 'Trace latency and failed requests',
    prompt: 'Investigate slow traces and failed transactions',
  },
];

// --- Component: Typing Animation ---
const TypingText: React.FC<{
  text?: string;
  speed?: number;
  shouldAnimate?: boolean;
  isStreaming?: boolean;
  isComplete?: boolean;
  onTypingProgress?: () => void;
}> = ({ text = '', speed = 10, shouldAnimate = true, isStreaming = false, onTypingProgress, isComplete = false }) => {
  const [displayed, setDisplayed] = useState('');
  const indexRef = useRef(0);

  useEffect(() => {
    if (isStreaming || isComplete || !shouldAnimate) {
      setDisplayed(text);
      indexRef.current = text.length;
      onTypingProgress?.();
      return;
    }
    const interval = setInterval(() => {
      if (indexRef.current < text.length) {
        setDisplayed((prev) => prev + text.charAt(indexRef.current));
        indexRef.current += 1;
        onTypingProgress?.();
      } else {
        clearInterval(interval);
      }
    }, speed);
    return () => clearInterval(interval);
  }, [text, shouldAnimate, isStreaming, speed, isComplete, onTypingProgress]);

  return (
    <div
      style={{
        margin: 0,
        fontFamily: 'inherit',
        fontSize: '13px',
        width: '100%',
        background: '#ffffff',
        color: '#000000',
        padding: '10px 12px',
        borderRadius: '8px',
        border: '1px solid #dcdcdc',
        boxSizing: 'border-box',
        lineHeight: '1.4',
      }}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p style={{ margin: '0 0 4px 0' }}>{children}</p>,
          ul: ({ children }) => <ul style={{ margin: '0 0 4px 16px', paddingLeft: 0 }}>{children}</ul>,
          ol: ({ children }) => <ol style={{ margin: '0 0 4px 16px', paddingLeft: 0 }}>{children}</ol>,
          li: ({ children }) => <li style={{ margin: '0 0 2px 0' }}>{children}</li>,
          table: ({ children }) => (
            <div style={{ width: '100%', overflowX: 'auto', margin: '8px 0' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '12.5px',
                  backgroundColor: '#ffffff',
                  color: '#000000',
                }}
              >
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => <thead style={{ backgroundColor: '#f1f3f5' }}>{children}</thead>,
          th: ({ children }) => (
            <th
              style={{
                border: '1px solid #d0d7de',
                padding: '6px 10px',
                textAlign: 'left',
                fontWeight: 600,
              }}
            >
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td
              style={{
                border: '1px solid #d0d7de',
                padding: '6px 10px',
                textAlign: 'left',
                color: '#000000',
              }}
            >
              {children}
            </td>
          ),
          pre: ({ children }) => (
            <pre
              style={{
                maxWidth: '100%',
                overflowX: 'auto',
                background: '#1e1e1e',
                color: '#f8f8f2',
                padding: '8px',
                borderRadius: '4px',
                margin: '6px 0',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {children}
            </pre>
          ),
          code: ({ node, className, children, ...props }) => {
            const isBlock = Boolean(className) || String(children).includes('\n');
            if (isBlock) {
              return (
                <code
                  style={{
                    background: 'transparent',
                    color: '#f8f8f2',
                    padding: 0,
                    borderRadius: 0,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return (
              <code
                style={{
                  background: '#e9ecef',
                  color: '#000000',
                  padding: '2px 4px',
                  borderRadius: 4,
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap',
                }}
                {...props}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {displayed}
      </ReactMarkdown>
    </div>
  );
};

// --- Main Window ---
export const FloatingWindow: React.FC<PanelProps<Options> & { setOpen: (open: boolean) => void }> = ({
  options,
  height,
  setOpen,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedApp, setSelectedApp] = useState<string>('');
  const [selectionWarning, setSelectionWarning] = useState<boolean>(false);

  const configuredApps = Array.isArray(options?.applications)
    ? options.applications.filter((app): app is string => typeof app === 'string' && app.trim().length > 0)
    : [];

  const applicationList = configuredApps.length > 0 ? configuredApps : DEFAULT_APPLICATIONS;

  const appOptions: Array<SelectableValue<string>> = applicationList.map((app) => ({
    label: app,
    value: app,
  }));

  const selectedOption = appOptions.find((opt) => opt.value === selectedApp) ?? null;

  const [history, setHistory] = useState<ChatHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('aetna_sre_chat_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('aetna_sre_persistent_messages');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((m: any) => ({ ...m, isStreaming: false, isComplete: true }));
        }
      }
    } catch (e) {
      console.error('Storage read error', e);
    }
    return [];
  });

  const [currentSessionId, setCurrentSessionId] = useState(() => `session-${Date.now()}`);
  const [showSuggestions, setShowSuggestions] = useState(() => messages.length === 0);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const hasConversationStarted = messages.some((m) => m.isUser || m.id !== 'welcome-msg');

  const resetChat = () => {
    const newSessionId = `session-${Date.now()}`;
    setMessages([]);
    setCurrentSessionId(newSessionId);
    setSelectedApp('');
    setSelectionWarning(false);
    setShowSuggestions(true);
    localStorage.removeItem('aetna_sre_persistent_messages');
  };

  useEffect(() => {
    const nonWelcomeMessages = messages.filter((m) => m.id !== 'welcome-msg');
    if (nonWelcomeMessages.length === 0) {
      return;
    }
    const firstUserMessage = nonWelcomeMessages.find((m) => m.isUser)?.text?.trim() || 'New Chat';
    setHistory((prev) => {
      const historyItem: ChatHistoryItem = {
        id: currentSessionId,
        title: firstUserMessage.length > 40 ? `${firstUserMessage.slice(0, 40)}...` : firstUserMessage,
        messages,
        createdAt: new Date().toISOString(),
      };
      const filtered = prev.filter(
        (item) => item.id !== currentSessionId && item.title !== historyItem.title
      );
      const updated = [historyItem, ...filtered];
      localStorage.setItem('aetna_sre_chat_history', JSON.stringify(updated));
      return updated;
    });
  }, [messages, currentSessionId]);

  const loadHistoryChat = (item: ChatHistoryItem) => {
    const loaded = item.messages.map((m) => ({ ...m, isStreaming: false, isComplete: true }));
    setMessages(loaded);
    setCurrentSessionId(item.id);
    setSelectionWarning(false);
    setShowSuggestions(loaded.length === 0);
    setShowMenu(false);
    setShowHistory(false);
    localStorage.setItem('aetna_sre_persistent_messages', JSON.stringify(loaded));
  };

  const menuItemStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    color: '#fff',
    textAlign: 'left',
    padding: '10px 14px',
    cursor: 'pointer',
    fontSize: '13px',
    display: 'block',
    whiteSpace: 'nowrap',
    width: '100%',
  };

  const menuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const chatRef = useRef<HTMLDivElement | null>(null);
  const timestamp = () => new Date().toLocaleTimeString();
  const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const scroll = useCallback(() => {
    if (chatRef.current) {
      requestAnimationFrame(() => {
        if (chatRef.current) {
          chatRef.current.scrollTo({
            top: chatRef.current.scrollHeight,
            behavior: 'smooth',
          });
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!loading && !isTyping && messages.length > 0) {
      const messagesToSave = messages.map((m) => ({ ...m, isStreaming: false }));
      localStorage.setItem('aetna_sre_persistent_messages', JSON.stringify(messagesToSave));
    }
  }, [loading, isTyping, messages]);

  const handleSend = async (val?: string, appOverride?: string) => {
    const rawQuery = val ?? input;
    if (!rawQuery.trim() || !options?.apiUrl) return;
    const activeApp = appOverride ?? selectedApp;
    const query = activeApp ? `[Application: ${activeApp}] ${rawQuery.trim()}` : rawQuery.trim();

    setSelectionWarning(false);
    setShowSuggestions(false);

    const userMsgId = makeId();
    const assistantMsgId = makeId();
    const currentTime = timestamp();

    setMessages((p) => [
      ...p,
      { id: userMsgId, text: rawQuery.trim(), time: currentTime, isUser: true },
      { id: assistantMsgId, text: '', time: '', isStreaming: true },
    ]);

    setLoading(true);
    setInput('');
    setIsTyping(true);

    try {
      const method = (options.method || 'POST').toUpperCase();
      const headers: Record<string, string> = { Accept: 'text/event-stream, application/json' };

      let url = options.apiUrl;
      const fetchOpts: RequestInit = { method, headers, mode: 'cors' };

      if (method === 'POST') {
        headers['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify({
          query,
          application: activeApp || undefined,
          use_agents: true,
        });
      } else {
        const sep = url.includes('?') ? '&' : '?';
        const appParam = activeApp ? `&application=${encodeURIComponent(activeApp)}` : '';
        url = `${url}${sep}query=${encodeURIComponent(query)}${appParam}&stream=true`;
      }

      const res = await fetch(url, fetchOpts);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream')) {
        const reader = res.body?.getReader();
        if (!reader) throw new Error('ReadableStream not supported');

        const decoder = new TextDecoder();
        let fullStitchedText = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      isStreaming: false,
                      isComplete: true,
                      time: timestamp(),
                    }
                  : m
              )
            );

            setLoading(false);
            setIsTyping(false);
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;

            const rawJson = trimmed.replace(/^data:\s*/, '');

            try {
              const json = JSON.parse(rawJson);

              if (json.type === 'error') {
                const rawError = json?.data?.message || '';
                let errorMessage = rawError;
                if (rawError.includes('AADSTS7000215') || rawError.includes('invalid_client')) {
                  errorMessage =
                    'Authentication failed. Invalid Microsoft client secret provided. Please check the app client secret configuration.';
                }
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMsgId
                      ? {
                          ...msg,
                          text: `Error: ${errorMessage}`,
                          isStreaming: false,
                          isComplete: true,
                          isError: true,
                          time: timestamp(),
                        }
                      : msg
                  )
                );
                setLoading(false);
                setIsTyping(false);
                return;
              }

              if (json.type === 'delta' && json.data?.text) {
                fullStitchedText += json.data.text;
              } else if (json.type === undefined && json.text) {
                fullStitchedText += json.text;
              } else if (['status', 'start', 'end', 'usage'].includes(json.type)) {
                continue;
              }
            } catch (e) {
              fullStitchedText += rawJson;
            }

            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, text: fullStitchedText, isStreaming: true } : m
              )
            );
          }
          setTimeout(() => scroll(), 10);
        }
      } else {
        const raw = await res.text();
        let displayOutput = raw;
        try {
          const parsed = JSON.parse(raw);
          displayOutput = JSON.stringify(parsed, null, 2);
        } catch (e) {
          displayOutput = raw;
        }

        setLoading(false);
        setIsTyping(false);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: displayOutput,
                  time: timestamp(),
                  isStreaming: false,
                  isComplete: true,
                }
              : m
          )
        );
      }
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                text: `❌ Error: ${err.message}`,
                time: timestamp(),
                isStreaming: false,
                isComplete: true,
                isError: true,
              }
            : m
        )
      );
      setLoading(false);
      setIsTyping(false);
    } finally {
      setIsTyping(false);
      setLoading(false);
      scroll();
    }
  };

  const handleQuestionClick = (question: StarterQuestion) => {
    if (!selectedApp) {
      setSelectionWarning(true);
      return;
    }
    setSelectionWarning(false);
    handleSend(`${question.prompt} for ${selectedApp}`, selectedApp);
  };

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', height, borderRadius: 16 }}>
      <style>{`
        .action-btn {
          background: none;
          border: none;
          cursor: pointer;
          padding: 0;
          transition: all 0.2s ease;
          filter: grayscale(1);
          opacity: 0.6;
        }
        .action-btn:hover {
          filter: grayscale(0);
          opacity: 1;
          transform: scale(1.2);
        }
        .action-btn:active {
          transform: scale(0.9);
        }
        .copy-success {
          animation: copyFlash 0.5s ease;
        }
        @keyframes copyFlash {
          0% { filter: brightness(1); }
          50% { filter: brightness(2); transform: scale(1.4); }
          100% { filter: brightness(1); }
        }
        img[src*="sre-assistant-app/img/plugin.png"] {
          width: 70px !important;
          height: auto !important;
          max-height: 120px !important;
          transform: scale(1.7);
        }
        .app-select-wrapper {
          position: relative;
          width: 100%;
        }
        .app-select-wrapper div[class*="-menu"] {
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
          min-width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
          z-index: 100002 !important;
        }
        div[class*="-MenuPortal"] {
          z-index: 100002 !important;
        }
        .chat-container {
          overflow: visible !important;
          transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          transform-origin: bottom right;
          opacity: 0;
          transform: scale(0.8) translateY(40px);
          pointer-events: none;
        }
        .chat-container-open {
          opacity: 1;
          transform: none !important;
          pointer-events: auto;
        }
        .grafana-portal-container {
          z-index: 100001 !important;
        }
        .input-yellow-mesh, .input-yellow-mesh > div {
          overflow: visible !important;
        }
        @keyframes aiShiftFast { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
        .glow-mesh { background: linear-gradient(115deg, #ff375f, #ff9f0a, #ffd60a, #64d2ff, #5e5ce6, #bf5af2, #ff375f); background-size: 150% 150%; animation: aiShiftFast 1s linear infinite; }
        .input-yellow-mesh { background: linear-gradient(90deg, #FFD700, #FF8C00, #FFE066, #FF9500, #FFD700); background-size: 200% auto; animation: aiShiftFast 2s linear infinite; }

        @keyframes rotateRainbow {
          0% { transform: rotate(0deg); filter: hue-rotate(0deg); }
          100% { transform: rotate(360deg); filter: hue-rotate(360deg); }
        }
        .thinking-ring {
          width: 18px;
          height: 18px;
          border: 3px solid rgba(255, 255, 255, 0.1);
          border-top: 3px solid #FFD700;
          border-right: 3px solid #FF375F;
          border-radius: 50%;
          animation: rotateRainbow 1s linear infinite;
          display: inline-block;
          vertical-align: middle;
          margin-right: 8px;
        }
        .chat-container table code {
          background: transparent !important;
          color: inherit !important;
          padding: 0 !important;
          border-radius: 0 !important;
          word-break: normal !important;
          white-space: normal !important;
        }
        @keyframes thinkingGradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .thinking-text-gradient {
          background: linear-gradient(90deg, #FFD700, #FF375F, #bf5af2, #64d2ff, #FFD700);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: thinkingGradient 3s linear infinite;
          font-weight: bold;
          letter-spacing: 0.5px;
        }
        .chat-container pre code {
          background: transparent !important;
          color: #f8f8f2 !important;
          padding: 0 !important;
        }
        .chat-input-wrap input,
        .chat-input-wrap input:hover,
        .chat-input-wrap input:focus,
        .chat-input-wrap input:active {
          border: none !important;
          outline: none !important;
          box-shadow: none !important;
        }
        .chat-input-wrap div,
        .chat-input-wrap div:hover,
        .chat-input-wrap div:focus,
        .chat-input-wrap div:active {
          box-shadow: none !important;
          border: none !important;
          outline: none !important;
        }
        .chat-container pre {
          max-width: 100%;
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-all;
        }
        .chat-container code {
          white-space: pre-wrap;
          word-break: break-all;
        }
        .starter-question-card {
          background: #141920;
          border: 1px solid #2b323d;
          border-radius: 10px;
          padding: 11px 13px;
          text-align: left;
          cursor: pointer;
          transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.15s ease;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .starter-question-card:hover {
          border-color: #2096ef;
          background: #1a212b;
          transform: translateY(-1px);
        }
      `}</style>

      {(loading || isTyping) && (
        <>
          <div
            className="glow-mesh"
            style={{
              position: 'absolute',
              inset: -1,
              borderRadius: 16,
              padding: '2.5px',
              WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude' as any,
              zIndex: 0,
            }}
          />
          <div
            className="glow-mesh"
            style={{ position: 'absolute', inset: -5, borderRadius: 22, filter: 'blur(14px)', opacity: 0.7, zIndex: 0 }}
          />
        </>
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          borderRadius: 16,
          overflow: 'visible',
          background: '#0d1015',
          border: '1px solid #2b303a',
        }}
      >
        {/* Top Header */}
        <div
          style={{
            background: '#0a84ff',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: '#0b0e14',
            borderRadius: '16px 16px 0 0',
          }}
        >
          <div style={{ width: '36px', display: 'flex', justifyContent: 'flex-start', position: 'relative' }} ref={menuRef}>
            <button
              onClick={() => setShowMenu((prev) => !prev)}
              title="Options"
              style={{
                background: '#ffffff',
                border: 'none',
                borderRadius: '7px',
                cursor: 'pointer',
                width: '32px',
                height: '30px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ display: 'block', width: '14px', height: '2px', background: '#0b0e14', borderRadius: '2px' }} />
                <span style={{ display: 'block', width: '14px', height: '2px', background: '#0b0e14', borderRadius: '2px' }} />
                <span style={{ display: 'block', width: '14px', height: '2px', background: '#0b0e14', borderRadius: '2px' }} />
              </div>
            </button>

            {showMenu && (
              <div
                style={{
                  position: 'absolute',
                  top: '38px',
                  left: 0,
                  width: 'max-content',
                  minWidth: '180px',
                  maxWidth: '420px',
                  background: '#1f232a',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '10px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
                  zIndex: 1000,
                  overflow: 'hidden',
                }}
              >
                <button
                  onClick={() => {
                    resetChat();
                    setShowMenu(false);
                  }}
                  style={menuItemStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  New Chat
                </button>

                <button
                  onClick={() => setShowHistory((prev) => !prev)}
                  style={menuItemStyle}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  History
                </button>
                {showHistory && (
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', maxHeight: '220px', overflowY: 'auto' }}>
                    {history.length === 0 ? (
                      <div style={{ padding: '10px 14px', fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>
                        No history yet
                      </div>
                    ) : (
                      history.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => loadHistoryChat(item)}
                          style={{
                            ...menuItemStyle,
                            borderTop: '1px solid rgba(255,255,255,0.08)',
                            maxHeight: '220px',
                            overflowY: 'auto',
                            overflowX: 'auto',
                            width: 'max-content',
                            minWidth: '100%',
                            paddingLeft: '24px',
                            backgroundColor: 'black',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                            e.currentTarget.style.color = '#FFD700';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'black';
                            e.currentTarget.style.color = 'rgba(255,255,255)';
                          }}
                          title={item.title}
                        >
                          {item.title}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <span style={{ fontWeight: 700, fontSize: '15px', color: '#090c10' }}>AETNA SRE Assistant</span>

          <div style={{ width: '36px', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={() => setOpen(false)}
              title="Close"
              style={{
                background: '#ffffff',
                border: 'none',
                borderRadius: '50%',
                cursor: 'pointer',
                width: '26px',
                height: '26px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontWeight: 'bold', fontSize: '13px', color: '#090c10' }}>✕</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          ref={chatRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          {showSuggestions && !hasConversationStarted && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: '#0a84ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '14px',
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={robotIcon}
                    alt="Aetna Robot Icon"
                    style={{ width: '28px', height: '28px', objectFit: 'contain' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '88%' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.6px',
                      color: '#8c96a6',
                      textTransform: 'uppercase',
                    }}
                  >
                    AETNA ASSISTANT
                  </span>
                  <div
                    style={{
                      background: '#ffffff',
                      color: '#111827',
                      padding: '12px 16px',
                      borderRadius: '10px',
                      fontSize: '14px',
                      lineHeight: '1.45',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                    }}
                  >
                    Hello! I&apos;m your AETNA SRE Assistant. Select an application, then choose what you want to
                    investigate.
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: '#11151c',
                  border: '1px solid #262d38',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: '#f3f4f6',
                      marginBottom: '8px',
                    }}
                  >
                    1. Select Application
                  </div>
                  <div className="app-select-wrapper">
                    <Select
                      placeholder="Choose an application..."
                      value={selectedOption}
                      options={appOptions}
                      getOptionLabel={(o) => o.label ?? ''}
                      getOptionValue={(o) => o.value ?? ''}
                      menuShouldPortal={false}
                      maxMenuHeight={220}
                      isClearable
                      onChange={(item) => {
                        const val = item?.value ?? '';
                        setSelectedApp(val);
                        if (val) {
                          setSelectionWarning(false);
                        }
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: '#f3f4f6',
                      marginBottom: '10px',
                    }}
                  >
                    2. Choose a question
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {STARTER_QUESTIONS.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleQuestionClick(q)}
                        className="starter-question-card"
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 700, color: '#e5e7eb' }}>
                          <span>{q.icon}</span>
                          <span>{q.title}</span>
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#7c8798', lineHeight: 1.35 }}>
                          {q.subtitle}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {selectionWarning && (
                <div
                  style={{
                    background: '#ffffff',
                    color: '#111827',
                    padding: '11px 16px',
                    borderRadius: '10px',
                    fontSize: '13.5px',
                    fontWeight: 500,
                    alignSelf: 'flex-start',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                  }}
                >
                  Please select an application first.
                </div>
              )}
            </div>
          )}

          {messages.map((m) => {
            const isUser = !!m.isUser;
            const shouldRender = isUser || m.id === 'welcome-msg' || m.text.length > 0;
            if (!shouldRender) {
              return null;
            }
            if (m.isError) {
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: 'center',
                    maxWidth: '85%',
                    marginBottom: '12px',
                  }}
                >
                  <div
                    style={{
                      background: '#ffe5e5',
                      color: '#b00020',
                      border: '1px solid #ffb3b3',
                      borderRadius: '14px',
                      padding: '14px 18px',
                      textAlign: 'center',
                      boxShadow: '0 4px 12px rgba(255,0,0,0.12)',
                    }}
                  >
                    <div style={{ fontWeight: 'bold', marginBottom: 6 }}>Error</div>
                    <div style={{ fontSize: '13px', lineHeight: '1.5' }}>{m.text}</div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                  marginBottom: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isUser ? 'flex-end' : 'flex-start',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    flexDirection: isUser ? 'row-reverse' : 'row',
                    background: 'transparent',
                    border: 'none',
                    boxShadow: 'none',
                    padding: '4px 0',
                    color: isUser ? '#ffffff' : '#e0e0e0',
                    width: '100%',
                  }}
                >
                  <div style={{ flexShrink: 0, marginTop: 4 }}>
                    {isUser ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                      </svg>
                    ) : (
                      <img
                        src={robotIcon}
                        alt="Aetna Robot Icon"
                        style={{ width: '42px', height: '42px', objectFit: 'contain', display: 'block' }}
                      />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0, textAlign: isUser ? 'right' : 'left' }}>
                    <div
                      style={{
                        fontSize: '0.7em',
                        fontWeight: 'bold',
                        marginBottom: 4,
                        opacity: 0.7,
                        letterSpacing: '0.5px',
                      }}
                    >
                      {isUser ? 'YOU' : 'AETNA ASSISTANT'}
                    </div>

                    <div style={{ fontSize: '13px', lineHeight: '1.5' }}>
                      <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', textAlign: 'left' }}>
                        <TypingText
                          key={m.id}
                          text={m.text}
                          shouldAnimate={!m.isUser && m.id !== 'welcome-msg'}
                          onTypingProgress={scroll}
                          isStreaming={m.isStreaming}
                          isComplete={m.isComplete}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: isUser ? 'flex-end' : 'space-between',
                        alignItems: 'center',
                        marginTop: 8,
                        borderTop:
                          !isUser && !m.isStreaming && m.id !== 'welcome-msg'
                            ? '1px solid rgba(255,255,255,0.05)'
                            : 'none',
                        paddingTop: !isUser && !m.isStreaming && m.id !== 'welcome-msg' ? '6px' : '0',
                      }}
                    >
                      {!isUser && !m.isStreaming && m.id !== 'welcome-msg' ? (
                        <div style={{ display: 'flex', gap: 14 }}>
                          <button
                            className="action-btn"
                            onClick={(e) => {
                              navigator.clipboard.writeText(m.text);
                              const btn = e.currentTarget;
                              btn.classList.add('copy-success');
                              setTimeout(() => btn.classList.remove('copy-success'), 500);
                            }}
                            title="Copy response"
                          >
                            📋
                          </button>
                          <button
                            className="action-btn"
                            style={{
                              filter: m.vote === 'like' ? 'grayscale(0)' : 'grayscale(1)',
                              opacity: m.vote === 'like' ? 1 : 0.6,
                              transform: m.vote === 'like' ? 'scale(1.2)' : 'scale(1)',
                            }}
                            onClick={() => {
                              setMessages((prev) =>
                                prev.map((msg) =>
                                  msg.id === m.id ? { ...msg, vote: msg.vote === 'like' ? null : 'like' } : msg
                                )
                              );
                            }}
                            title="Good Response"
                          >
                            👍
                          </button>
                          <button
                            className="action-btn"
                            style={{
                              filter: m.vote === 'dislike' ? 'grayscale(0)' : 'grayscale(1)',
                              opacity: m.vote === 'dislike' ? 1 : 0.6,
                              transform: m.vote === 'dislike' ? 'scale(1.2)' : 'scale(1)',
                            }}
                            onClick={() => {
                              setMessages((prev) =>
                                prev.map((msg) =>
                                  msg.id === m.id
                                    ? { ...msg, vote: msg.vote === 'dislike' ? null : 'dislike' }
                                    : msg
                                )
                              );
                            }}
                            title="Bad Response"
                          >
                            👎
                          </button>
                        </div>
                      ) : (
                        <div />
                      )}
                      <div
                        style={{
                          fontSize: '10px',
                          color: '#aaa',
                          fontWeight: 'bolder',
                        }}
                      >
                        {m.time}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {loading && messages[messages.length - 1]?.text === '' && (
            <div
              style={{
                color: '#FFD700',
                fontSize: '13px',
                paddingLeft: 10,
                display: 'flex',
                alignItems: 'center',
                marginBottom: '10px',
              }}
            >
              <div className="thinking-ring" />
              <span className="thinking-text-gradient">Assistant is thinking...</span>
            </div>
          )}
        </div>

        {/* Footer Input */}
        <div style={{ padding: '12px 16px 14px', background: '#0d1015', borderRadius: '0 0 16px 16px' }}>
          <div className="input-yellow-mesh" style={{ borderRadius: 10, padding: '1.5px' }}>
            <div
              className="chat-input-wrap"
              style={{
                background: '#0d1015',
                borderRadius: 9,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 6px 4px 10px',
                position: 'relative',
                overflow: 'visible',
              }}
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.currentTarget.value)}
                placeholder="Type a query..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSend();
                  }
                }}
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  boxShadow: 'none',
                  background: 'transparent',
                }}
              />
              <Button
                onClick={() => handleSend()}
                style={{
                  background: '#0a84ff',
                  color: '#090c10',
                  fontWeight: 700,
                  borderRadius: '7px',
                  padding: '0 16px',
                }}
              >
                Ask
              </Button>
            </div>
          </div>
          <div
            style={{
              textAlign: 'center',
              fontSize: '10.5px',
              color: 'rgba(255,255,255,0.45)',
              fontStyle: 'italic',
              marginTop: '10px',
            }}
          >
            AETNA SRE Assistant is an AI and may make mistakes.
          </div>
        </div>
      </div>
    </div>
  );
};

export function FloatingChat() {
  const [open, setOpen] = useState(() => {
    const savedState = localStorage.getItem('aetna_sre_window_open');
    return savedState === 'true';
  });
  const [pos, setPos] = useState(() => {
    try {
      const savedPos = localStorage.getItem('aetna_sre_window_pos');
      return savedPos ? JSON.parse(savedPos) : { x: 30, y: 30 };
    } catch {
      return { x: 30, y: 30 };
    }
  });
  const [size, setSize] = useState(() => {
    try {
      const savedSize = localStorage.getItem('aetna_sre_window_size');
      return savedSize ? JSON.parse(savedSize) : { width: 700, height: 650 };
    } catch {
      return { width: 700, height: 650 };
    }
  });

  const [isDrag, setIsDrag] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const startRef = useRef({ x: 0, y: 0 });
  const [dynOpts, setDynOpts] = useState<Options>({ apiUrl: '' });

  useEffect(() => {
    getBackendSrv()
      .get(`/api/plugins/sre-assistant-app/settings`)
      .then((res) => {
        if (res && res.jsonData) {
          setDynOpts(res.jsonData);
        }
      })
      .catch(() => setDynOpts({ apiUrl: '' }));
  }, []);

  useEffect(() => {
    localStorage.setItem('aetna_sre_window_open', open.toString());
  }, [open]);
  useEffect(() => {
    localStorage.setItem('aetna_sre_window_pos', JSON.stringify(pos));
  }, [pos]);
  useEffect(() => {
    localStorage.setItem('aetna_sre_window_size', JSON.stringify(size));
  }, [size]);

  const onMove = useCallback((e: MouseEvent) => {
    const dx = startRef.current.x - e.clientX;
    const dy = startRef.current.y - e.clientY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) setIsDrag(true);
    setPos((p: { x: number; y: number }) => ({ x: p.x + dx, y: p.y + dy }));
    startRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onUp = useCallback(() => {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    setTimeout(() => setIsDrag(false), 50);
  }, [onMove]);

  const [isHovered, setIsHovered] = useState(false);

  return (
    <>
      <div
        onMouseDown={(e) => {
          startRef.current = { x: e.clientX, y: e.clientY };
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
        }}
        onClick={() => !isDrag && setOpen(!open)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          position: 'fixed',
          right: pos.x,
          bottom: pos.y,
          width: 60,
          height: 60,
          zIndex: 10001,
          cursor: isDrag ? 'grabbing' : 'grab',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
      >
        {isHovered && !open && !isDrag && (
          <div
            style={{
              position: 'absolute',
              top: '-45px',
              right: '20%',
              backgroundColor: '#16181d',
              color: '#FFFFFF',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 'bold',
              whiteSpace: 'nowrap',
              border: '1px solid #2096ef',
              boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
              pointerEvents: 'none',
            }}
          >
            Aetna SRE Assistant
          </div>
        )}
        <img src={robotIcon} alt="Robot Icon" style={{ width: 100, height: 90 }} />
      </div>

      <div
        className={`chat-container ${open ? 'chat-container-open' : ''}`}
        style={{
          position: 'fixed',
          right: pos.x,
          bottom: pos.y + 90,
          width: size.width,
          height: size.height,
          zIndex: 10000,
          transition: isResizing
            ? 'none'
            : 'opacity 0.4s ease, transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), width 0.2s ease, height 0.2s ease',
          visibility: open || isResizing ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
          overflow: 'visible',
        }}
      >
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsResizing(true);
            startRef.current = { x: e.clientX, y: e.clientY };

            const onMoveResize = (me: MouseEvent) => {
              const dx = startRef.current.x - me.clientX;
              const dy = startRef.current.y - me.clientY;

              setSize((prev: { width: number; height: number }) => ({
                width: Math.max(350, prev.width + dx),
                height: Math.max(400, prev.height + dy),
              }));
              startRef.current = { x: me.clientX, y: me.clientY };
            };
            const onUpResize = () => {
              setIsResizing(false);
              document.removeEventListener('mousemove', onMoveResize);
              document.removeEventListener('mouseup', onUpResize);
            };
            document.addEventListener('mousemove', onMoveResize);
            document.addEventListener('mouseup', onUpResize);
          }}
          style={{
            position: 'absolute',
            top: -3,
            left: -3,
            width: 24,
            height: 24,
            cursor: 'nwse-resize',
            zIndex: 10006,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'flex-start',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: '2px 0 0 0',
              filter: 'drop-shadow(0px 0px 2px rgba(0,0,0,0.8))',
            }}
          />
        </div>
        {dynOpts.apiUrl ? (
          <FloatingWindow
            height={size.height}
            options={dynOpts}
            setOpen={setOpen}
            width={size.width}
            data={{} as any}
            timeRange={{} as any}
            timeZone="browser"
            optionsStyle={{} as any}
            renderToken={0}
            id={1}
            title=""
            eventBus={{} as any}
            fieldConfig={{} as any}
            onChangeTimeRange={() => {}}
            onFieldConfigChange={() => {}}
            onOptionsChange={() => {}}
            replaceVariables={(s) => s}
            transparent={false}
          />
        ) : (
          <div
            style={{
              background: '#1c1e24',
              color: '#fff',
              padding: 20,
              borderRadius: 16,
              border: '1px solid #444',
              height: '100%',
            }}
          >
            <h3>Settings Required</h3>
            <p>Configure the API URL in the plugin settings page.</p>
          </div>
        )}
      </div>
    </>
  );
}
