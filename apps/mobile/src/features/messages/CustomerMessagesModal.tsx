import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { defaultApiClient, queryKeys } from "@repo/api";
import { type CustomerMessage, type Order } from "@repo/schemas";
import { fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { customerInitials } from "../orders/orderListFormat";
import { fillReply, QUICK_REPLIES } from "../orders/sheetFormat";
import { isDemoBackend } from "../system/demoMode";
import { useAppTheme } from "../theme/ThemeContext";

export interface CustomerMessagesModalProps {
  visible: boolean;
  order: Order | null;
  onClose: () => void;
}

type IconName = keyof typeof Ionicons.glyphMap;

/** What the small mark under a seller's message says about delivery. */
export function deliveryMark(status: CustomerMessage["status"]): { icon: IconName; label: string } {
  if (status === "sending") return { icon: "time-outline", label: "Sending" };
  if (status === "sent") return { icon: "checkmark", label: "Sent" };
  return { icon: "checkmark-done", label: "Delivered" };
}

export function CustomerMessagesModal({ visible, order, onClose }: CustomerMessagesModalProps): React.JSX.Element | null {
  const [inputText, setInputText] = useState("");
  const queryClient = useQueryClient();
  const { isDark, colors } = useAppTheme();
  const demo = isDemoBackend();

  const orderId = order?.id ?? "";

  const { data: messages = [] } = useQuery({
    queryKey: queryKeys.messages.byOrder(orderId),
    queryFn: () => defaultApiClient.getOrderMessages(orderId),
    enabled: visible && !!orderId,
  });

  const sendMutation = useMutation<CustomerMessage, Error, { text: string }, { previous: CustomerMessage[] | undefined }>({
    mutationFn: (vars) =>
      defaultApiClient.sendMessage({
        orderId,
        text: vars.text,
        idempotencyKey: `msg_${Date.now()}_${Math.random()}`,
      }),
    onMutate: async ({ text }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.messages.byOrder(orderId) });
      const previous = queryClient.getQueryData<CustomerMessage[]>(queryKeys.messages.byOrder(orderId));

      const optimisticMsg: CustomerMessage = {
        id: `optimistic_${Date.now()}`,
        orderId,
        sender: "seller",
        text,
        timestamp: new Date().toISOString(),
        status: "sending",
      };

      queryClient.setQueryData<CustomerMessage[]>(queryKeys.messages.byOrder(orderId), [
        ...(previous ?? []),
        optimisticMsg,
      ]);

      return { previous };
    },
    onError: (_err, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.messages.byOrder(orderId), context.previous);
      }
      // Give the text back so nothing the seller wrote is lost.
      setInputText((current) => current || vars.text);
      void hapticFeedback.warning();
    },
    onSuccess: (deliveredMsg) => {
      void hapticFeedback.success();
      queryClient.setQueryData<CustomerMessage[]>(queryKeys.messages.byOrder(orderId), (old = []) =>
        old.map((m) => (m.id.startsWith("optimistic_") && m.text === deliveredMsg.text ? deliveredMsg : m)),
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.messages.byOrder(orderId) });
    },
  });

  if (!visible || !order) {
    return null;
  }

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    void hapticFeedback.buttonPress();
    setInputText("");
    sendMutation.mutate({ text: trimmed });
  };

  const canSend = inputText.trim().length > 0;
  const customerBubble = isDark ? colors.bgRaised : colors.bgSurface;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.bgOverlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.bgCanvas, borderColor: colors.borderSubtle }]}>
          <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
            <View style={[styles.avatar, { backgroundColor: colors.goldSubtle, borderColor: colors.gold }]}>
              <Text style={[styles.avatarText, { color: colors.gold }]}>{customerInitials(order.customer.name)}</Text>
            </View>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                {order.customer.name}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                {order.orderNumber} {"\u00B7"} {order.customer.phone}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void hapticFeedback.selection();
                onClose();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close messages"
              style={[styles.closeBtn, { backgroundColor: colors.bgRaised }]}
            >
              <Ionicons name="close" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          {demo ? (
            <View style={[styles.demo, { backgroundColor: colors.goldSubtle }]}>
              <Ionicons name="flask-outline" size={14} color={colors.gold} />
              <Text style={[styles.demoText, { color: colors.textPrimary }]}>
                Demo mode: messages stay in this app and don't reach the customer.
              </Text>
            </View>
          ) : null}

          <ScrollView style={styles.thread} contentContainerStyle={styles.threadContent}>
            {messages.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={30} color={colors.gold} />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No messages yet</Text>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Write below, or start from a quick reply.
                </Text>
              </View>
            ) : (
              messages.map((item) => {
                const isSeller = item.sender === "seller";
                const mark = deliveryMark(item.status);
                const time = new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                return (
                  <View key={item.id} style={[styles.bubbleWrap, isSeller ? styles.bubbleRight : styles.bubbleLeft]}>
                    <View
                      style={[
                        styles.bubble,
                        isSeller
                          ? [styles.bubbleSeller, { backgroundColor: colors.gold }]
                          : [styles.bubbleCustomer, { backgroundColor: customerBubble, borderColor: colors.borderSubtle }],
                      ]}
                    >
                      <Text style={[styles.messageText, { color: isSeller ? colors.textInverse : colors.textPrimary }]}>
                        {item.text}
                      </Text>
                    </View>
                    <View style={[styles.metaRow, isSeller ? styles.metaRight : null]}>
                      <Text style={[styles.metaText, { color: colors.textTertiary }]}>{time}</Text>
                      {isSeller ? (
                        <>
                          <Ionicons name={mark.icon} size={12} color={colors.textTertiary} />
                          <Text style={[styles.metaText, { color: colors.textTertiary }]}>{mark.label}</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.replies}
            keyboardShouldPersistTaps="handled"
          >
            {QUICK_REPLIES.map((reply) => (
              <Pressable
                key={reply.id}
                onPress={() => {
                  void hapticFeedback.selection();
                  setInputText(fillReply(reply.template, order));
                }}
                accessibilityRole="button"
                accessibilityLabel={`Quick reply: ${reply.title}`}
                style={[styles.replyChip, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}
              >
                <Text style={[styles.replyText, { color: colors.textPrimary }]}>{reply.title}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={[styles.composer, { borderTopColor: colors.borderSubtle }]}>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle, color: colors.textPrimary },
              ]}
              placeholder={`Message ${order.customer.name.split(" ")[0] ?? "the customer"}`}
              placeholderTextColor={colors.textTertiary}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={1000}
            />
            <Pressable
              onPress={handleSend}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: !canSend }}
              style={[styles.sendBtn, { backgroundColor: canSend ? colors.gold : colors.bgRaised }]}
            >
              <Ionicons name="arrow-up" size={20} color={canSend ? colors.textInverse : colors.textTertiary} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    height: "88%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 19,
  },
  subtitle: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: tokens.radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  demo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  demoText: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
  },
  thread: {
    flex: 1,
  },
  threadContent: {
    padding: 16,
    gap: 10,
  },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 40,
  },
  emptyTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  emptyText: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    textAlign: "center",
  },
  bubbleWrap: {
    maxWidth: "82%",
    gap: 4,
  },
  bubbleRight: {
    alignSelf: "flex-end",
  },
  bubbleLeft: {
    alignSelf: "flex-start",
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleSeller: {
    borderBottomRightRadius: 6,
  },
  bubbleCustomer: {
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  messageText: {
    fontFamily: fontFamilies.body,
    fontSize: 14.5,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  metaRight: {
    justifyContent: "flex-end",
  },
  metaText: {
    fontFamily: fontFamilies.body,
    fontSize: 11,
  },
  replies: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  replyChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  replyText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontFamily: fontFamilies.body,
    fontSize: 14.5,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
