import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addDoc,
  arrayUnion,
  collection,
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
import { Clock, Flag, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ReportModal } from '../components/ReportModal';
import { MessageTicks, toMillis, type MessageTickStatus } from '../components/MessageTicks';
import {
  checkClientRateLimit,
  evaluateChatNumberAndLink,
  evaluateTextModeration,
} from '../utils/moderation';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import type { ChatMessage, PrivateChat, UserProfile } from '../types';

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

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastAckedReadKeyRef = useRef<string>('');

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const handleBubblePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    msgId: string
  ) => {
    clearLongPress();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      setActionMenuMsgId(msgId);
      longPressTimerRef.current = null;
    }, 480);
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pressStartRef.current) return;
    const dx = Math.abs(e.clientX - pressStartRef.current.x);
    const dy = Math.abs(e.clientY - pressStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  useEffect(() => {
    return () => clearLongPress();
  }, []);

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

  return (
    <div className="w-full max-w-3xl mx-auto flex-1 min-h-0 flex flex-col bg-white md:border md:border-[#E4E8E5] md:rounded-2xl overflow-hidden">
      {/* 7-day auto clear notice */}
      <div className="shrink-0 bg-[#FEFCE8] border-b border-[#FDE68A] px-4 py-2 flex items-center gap-2 text-[11px] text-[#92400E]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{t('chat.autoClearNotice')}</span>
      </div>

      {/* Messages */}
      <div
        className="flex-1 min-h-0 overflow-y-auto p-3.5 md:p-4 space-y-2.5 bg-[#F7F8F6]"
        onClick={() => {
          if (actionMenuMsgId) setActionMenuMsgId(null);
        }}
      >
        {messages
          .filter((m) => !(m.deletedFor || []).includes(firebaseUser?.uid || ''))
          .map((msg) => {
            const isMine = msg.senderId === firebaseUser?.uid;
            const showDeleteOption = actionMenuMsgId === msg.id;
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
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  onPointerDown={(e) => handleBubblePointerDown(e, msg.id)}
                  onPointerMove={handleBubblePointerMove}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setActionMenuMsgId(msg.id);
                  }}
                  onClick={(e) => {
                    if (showDeleteOption) e.stopPropagation();
                  }}
                  className={`max-w-[78%] rounded-2xl px-3 py-1.5 text-sm select-none transition-transform ${
                    isMine
                      ? 'bg-[#0B5D46] text-white'
                      : 'bg-white border border-[#E4E8E5] text-[#111916]'
                  } ${showDeleteOption ? 'ring-2 ring-[#B91C1C]/40 scale-[0.99]' : ''}`}
                >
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
                          onClick={() => setReportMsg(msg)}
                          title={t('feed.report')}
                          className="hover:opacity-100"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  {msg.isFlagged && (
                    <p className="mt-0.5 text-[10px] opacity-80">{t('chat.flaggedWarning')}</p>
                  )}
                </div>

                {showDeleteOption && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1.5 inline-flex items-center gap-1.5 bg-white border border-[#E4E8E5] rounded-xl p-1 shadow-md z-10"
                  >
                    <button
                      type="button"
                      onClick={() => handleDeleteForSelf(msg.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] min-h-[34px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('chat.deleteForMe')}</span>
                    </button>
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
      <div className="shrink-0 p-3 border-t border-[#E4E8E5] bg-white">
        {errorMsg && <p className="mb-2 text-xs text-[#B91C1C]">{errorMsg}</p>}
        {cannotMessage ? (
          <p className="text-xs text-center text-[#5C6963] py-2">{t('chat.messageBlocked')}</p>
        ) : (
          <>
            {!isAdmin && (
              <p className="mb-1.5 text-[11px] text-[#5C6963]">{t('chat.noNumberOrLinkHint')}</p>
            )}
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                maxLength={1500}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={t('chat.typeMessage')}
                className="flex-1 rounded-xl border border-[#D4DCD7] px-3.5 py-2.5 text-sm min-h-[44px] focus:outline-none focus:border-[#0B5D46]"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="px-4 rounded-xl bg-[#0B5D46] text-white flex items-center justify-center disabled:opacity-50 min-h-[44px] min-w-[44px]"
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
