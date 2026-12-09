import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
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
  formatMuteUntil,
  isLifetimeGroupMute,
  isUserCurrentlyMutedInGroup,
} from '../utils/moderation';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import type { ChatMessage, GroupReceipt } from '../types';

export const GroupChatPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {
    firebaseUser,
    profile,
    isAdmin,
    keywords,
    blockedUserIds,
    blockedByUserIds,
    moderationSettings,
    markGroupChatRead,
    setGroupChatOpen,
    setChatHeader,
    awardActivityXp,
    branding,
  } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [receipts, setReceipts] = useState<GroupReceipt[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reportMsg, setReportMsg] = useState<ChatMessage | null>(null);
  const [actionMenuMsgId, setActionMenuMsgId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lang = i18n.language === 'en' ? 'en' : 'ml';
  const isMutedNow = isUserCurrentlyMutedInGroup(profile, nowMs);
  const isLifetimeMuted = isLifetimeGroupMute(profile);

  useEffect(() => {
    if (!profile?.isMutedInGroup) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [profile?.isMutedInGroup, profile?.groupMutedUntil]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastGroupReceiptAckRef = useRef<string>('');

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const handleBubblePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    msgId: string,
    canDelete: boolean
  ) => {
    if (!canDelete) return;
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
    setGroupChatOpen(true);
    markGroupChatRead();
    return () => {
      markGroupChatRead();
      setGroupChatOpen(false);
    };
  }, [setGroupChatOpen, markGroupChatRead]);

  useEffect(() => {
    setChatHeader({
      title: t('chat.groupChatTitle'),
      subtitle: branding.siteName,
    });
    return () => {
      setChatHeader(null);
    };
  }, [setChatHeader, t, branding.siteName]);

  useEffect(() => {
    if (!firebaseUser) return;
    const q = query(
      collection(db, 'groupChat', 'main', 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }));
        setMessages(docs);
        const latestMs = docs.reduce((max, m) => {
          const ts =
            m.createdAt instanceof Date
              ? m.createdAt.getTime()
              : m.createdAt &&
                'toMillis' in m.createdAt &&
                typeof m.createdAt.toMillis === 'function'
              ? m.createdAt.toMillis()
              : 0;
          return Math.max(max, ts);
        }, Date.now());
        markGroupChatRead(latestMs);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'groupChat/main/messages')
    );

    const receiptsQ = query(collection(db, 'groupChat', 'main', 'receipts'), limit(100));
    const unsubReceipts = onSnapshot(
      receiptsQ,
      (snap) => {
        setReceipts(snap.docs.map((d) => d.data() as GroupReceipt));
      },
      () => {}
    );

    return () => {
      unsub();
      unsubReceipts();
    };
  }, [firebaseUser, markGroupChatRead]);

  // Write current user's delivered & read timestamp for group chat whenever open or new message arrives
  useEffect(() => {
    if (!firebaseUser?.emailVerified || !profile || profile.isBanned) return;
    const uid = firebaseUser.uid;
    const latestOtherMs = messages.reduce((max, m) => {
      if (!m.senderId || m.senderId === uid) return max;
      return Math.max(max, toMillis(m.createdAt));
    }, 0);

    const key = `${uid}_${latestOtherMs}`;
    if (lastGroupReceiptAckRef.current === key) return;
    lastGroupReceiptAckRef.current = key;

    setDoc(
      doc(db, 'groupChat', 'main', 'receipts', uid),
      {
        uid,
        lastDeliveredAt: serverTimestamp(),
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  }, [firebaseUser, profile, messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !text.trim()) return;
    setErrorMsg(null);

    if (isUserCurrentlyMutedInGroup(profile)) {
      setErrorMsg(t('chat.mutedNotice'));
      return;
    }

    const trimmed = text.trim();

    if (!isAdmin && evaluateChatNumberAndLink(trimmed).blocked) {
      setErrorMsg(t('chat.numberOrLinkAdminOnly'));
      return;
    }

    if (!checkClientRateLimit('group_msg', 10, 20_000)) {
      setErrorMsg(t('createPost.rateLimitError'));
      return;
    }

    const mod = evaluateTextModeration(trimmed, keywords);

    if (mod.hasSexualContent) {
      setErrorMsg(t('createPost.moderationBlocked'));
      try {
        await addDoc(collection(db, 'moderationLogs'), {
          userId: firebaseUser.uid,
          userNumericId: profile.numericId,
          contentType: 'group_chat_blocked',
          contentPreview: trimmed.slice(0, 300),
          matchedKeywords: mod.matchedPhrases.slice(0, 10),
          severity: 'severe',
          actionTaken: 'blocked_sexual_group_chat',
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
      return;
    }

    setSending(true);
    try {
      const msgRef = await addDoc(collection(db, 'groupChat', 'main', 'messages'), {
        senderId: firebaseUser.uid,
        senderName: profile.name,
        senderNumericId: profile.numericId,
        senderAvatar: profile.avatarUrl || '',
        senderLevel: profile.level || 1,
        text: trimmed,
        isFlagged: mod.flagged,
        createdAt: serverTimestamp(),
      });

      if (mod.flagged) {
        await addDoc(collection(db, 'flaggedChats'), {
          userId: firebaseUser.uid,
          userName: profile.name,
          userNumericId: profile.numericId,
          chatType: 'group',
          chatId: 'main',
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
          banReason: shouldBan ? `Auto-moderation group chat: ${mod.matchedPhrases.join(', ')}` : '',
          updatedAt: serverTimestamp(),
        });
      } else {
        void awardActivityXp(3, 'xp_group_chat', 15_000);
      }

      setText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'groupChat/main/messages');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    setActionMenuMsgId(null);
    try {
      await deleteDoc(doc(db, 'groupChat', 'main', 'messages', msgId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `groupChat/main/messages/${msgId}`);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto flex-1 min-h-0 flex flex-col bg-white md:border md:border-[#E4E8E5] md:rounded-2xl overflow-hidden">
      {/* Auto-clear 7 day notice */}
      <div className="shrink-0 bg-[#FEFCE8] border-b border-[#FDE68A] px-4 py-2 flex items-center gap-2 text-[11px] text-[#92400E]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{t('chat.autoClearNotice')}</span>
      </div>

      {/* Messages */}
      <div
        className="flex-1 min-h-0 overflow-y-auto p-3.5 md:p-4 space-y-3 bg-[#F7F8F6]"
        onClick={() => {
          if (actionMenuMsgId) setActionMenuMsgId(null);
        }}
      >
        {messages
          .filter((m) => !blockedUserIds.has(m.senderId) && !blockedByUserIds.has(m.senderId))
          .map((msg) => {
            const isMine = msg.senderId === firebaseUser?.uid;
            const canDelete = isMine || isAdmin;
            const showDeleteOption = actionMenuMsgId === msg.id && canDelete;
            const msgMs = toMillis(msg.createdAt);
            let tickStatus: MessageTickStatus = 'sent';
            if (isMine && msgMs > 0) {
              const otherReceipts = receipts.filter((r) => r.uid !== firebaseUser?.uid);
              if (otherReceipts.some((r) => toMillis(r.lastReadAt) >= msgMs)) {
                tickStatus = 'read';
              } else if (otherReceipts.some((r) => toMillis(r.lastDeliveredAt) >= msgMs)) {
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
              <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div
                  onPointerDown={(e) => handleBubblePointerDown(e, msg.id, canDelete)}
                  onPointerMove={handleBubblePointerMove}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onContextMenu={(e) => {
                    if (canDelete) {
                      e.preventDefault();
                      setActionMenuMsgId(msg.id);
                    }
                  }}
                  onClick={(e) => {
                    if (showDeleteOption) e.stopPropagation();
                  }}
                  className={`max-w-[82%] rounded-2xl px-3 py-1.5 text-sm select-none transition-transform ${
                    isMine
                      ? 'bg-[#0B5D46] text-white'
                      : 'bg-white border border-[#E4E8E5] text-[#111916]'
                  } ${showDeleteOption ? 'ring-2 ring-[#B91C1C]/40 scale-[0.99]' : ''}`}
                >
                  <div className="mb-0.5 flex items-center gap-1.5 text-[11px] leading-tight">
                    <Link
                      to={`/profile/${msg.senderId}`}
                      className={`font-semibold hover:underline ${
                        isMine ? 'text-[#F6C86E]' : 'text-[#0B5D46]'
                      }`}
                    >
                      {msg.senderName || (isMine ? profile?.name : '') || (msg.senderNumericId ? `ID: ${msg.senderNumericId}` : 'Member')}
                    </Link>
                    <span className={isMine ? 'text-white/75' : 'text-[#5C6963]'}>
                      Lv{msg.senderLevel || 1}
                    </span>
                  </div>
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
                          aria-label={t('feed.report')}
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
                      onClick={() => handleDeleteMessage(msg.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold hover:bg-[#FEE2E2] min-h-[34px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('common.delete')}</span>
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
        {isMutedNow ? (
          <p className="text-xs font-medium text-center text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl py-2.5 px-3">
            {isLifetimeMuted
              ? t('chat.mutedLifetimeNotice')
              : t('chat.mutedUntilNotice', {
                  until: formatMuteUntil(profile?.groupMutedUntil, lang),
                })}
          </p>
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
        targetType="group_message"
        targetId={reportMsg?.id || ''}
        targetOwnerId={reportMsg?.senderId}
      />
    </div>
  );
};
