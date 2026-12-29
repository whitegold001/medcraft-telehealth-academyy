
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { createClient } from "@/lib/supabase/client";

import {
  Send,
  MessageCircle,
  Users,
  Loader2,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";

type ChatRoom = {
  id: string;
  name: string;
  description: string | null;
  room_type: "cohort" | "direct";
  cohort_id: string | null;
  updated_at: string;
};

type ChatMessage = {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  attachment_url: string | null;
  attachment_name: string | null;
  message_type: string;
  created_at: string;
  deleted_at: string | null;
};

type Props = {
  role: "admin" | "student";
};

type RoomsResponse = {
  success: boolean;
  rooms?: ChatRoom[];
  error?: string;
};

type MessagesResponse = {
  success: boolean;
  messages?: ChatMessage[];
  message?: ChatMessage;
  error?: string;
};

export default function ChatApp({ role }: Props) {
  // Keep one Supabase client instance throughout the component lifecycle.
  const supabase = useMemo(() => createClient(), []);

  const bottomRef = useRef<HTMLDivElement>(null);
  const messageRequestRef = useRef(0);

  const [userId, setUserId] = useState("");

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] =
    useState<ChatRoom | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");

  // --------------------------------------------------
  // LOAD CURRENT USER
  // --------------------------------------------------

  const loadCurrentUser = useCallback(async () => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Please log in to access chat.");
    }

    setUserId(user.id);

    return user;
  }, [supabase]);

  // --------------------------------------------------
  // LOAD CHAT ROOMS
  // --------------------------------------------------

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await loadCurrentUser();

      const response = await fetch("/api/chat/rooms", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const result: RoomsResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to retrieve chat rooms."
        );
      }

      const availableRooms = result.rooms || [];

      setRooms(availableRooms);

      // Keep the currently selected room updated.
      setSelectedRoom((current) => {
        if (!current) return null;

        return (
          availableRooms.find(
            (room) => room.id === current.id
          ) || null
        );
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load chat rooms."
      );
    } finally {
      setLoading(false);
    }
  }, [loadCurrentUser]);

  // --------------------------------------------------
  // LOAD MESSAGES
  // --------------------------------------------------

  const loadMessages = useCallback(async (roomId: string) => {
    const requestId = ++messageRequestRef.current;

    setLoadingMessages(true);
    setError("");

    try {
      const response = await fetch(
        `/api/chat/messages?room_id=${encodeURIComponent(roomId)}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const result: MessagesResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to retrieve messages."
        );
      }

      // Ignore an outdated request if another room was selected.
      if (requestId !== messageRequestRef.current) {
        return;
      }

      setMessages(result.messages || []);
    } catch (err) {
      if (requestId === messageRequestRef.current) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load messages."
        );
      }
    } finally {
      if (requestId === messageRequestRef.current) {
        setLoadingMessages(false);
      }
    }
  }, []);

  // --------------------------------------------------
  // INITIALIZE CHAT
  // --------------------------------------------------

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  // --------------------------------------------------
  // LOAD SELECTED ROOM MESSAGES AND REALTIME UPDATES
  // --------------------------------------------------

  useEffect(() => {
    if (!selectedRoom) {
      messageRequestRef.current += 1;
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    const roomId = selectedRoom.id;

    void loadMessages(roomId);

    const channel = supabase
      .channel(`chat-room-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_messages",
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          void loadMessages(roomId);
        }
      )
      .subscribe();

    return () => {
      messageRequestRef.current += 1;
      void supabase.removeChannel(channel);
    };
  }, [selectedRoom, loadMessages, supabase]);

  // --------------------------------------------------
  // AUTO SCROLL TO LATEST MESSAGE
  // --------------------------------------------------

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  // --------------------------------------------------
  // SEND MESSAGE
  // --------------------------------------------------

  async function sendMessage(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    const content = message.trim();

    if (!content || !selectedRoom || sending) return;

    const roomId = selectedRoom.id;

    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/chat/messages", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          room_id: roomId,
          content,
        }),
      });

      const result: MessagesResponse = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Message could not be sent."
        );
      }

      setMessage("");

      // Add the returned message immediately.
      if (result.message) {
        setMessages((current) => {
          if (
            current.some(
              (item) => item.id === result.message?.id
            )
          ) {
            return current;
          }

          return [...current, result.message!];
        });
      }

      // Refresh messages to ensure the latest server data is shown.
      await loadMessages(roomId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Message could not be sent."
      );
    } finally {
      setSending(false);
    }
  }

  // --------------------------------------------------
  // REFRESH CHAT
  // --------------------------------------------------

  async function refreshChat() {
    await loadRooms();

    if (selectedRoom) {
      await loadMessages(selectedRoom.id);
    }
  }

  // --------------------------------------------------
  // SELECT ROOM
  // --------------------------------------------------

  function selectRoom(room: ChatRoom) {
    setError("");
    setMessages([]);
    setSelectedRoom(room);
  }

  // --------------------------------------------------
  // CHAT INTERFACE
  // --------------------------------------------------

  return (
    <main className="min-h-screen bg-[#F7FAFC] p-3 text-gray-900 sm:p-6">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}

        <header className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-[#12B6AE]">
            MedCraft Telehealth Academy
          </p>

          <h1 className="mt-2 text-3xl font-bold text-[#082C8B]">
            {role === "admin"
              ? "Communication Centre"
              : "Student Chat"}
          </h1>

          <p className="mt-2 text-gray-600">
            Connect, communicate and collaborate with your academy community.
          </p>
        </header>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* CHAT CONTAINER */}

        <div className="grid min-h-[650px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm md:grid-cols-[300px_1fr]">

          {/* CONVERSATION SIDEBAR */}

          <aside
            className={`border-r border-gray-200 ${
              selectedRoom
                ? "hidden md:block"
                : "block"
            }`}
          >
            <div className="flex items-center justify-between border-b border-gray-200 p-5">

              <div>
                <h2 className="font-bold text-[#082C8B]">
                  Conversations
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  {rooms.length} chat rooms
                </p>
              </div>

              <button
                type="button"
                onClick={refreshChat}
                disabled={loading}
                className="rounded-lg border border-gray-200 p-2 transition hover:bg-gray-50 disabled:opacity-50"
                title="Refresh conversations"
                aria-label="Refresh conversations"
              >
                <RefreshCw
                  size={17}
                  className={
                    loading ? "animate-spin" : ""
                  }
                />
              </button>
            </div>

            {/* ROOM LOADING */}

            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2
                  className="animate-spin text-[#082C8B]"
                  size={28}
                />
              </div>

            ) : rooms.length === 0 ? (

              /* EMPTY ROOMS */

              <div className="px-5 py-12 text-center">
                <MessageCircle
                  className="mx-auto mb-3 text-gray-300"
                  size={40}
                />

                <p className="font-semibold text-gray-700">
                  No conversations yet
                </p>

                <p className="mt-2 text-sm text-gray-500">
                  You will see your assigned chat rooms here.
                </p>
              </div>

            ) : (

              /* ROOM LIST */

              <div className="divide-y divide-gray-100">
                {rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => selectRoom(room)}
                    className={`flex w-full items-center gap-3 p-4 text-left transition hover:bg-blue-50 ${
                      selectedRoom?.id === room.id
                        ? "bg-blue-50"
                        : ""
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#082C8B] text-white">

                      {room.room_type === "cohort" ? (
                        <Users size={19} />
                      ) : (
                        <MessageCircle size={19} />
                      )}

                    </div>

                    <div className="min-w-0 flex-1">

                      <p className="truncate font-semibold text-gray-900">
                        {room.name}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {room.room_type === "cohort"
                          ? "Group conversation"
                          : "Private conversation"}
                      </p>

                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>

          {/* CHAT WINDOW */}

          <section
            className={`flex min-h-[650px] flex-col ${
              selectedRoom
                ? "flex"
                : "hidden md:flex"
            }`}
          >

            {!selectedRoom ? (

              /* WELCOME SCREEN */

              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">

                <div className="mb-5 rounded-full bg-blue-50 p-6">
                  <MessageCircle
                    size={45}
                    className="text-[#082C8B]"
                  />
                </div>

                <h2 className="text-xl font-bold text-[#082C8B]">
                  Welcome to MedCraft Chat
                </h2>

                <p className="mt-2 max-w-sm text-sm text-gray-500">
                  Select a conversation to start communicating with your academy community.
                </p>

              </div>

            ) : (

              /* SELECTED CONVERSATION */

              <>

                {/* CHAT HEADER */}

                <div className="flex items-center gap-3 border-b border-gray-200 p-4">

                  <button
                    type="button"
                    onClick={() => setSelectedRoom(null)}
                    className="rounded-lg p-2 hover:bg-gray-100 md:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={20} />
                  </button>

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#082C8B] text-white">

                    {selectedRoom.room_type === "cohort" ? (
                      <Users size={18} />
                    ) : (
                      <MessageCircle size={18} />
                    )}

                  </div>

                  <div className="min-w-0">

                    <h2 className="truncate font-bold text-[#082C8B]">
                      {selectedRoom.name}
                    </h2>

                    <p className="text-xs text-gray-500">
                      {selectedRoom.room_type === "cohort"
                        ? "Group chat"
                        : "Private chat"}
                    </p>

                  </div>

                </div>

                {/* MESSAGE DISPLAY AREA */}

                <div className="flex-1 space-y-4 overflow-y-auto bg-[#F7FAFC] p-4 sm:p-6">

                  {loadingMessages ? (

                    <div className="flex justify-center py-12">
                      <Loader2
                        className="animate-spin text-[#082C8B]"
                        size={28}
                      />
                    </div>

                  ) : messages.length === 0 ? (

                    <div className="py-16 text-center">

                      <MessageCircle
                        className="mx-auto mb-3 text-gray-300"
                        size={40}
                      />

                      <p className="font-semibold text-gray-600">
                        No messages yet
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        Start the conversation.
                      </p>

                    </div>

                  ) : (

                    messages.map((item) => {

                      const ownMessage =
                        item.sender_id === userId;

                      return (
                        <div
                          key={item.id}
                          className={`flex ${
                            ownMessage
                              ? "justify-end"
                              : "justify-start"
                          }`}
                        >

                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[70%] ${
                              ownMessage
                                ? "rounded-br-sm bg-[#082C8B] text-white"
                                : "rounded-bl-sm border border-gray-200 bg-white text-gray-900"
                            }`}
                          >

                            {!ownMessage && (
                              <p className="mb-1 text-xs font-bold text-[#12B6AE]">
                                Member
                              </p>
                            )}

                            <p className="whitespace-pre-wrap break-words text-sm">
                              {item.content}
                            </p>

                            {/* ATTACHMENTS */}

                            {item.attachment_url && (
                              <a
                                href={item.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 block text-xs underline"
                              >
                                {item.attachment_name ||
                                  "View attachment"}
                              </a>
                            )}

                            {/* MESSAGE TIMESTAMP */}

                            <p
                              className={`mt-2 text-right text-[10px] ${
                                ownMessage
                                  ? "text-blue-200"
                                  : "text-gray-400"
                              }`}
                            >
                              {new Date(
                                item.created_at
                              ).toLocaleString()}
                            </p>

                          </div>
                        </div>
                      );
                    })
                  )}

                  <div ref={bottomRef} />

                </div>

                {/* MESSAGE INPUT */}

                <form
                  onSubmit={sendMessage}
                  className="flex items-center gap-3 border-t border-gray-200 bg-white p-4"
                >

                  <input
                    type="text"
                    value={message}
                    onChange={(e) =>
                      setMessage(e.target.value)
                    }
                    placeholder="Write a message..."
                    maxLength={10000}
                    disabled={sending}
                    autoComplete="off"
                    className="min-w-0 flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-[#12B6AE] focus:ring-2 focus:ring-[#12B6AE]/10 disabled:bg-gray-100"
                  />

                  <button
                    type="submit"
                    disabled={
                      sending || !message.trim()
                    }
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#082C8B] text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Send message"
                  >
                    {sending ? (
                      <Loader2
                        size={19}
                        className="animate-spin"
                      />
                    ) : (
                      <Send size={19} />
                    )}
                  </button>

                </form>

              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
