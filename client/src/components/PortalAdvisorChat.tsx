import { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Bot, User, Loader2, MessageCircle, Trash2 } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

interface PortalAdvisorChatProps {
  onClose?: () => void;
  welcomeMessage?: string;
}

export function PortalAdvisorChat({ onClose, welcomeMessage }: PortalAdvisorChatProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [welcomeSent, setWelcomeSent] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Create a new session when component mounts
  const createSession = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/chat/sessions', {
        method: 'POST',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: (data) => {
      setSessionId(data.sessionId);
    },
  });

  // Get chat history
  const { data: messagesData, isLoading: messagesLoading } = useQuery({
    queryKey: ['chat-messages', sessionId],
    queryFn: async () => {
      if (!sessionId) return { messages: [] };
      const res = await fetch(`/api/chat/sessions/${sessionId}/messages`, {
        credentials: 'include',
      });
      return res.json();
    },
    enabled: !!sessionId,
    refetchInterval: false,
  });

  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/chat/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ message }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', sessionId] });
      setInput('');
    },
  });

  // Create session on mount
  useEffect(() => {
    if (!sessionId) {
      createSession.mutate();
    }
  }, []);

  // Auto-send welcome message when session is ready
  useEffect(() => {
    if (sessionId && welcomeMessage && !welcomeSent && !sendMessage.isPending) {
      setWelcomeSent(true);
      sendMessage.mutate(welcomeMessage);
    }
  }, [sessionId, welcomeMessage, welcomeSent]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesData?.messages]);

  const handleSend = () => {
    if (!input.trim() || !sessionId || sendMessage.isPending) return;
    sendMessage.mutate(input.trim());
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const messages: ChatMessage[] = messagesData?.messages || [];

  return (
    <Card className="flex flex-col h-[600px] w-full max-w-2xl mx-auto shadow-xl border-2 border-[#D4A843]/20">
      <CardHeader className="bg-gradient-to-r from-[#1a1a2e] to-[#16213e] text-white py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#D4A843] rounded-full">
              <Bot className="h-5 w-5 text-[#1a1a2e]" />
            </div>
            <div>
              <CardTitle className="text-lg font-bebas tracking-wide">PORTAL ADVISOR</CardTitle>
              <p className="text-xs text-gray-300">Transfer Portal Intelligence Expert</p>
            </div>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose} className="text-white hover:bg-white/20">
              Close
            </Button>
          )}
        </div>
      </CardHeader>

      <ScrollArea className="flex-1 p-4 bg-gray-50">
        <div className="space-y-4">
          {messages.length === 0 && !messagesLoading && (
            <div className="text-center py-8">
              <MessageCircle className="h-12 w-12 mx-auto text-[#D4A843] mb-4" />
              <h3 className="font-semibold text-gray-700 mb-2">Welcome to Portal Advisor</h3>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                I'm your expert guide to the NCAA Transfer Portal. Ask me about:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[
                  'Transfer success rates',
                  'Division II vs FCS',
                  'Positional demand',
                  'NIL opportunities',
                  'Eligibility rules',
                ].map((topic) => (
                  <button
                    key={topic}
                    onClick={() => setInput(`Tell me about ${topic.toLowerCase()}`)}
                    className="px-3 py-1 text-xs bg-white border border-gray-200 rounded-full hover:border-[#D4A843] hover:bg-[#D4A843]/5 transition-colors"
                    data-testid={`button-topic-${topic.replace(/\s+/g, '-').toLowerCase()}`}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              data-testid={`message-${msg.role}-${msg.id}`}
            >
              <div
                className={`flex gap-2 max-w-[85%] ${
                  msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div
                  className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${
                    msg.role === 'user'
                      ? 'bg-[#1a1a2e] text-white'
                      : 'bg-[#D4A843] text-[#1a1a2e]'
                  }`}
                >
                  {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div
                  className={`rounded-2xl px-4 py-2 ${
                    msg.role === 'user'
                      ? 'bg-[#1a1a2e] text-white'
                      : 'bg-white border border-gray-200 text-gray-800'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            </div>
          ))}

          {sendMessage.isPending && (
            <div className="flex justify-start">
              <div className="flex gap-2">
                <div className="h-8 w-8 rounded-full bg-[#D4A843] flex items-center justify-center">
                  <Bot className="h-4 w-4 text-[#1a1a2e]" />
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3">
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4A843]" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <CardContent className="border-t bg-white p-4 flex-shrink-0">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask about the transfer portal..."
            disabled={!sessionId || sendMessage.isPending}
            className="flex-1"
            data-testid="input-chat-message"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || !sessionId || sendMessage.isPending}
            className="bg-[#D4A843] hover:bg-[#c49933] text-[#1a1a2e]"
            data-testid="button-send-message"
          >
            {sendMessage.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="text-xs text-gray-400 mt-2 text-center">
          Powered by CFB Pipeline Transfer Portal Research
        </p>
      </CardContent>
    </Card>
  );
}

export default PortalAdvisorChat;
