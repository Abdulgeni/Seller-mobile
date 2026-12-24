import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Order, PaymentProvider, PaymentTransaction } from "@repo/schemas";
import { Button, fontFamilies, hapticFeedback, Input, tokens } from "@repo/ui";
import { formatOrderTotal } from "../orders/orderListFormat";
import { failureText, normalisePhone, PROVIDERS, providerLabel } from "../orders/sheetFormat";
import { isDemoBackend } from "../system/demoMode";
import { useAppTheme } from "../theme/ThemeContext";
import { defaultPaymentService } from "./paymentService";

export interface PaymentSheetModalProps {
  order: Order;
  visible: boolean;
  onClose: () => void;
  onSuccess: (tx: PaymentTransaction) => void;
}

type Status = "IDLE" | "SENDING" | "PENDING" | "WAITING" | "SUCCESS" | "FAILED";

// How long to keep asking the provider before handing control back to the seller.
const POLL_EVERY_MS = 2000;
const POLL_ATTEMPTS = 5;

// The amount sits on the Emerald hero, as on the dashboard, in day and night.
const hero = tokens.colors.dark;

export function PaymentSheetModal({ order, visible, onClose, onSuccess }: PaymentSheetModalProps): React.JSX.Element {
  const { colors } = useAppTheme();
  const demo = isDemoBackend();
  const [provider, setProvider] = useState<PaymentProvider>("TELEBIRR");
  const [phone, setPhone] = useState(order.customer.phone);
  const [phoneError, setPhoneError] = useState<string | undefined>(undefined);
  const [accountNumber, setAccountNumber] = useState("");
  const [status, setStatus] = useState<Status>("IDLE");
  const [completedTx, setCompletedTx] = useState<PaymentTransaction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    },
    [],
  );

  const busy = status === "SENDING" || status === "PENDING";

  const settle = (tx: PaymentTransaction | null, fallback?: string) => {
    if (tx?.state === "SUCCESS") {
      setStatus("SUCCESS");
      setCompletedTx(tx);
      onSuccess(tx);
      void hapticFeedback.success();
      return true;
    }
    if (tx && tx.state !== "PENDING") {
      setStatus("FAILED");
      setErrorMessage(failureText(tx, fallback));
      void hapticFeedback.warning();
      return true;
    }
    return false;
  };

  // Ask for the result a few times; if there is still no answer, say so instead of guessing.
  const poll = (attempt: number) => {
    pollTimer.current = setTimeout(async () => {
      try {
        const latest = await defaultPaymentService.recoverActivePayment();
        if (settle(latest)) return;
      } catch {
        // A failed check is treated like no answer yet.
      }
      if (attempt + 1 < POLL_ATTEMPTS) poll(attempt + 1);
      else setStatus("WAITING");
    }, POLL_EVERY_MS);
  };

  const handleSend = async () => {
    const formatted = normalisePhone(phone);
    if (!formatted) {
      setPhoneError("Enter a mobile number, e.g. 0911 234 567 or +251 911 234 567");
      void hapticFeedback.warning();
      return;
    }
    setPhoneError(undefined);
    void hapticFeedback.selection();
    setStatus("SENDING");
    setErrorMessage(null);

    try {
      const tx = await defaultPaymentService.initiatePayment({
        orderId: order.id,
        vendorId: order.vendorId,
        amount: order.total,
        currency: order.currency,
        customerPhone: formatted,
        provider,
        accountNumber: provider === "CBE" ? accountNumber || undefined : undefined,
        idempotencyKey: `pay_${order.id}_${provider}_${Date.now()}`,
      });
      if (!settle(tx, "The request was not accepted.")) {
        setStatus("PENDING");
        poll(0);
      }
    } catch (err: unknown) {
      setStatus("FAILED");
      setErrorMessage(err instanceof Error ? err.message : "The payment request could not be sent.");
      void hapticFeedback.warning();
    }
  };

  const handleCheckAgain = async () => {
    setStatus("PENDING");
    try {
      const latest = await defaultPaymentService.recoverActivePayment();
      if (!settle(latest)) setStatus("WAITING");
    } catch {
      setStatus("WAITING");
    }
  };

  const handleShareReceipt = async () => {
    if (!completedTx) return;
    void hapticFeedback.selection();
    await Share.share({
      title: `Receipt - ${order.orderNumber}`,
      message: defaultPaymentService.formatReceiptText(completedTx, { demo }),
    });
  };

  const close = () => {
    if (busy) return;
    onClose();
  };

  const detailRow = (label: string, value: string, last = false) => (
    <View style={[styles.detailRow, last ? null : { borderBottomColor: colors.borderSubtle, borderBottomWidth: 1 }]}>
      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: colors.textPrimary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );

  const notice = (icon: keyof typeof Ionicons.glyphMap, text: string, tone: "gold" | "critical" | "neutral") => {
    const tint = tone === "gold" ? colors.gold : tone === "critical" ? colors.critical : colors.textSecondary;
    const bg = tone === "gold" ? colors.goldSubtle : tone === "critical" ? colors.criticalSubtle : colors.bgRaised;
    return (
      <View style={[styles.notice, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={16} color={tint} />
        <Text style={[styles.noticeText, { color: colors.textPrimary }]}>{text}</Text>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View style={[styles.backdrop, { backgroundColor: colors.bgOverlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.bgCanvas, borderColor: colors.borderSubtle }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: colors.gold }]}>ORDER {order.orderNumber}</Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {status === "SUCCESS" ? "Payment received" : "Collect payment"}
              </Text>
            </View>
            <Pressable
              onPress={close}
              disabled={busy}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.closeBtn, { backgroundColor: colors.bgRaised, opacity: busy ? 0.4 : 1 }]}
            >
              <Ionicons name="close" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {demo ? notice("flask-outline", "Demo mode: no prompt reaches a real phone and no money moves.", "gold") : null}

            <View style={[styles.amountCard, { backgroundColor: hero.bgCanvas, borderColor: "rgba(212, 175, 106, 0.3)" }]}>
              <Text style={[styles.amountLabel, { color: hero.gold }]}>
                {status === "SUCCESS" ? "PAID" : "AMOUNT DUE"}
              </Text>
              <Text style={[styles.amount, { color: hero.textPrimary }]}>{formatOrderTotal(order.currency, order.total)}</Text>
              <Text style={[styles.amountNote, { color: hero.textSecondary }]}>{order.customer.name}</Text>
            </View>

            {status === "SUCCESS" && completedTx ? (
              <>
                <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
                  <View style={styles.successRow}>
                    <View style={[styles.successIcon, { backgroundColor: colors.accentSubtle }]}>
                      <Ionicons name="checkmark" size={20} color={colors.accent} />
                    </View>
                    <Text style={[styles.successText, { color: colors.textPrimary }]}>
                      Approved by the customer on {providerLabel(completedTx.provider)}
                    </Text>
                  </View>
                  {detailRow("Reference", completedTx.providerReference ?? completedTx.checkoutRequestId)}
                  {detailRow("Phone", completedTx.customerPhone)}
                  {detailRow("Time", new Date(completedTx.completedAt ?? completedTx.initiatedAt).toLocaleString(), true)}
                </View>
                <Button title="Share receipt" variant="outline" onPress={handleShareReceipt} />
                <Button title="Done" variant="gold" size="lg" onPress={onClose} />
              </>
            ) : (
              <>
                <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>PAY WITH</Text>
                <View style={styles.providerRow}>
                  {PROVIDERS.map((p) => {
                    const selected = provider === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        disabled={busy}
                        onPress={() => {
                          void hapticFeedback.selection();
                          setProvider(p.id);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled: busy }}
                        style={[
                          styles.providerChip,
                          {
                            backgroundColor: selected ? colors.gold : colors.bgSurface,
                            borderColor: selected ? colors.gold : colors.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.providerText,
                            { color: selected ? colors.textInverse : colors.textPrimary },
                            selected ? styles.bold : null,
                          ]}
                        >
                          {p.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.hint, { color: colors.textSecondary }]}>
                  The customer gets a request on their phone and approves it with their {providerLabel(provider)} PIN.
                </Text>

                <Input
                  label="Customer's mobile number"
                  value={phone}
                  onChangeText={(text) => {
                    setPhone(text);
                    if (phoneError) setPhoneError(undefined);
                  }}
                  placeholder="0911 234 567"
                  keyboardType="phone-pad"
                  editable={!busy}
                  error={phoneError}
                />

                {provider === "CBE" ? (
                  <Input
                    label="CBE account number (optional)"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    placeholder="Only if the customer pays from an account"
                    keyboardType="number-pad"
                    editable={!busy}
                  />
                ) : null}

                {status === "PENDING" ? (
                  <View style={[styles.notice, { backgroundColor: colors.bgRaised }]}>
                    <ActivityIndicator size="small" color={colors.gold} />
                    <Text style={[styles.noticeText, { color: colors.textPrimary }]}>
                      Waiting for the customer to approve on their phone.
                    </Text>
                  </View>
                ) : null}
                {status === "WAITING"
                  ? notice(
                      "time-outline",
                      "No answer yet. The customer may still approve. Check again in a moment, or close and come back to this order.",
                      "neutral",
                    )
                  : null}
                {status === "FAILED" && errorMessage ? notice("alert-circle-outline", errorMessage, "critical") : null}

                {status === "WAITING" ? (
                  <Button title="Check again" variant="gold" size="lg" onPress={handleCheckAgain} />
                ) : (
                  <Button
                    title={
                      status === "SENDING"
                        ? "Sending request"
                        : status === "PENDING"
                          ? "Waiting for approval"
                          : status === "FAILED"
                            ? "Try again"
                            : `Send ${providerLabel(provider)} request`
                    }
                    variant="gold"
                    size="lg"
                    loading={busy}
                    disabled={busy}
                    onPress={handleSend}
                  />
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "92%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingTop: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 24,
    letterSpacing: -0.4,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: tokens.radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 20,
    paddingBottom: 36,
    gap: 14,
  },
  amountCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 4,
  },
  amountLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  amount: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 34,
    letterSpacing: -0.6,
  },
  amountNote: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
  },
  sectionLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginBottom: -4,
  },
  providerRow: {
    flexDirection: "row",
    gap: 8,
  },
  providerChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  providerText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
  bold: {
    fontFamily: fontFamilies.bodyBold,
  },
  hint: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 14,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  successRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  successIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  successText: {
    flex: 1,
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingBottom: 10,
  },
  detailLabel: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
  },
  detailValue: {
    flexShrink: 1,
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
});
