import { useState, useEffect } from 'react';
import { Mail, Clock, Inbox } from 'lucide-react';
import { fetchApi } from '../../lib/api';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function MessagesManager() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMessages = () => {
    setLoading(true);
    fetchApi<ContactMessage[]>('/admin/messages')
      .then((data) => setMessages(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await fetchApi(`/admin/messages/${id}/read`, { method: 'PATCH' });
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, isRead: true } : m))
      );
    } catch (err: any) {
      alert(`Action failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold font-['Space_Grotesk'] text-[#FAFAFA]">Inquiries &amp; Messages</h2>
        <p className="text-xs font-mono text-[#A1A1AA]">Inbound inquiries submitted through the public contact form</p>
      </div>

      {loading ? (
        <div className="py-16 text-center font-mono text-xs text-[#A1A1AA]">Loading messages...</div>
      ) : messages.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-[#2A2A2E] bg-[#151517]">
          <Inbox className="w-8 h-8 text-[#A1A1AA] mx-auto mb-2 opacity-50" />
          <p className="font-mono text-xs text-[#A1A1AA]">No inquiries received yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-6 rounded-2xl border transition-all ${
                msg.isRead
                  ? 'bg-[#151517]/60 border-[#2A2A2E]'
                  : 'bg-[#151517] border-[#A3FF4D]/30 shadow-[0_0_16px_rgba(163,255,77,0.06)]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-[#FAFAFA] font-['Space_Grotesk'] text-base">{msg.name}</span>
                  {!msg.isRead && (
                    <span className="text-[10px] font-mono uppercase bg-[#A3FF4D]/20 text-[#A3FF4D] px-2 py-0.5 rounded-full border border-[#A3FF4D]/40">
                      New
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs font-mono text-[#A1A1AA]">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(msg.createdAt).toLocaleString()}
                  </span>

                  {!msg.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(msg.id)}
                      className="text-xs text-[#A3FF4D] hover:underline"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>

              <div className="mb-3">
                <a
                  href={`mailto:${msg.email}?subject=Re:%20Portfolio%20Inquiry`}
                  className="text-xs font-mono text-[#A3FF4D] hover:underline inline-flex items-center gap-1"
                >
                  <Mail className="w-3 h-3" />
                  <span>{msg.email}</span>
                </a>
              </div>

              <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-line bg-[#060607] p-4 rounded-xl border border-[#2A2A2E]/60">
                {msg.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
