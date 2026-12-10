import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Clock, Flag, Reply, Send, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ReportModal } from '../components/ReportModal';
import { MessageTicks, toMillis, type MessageTickStatus } from '../components/MessageTicks';
import { SwipeableMessageBubble } from '../components/SwipeableMessageBubble';
import {
  checkClientRateLimit,
  evaluateChatNumberAndLink,
  evaluateTextModeration,
} from '../utils/moderation';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import type { ChatMessage, ChatReplyRef, PrivateChat, UserProfile } from '../types';

export const PrivateChatRoomPage: React.FC = () => {
  const { chatId } = useParams<{ chatId: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    firebaseUser,
    profile,
    isAdmin,
    keywords,
    blockedUserIds,
    blockedByUserIds,
    moderationSettings,
    setActivePrivateChatId,
    setChatHeader,
    awardActivityXp,
  } = useAuth();

  const [chat, setChat] = useState<PrivateChat | null>(null);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reportMsg, setReportMsg] = useState<ChatMessage | null>(null);
  const [actionMenuMsgId, setActionMenuMsgId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatReplyRef | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastAckedReadKeyRef = useRef<string>('');

  const startReplyTo = (msg: ChatMessage, fallbackPartnerName: string) => {
    if (cannotMessage) return;
    const senderLabel =
      msg.senderId === firebaseUser?.uid
        ? t('chat.you')
        : msg.senderName || fallbackPartnerName || 'Member';
    setReplyingTo({
      messageId: msg.id,
      senderId: msg.senderId,
      senderName: senderLabel.slice(0, 80),
      text: msg.text.slice(0, 300),
    });
    setActionMenuMsgId(null);
    setTimeout(() => inputRef.current?.focus(), 40);
  };

  const scrollToMessage = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    window.setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === messageId ? null : prev));
    }, 1400);
  };

  useEffect(() => {
    setActivePrivateChatId(chatId || null);
    return () => {
      setActivePrivateChatId(null);
    };
  }, [chatId, setActivePrivateChatId]);

  useEffect(() => {
    if (!chatId || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const chatRef = doc(db, 'chats', chatId);

    const unsubChat = onSnapshot(
      chatRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = { id: snap.id, ...(snap.data() as Omit<PrivateChat, 'id'>) };
        setChat(data);

        const partnerId = data.participants.find((p) => p !== uid);
        if (partnerId) {
          getDoc(doc(db, 'users', partnerId))
            .then((uSnap) => {
              if (uSnap.exists()) setPartner(uSnap.data() as UserProfile);
            })
            .catch(() => {});
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `chats/${chatId}`)
    );

    const msgsQ = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );
    const unsubMsgs = onSnapshot(
      msgsQ,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
        );
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `chats/${chatId}/messages`)
    );

    return () => {
      unsubChat();
      unsubMsgs();
    };
  }, [chatId, firebaseUser]);

  // Mark messages delivered & read (blue ticks) whenever this room is open
  useEffect(() => {
    if (!chat || !chatId || !firebaseUser?.emailVerified || !profile || profile.isBanned) return;
    const uid = firebaseUser.uid;
    const lastMsgMs = toMillis(chat.lastMessageAt);
    const myReadMs = toMillis(chat.lastReadAt?.[uid]);
    const needsClearUnread = (chat.unreadCounts?.[uid] || 0) > 0;
    const needsReadTimestamp =
      !chat.lastReadAt?.[uid] ||
      (chat.lastMessageSenderId && chat.lastMessageSenderId !== uid && lastMsgMs > myReadMs);

    if (!needsClearUnread && !needsReadTimestamp) return;

    const key = `${chatId}_${lastMsgMs}_${chat.unreadCounts?.[uid] || 0}_${myReadMs}`;
    if (lastAckedReadKeyRef.current === key) return;
    lastAckedReadKeyRef.current = key;

    updateDoc(doc(db, 'chats', chatId), {
      [`unreadCounts.${uid}`]: 0,
      [`lastDeliveredAt.${uid}`]: serverTimestamp(),
      [`lastReadAt.${uid}`]: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }, [chat, chatId, firebaseUser, profile]);

  const partnerId = chat?.participants.find((p) => p !== firebaseUser?.uid) || '';
  const isBlocked = blockedUserIds.has(partnerId) || blockedByUserIds.has(partnerId);
  const cannotMessage = isBlocked || partner?.whoCanMessage === 'nobody';

  useEffect(() => {
    const title = partner?.name || (partnerId ? chat?.participantNames?.[partnerId] : '') || '...';
    const subtitle =
      partner && !partner.hideOnlineStatus
        ? partner.isOnline
          ? t('chat.online')
          : t('chat.offline')
        : partner?.numericId
        ? `ID: ${partner.numericId}`
        : undefined;
    setChatHeader({
      title,
      subtitle,
      to: partnerId ? `/profile/${partnerId}` : undefined,
      backTo: '/chats',
    });
    return () => {
      setChatHeader(null);
    };
  }, [partner, chat, partnerId, setChatHeader, t]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !chatId || !text.trim()) return;
    setErrorMsg(null);

    if (cannotMessage) {
      setErrorMsg(t('chat.messageBlocked'));
      return;
    }

    const trimmed = text.trim();

    if (!isAdmin && evaluateChatNumberAndLink(trimmed).blocked) {
      setErrorMsg(t('chat.numberOrLinkAdminOnly'));
      return;
    }

    if (!checkClientRateLimit('private_msg', 12, 20_000)) {
      setErrorMsg(t('createPost.rateLimitError'));
      return;
    }

    const mod = evaluateTextModeration(trimmed, keywords);

    // Block sexual content immediately before sending
    if (mod.hasSexualContent) {
      setErrorMsg(t('createPost.moderationBlocked'));
      try {
        await addDoc(collection(db, 'moderationLogs'), {
          userId: firebaseUser.uid,
          userNumericId: profile.numericId,
          contentType: 'private_chat_blocked',
          contentPreview: trimmed.slice(0, 300),
          matchedKeywords: mod.matchedPhrases.slice(0, 10),
          severity: 'severe',
          actionTaken: 'blocked_sexual_chat',
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
      return;
    }

    setSending(true);
    try {
      const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
      const batch = writeBatch(db);
      batch.set(msgRef, {
        senderId: firebaseUser.uid,
        senderName: profile.name,
        text: trimmed,
        ...(replyingTo ? { replyTo: replyingTo } : {}),
        deletedFor: [],
        isFlagged: mod.flagged,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'chats', chatId), {
        lastMessage: trimmed.slice(0, 120),
        lastMessageSenderId: firebaseUser.uid,
        lastMessageAt: serverTimestamp(),
        [`unreadCounts.${partnerId}`]: increment(1),
        [`lastDeliveredAt.${firebaseUser.uid}`]: serverTimestamp(),
        [`lastReadAt.${firebaseUser.uid}`]: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      // If illegal deals or banned words detected, create Admin high-priority flaggedChats alert
      if (mod.flagged) {
        await addDoc(collection(db, 'flaggedChats'), {
          userId: firebaseUser.uid,
          userName: profile.name,
          userNumericId: profile.numericId,
          chatType: 'private',
          chatId,
          messageId: msgRef.id,
          messageText: trimmed,
          matchedKeywords: mod.matchedPhrases.slice(0, 10),
          status: 'open',
          createdAt: serverTimestamp(),
        });

        const nextStrikes = (profile.strikes || 0) + 1;
        const shouldBan =
          mod.severity === 'severe' || nextStrikes >= (moderationSettings.banThreshold || 3);
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          strikes: nextStrikes,
          isBanned: shouldBan,
          banReason: shouldBan ? `Auto-moderation chat: ${mod.matchedPhrases.join(', ')}` : '',
          updatedAt: serverTimestamp(),
        });
      } else {
        void awardActivityXp(3, 'xp_private_chat', 15_000);
      }

      setText('');
      setReplyingTo(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteForSelf = async (messageId: string) => {
    setActionMenuMsgId(null);
    if (!chatId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'chats', chatId, 'messages', messageId), {
        deletedFor: arrayUnion(firebaseUser.uid),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
    }
  };

  const handleAdminDeleteMessage = async (messageId: string) => {
    setActionMenuMsgId(null);
    if (!chatId || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'chats', chatId, 'messages', messageId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chats/${chatId}/messages/${messageId}`);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto flex-1 min-h-0 flex flex-col bg-white md:border md:border-[#E4E8E5] md:rounded-2xl overflow-hidden">
      {/* 7-day auto clear notice */}
      <div className="shrink-0 bg-[#FEFCE8] border-b border-[#FDE68A] px-4 py-2 flex items-center gap-2 text-[11px] text-[#92400E]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{t('chat.autoClearNotice')}</span>
      </div>

      {/* Messages */}
      <div
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-4 space-y-2.5 bg-[#F7F8F6]"
        onClick={() => {
          if (actionMenuMsgId) setActionMenuMsgId(null);
        }}
      >
        {messages
          .filter((m) => !(m.deletedFor || []).includes(firebaseUser?.uid || ''))
          .map((msg) => {
            const isMine = msg.senderId === firebaseUser?.uid;
            const showActionMenu = actionMenuMsgId === msg.id;
            const msgMs = toMillis(msg.createdAt);
            const partnerReadMs = toMillis(chat?.lastReadAt?.[partnerId]);
            const partnerDeliveredMs = toMillis(chat?.lastDeliveredAt?.[partnerId]);
            let tickStatus: MessageTickStatus = 'sent';
            if (msgMs > 0) {
              if (partnerReadMs >= msgMs) {
                tickStatus = 'read';
              } else if (partnerDeliveredMs >= msgMs) {
                tickStatus = 'delivered';
              }
            }
            const timeLabel =
              msgMs > 0
                ? new Intl.DateTimeFormat(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(msgMs))
                : '';
            const partnerDisplayName =
              partner?.name || (partnerId ? chat?.participantNames?.[partnerId] : '') || 'Member';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <SwipeableMessageBubble
                  id={`msg-${msg.id}`}
                  isMine={isMine}
                  highlighted={highlightedMsgId === msg.id}
                  onReply={() => startReplyTo(msg, partnerDisplayName)}
                  onLongPress={() => setActionMenuMsgId(msg.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setActionMenuMsgId(msg.id);
                  }}
                  onBubbleClick={(e) => {
                    if (showActionMenu) e.stopPropagation();
                  }}
                  className={`max-w-[78%] rounded-2xl px-3 py-1.5 text-sm select-none ${
                    isMine
                      ? 'bg-[#0B5D46] text-white'
                      : 'bg-white border border-[#E4E8E5] text-[#111916]'
                  } ${showActionMenu ? 'ring-2 ring-[#0B5D46]/40 scale-[0.99]' : ''}`}
                >
                  {msg.replyTo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        scrollToMessage(msg.replyTo!.messageId);
                      }}
                      className={`w-full text-left mb-1.5 px-2.5 py-1.5 rounded-xl border-l-2 text-xs transition-colors ${
                        isMine
                          ? 'bg-black/20 border-[#F6C86E] hover:bg-black/30'
                          : 'bg-[#F1F4F2] border-[#0B5D46] hover:bg-[#E7ECE9]'
                      }`}
                    >
                      <p
                        className={`font-semibold text-[11px] truncate ${
                          isMine ? 'text-[#F6C86E]' : 'text-[#0B5D46]'
                        }`}
                      >
                        {msg.replyTo.senderName}
                      </p>
                      <p
                        className={`text-[11px] line-clamp-1 break-all ${
                          isMine ? 'text-white/85' : 'text-[#5C6963]'
                        }`}
                      >
                        {msg.replyTo.text}
                      </p>
                    </button>
                  )}

                  <div className="flex flex-wrap items-end gap-x-2 gap-y-0.5">
                    <p className="min-w-0 max-w-full whitespace-pre-wrap break-words leading-snug">
                      {msg.text}
                    </p>
                    <div
                      className={`ml-auto flex items-center gap-1 text-[10px] leading-none shrink-0 pb-0.5 ${
                        isMine ? 'text-white/75' : 'text-[#7A8680]'
                      }`}
                    >
                      {timeLabel && <span className="font-mono-tabular">{timeLabel}</span>}
                      {isMine ? (
                        <MessageTicks status={tickStatus} />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReportMsg(msg);
                          }}
                          title={t('feed.report')}
                          aria-label={t('feed.report')}
                          className="p-0.5 hover:opacity-100"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleAdminDeleteMessage(msg.id);
                          }}
                          title={t('admin.deleteMessage')}
                          aria-label={t('admin.deleteMessage')}
                          className={`p-0.5 rounded transition-opacity hover:opacity-80 ${
                            isMine ? 'text-[#FECACA]' : 'text-[#B91C1C]'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  {msg.isFlagged && (
                    <p className="mt-0.5 text-[10px] opacity-80">{t('chat.flaggedWarning')}</p>
                  )}
                </SwipeableMessageBubble>

                {showActionMenu && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 bg-white border border-[#E4E8E5] rounded-xl p-1 shadow-md z-10"
                  >
                    {!cannotMessage && (
                      <button
                        type="button"
                        onClick={() => startReplyTo(msg, partnerDisplayName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] text-[#0B5D46] text-xs font-semibold hover:bg-[#D1FAE5] min-h-[34px]"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        <span>{t('chat.reply')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteForSelf(msg.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] min-h-[34px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('chat.deleteForMe')}</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleAdminDeleteMessage(msg.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] min-h-[34px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('admin.deleteMessage')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActionMenuMsgId(null)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#5C6963] hover:bg-[#F7F8F6] min-h-[34px]"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 p-2.5 sm:p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] border-t border-[#E4E8E5] bg-white">
        {errorMsg && <p className="mb-2 text-xs text-[#B91C1C]">{errorMsg}</p>}
        {cannotMessage ? (
          <p className="text-xs text-center text-[#5C6963] py-2">{t('chat.messageBlocked')}</p>
        ) : (
          <>
            {replyingTo && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#F7F8F6] border border-[#E4E8E5] border-l-4 border-l-[#0B5D46] px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#0B5D46] truncate">
                    {t('chat.replyingTo', { name: replyingTo.senderName })}
                  </p>
                  <p className="text-xs text-[#5C6963] truncate">{replyingTo.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  aria-label={t('chat.cancelReply')}
                  className="p-1.5 rounded-lg text-[#5C6963] hover:bg-[#E4E8E5]/60 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                maxLength={1500}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={t('chat.typeMessage')}
                className="flex-1 min-w-0 rounded-xl border border-[#D4DCD7] px-3.5 py-2.5 text-base sm:text-sm min-h-[44px] focus:outline-none focus:border-[#0B5D46]"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="px-4 rounded-xl bg-[#0B5D46] text-white flex items-center justify-center disabled:opacity-50 min-h-[44px] min-w-[44px] shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>

      <ReportModal
        isOpen={!!reportMsg}
        onClose={() => setReportMsg(null)}
        targetType="chat_message"
        targetId={`${chatId}_${reportMsg?.id || ''}`}
        targetOwnerId={reportMsg?.senderId}
      />
    </div>
  );
};
