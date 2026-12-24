import React from "react";
import { Alert, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { type Order } from "@repo/schemas";
import { Button, fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { statusTitle } from "./orderDetailFormat";
import { packingSlipText, unitCount } from "./sheetFormat";
import { useAppTheme } from "../theme/ThemeContext";

export interface PackingSlipExportModalProps {
  order: Order;
  visible: boolean;
  onClose: () => void;
}

// The slip is a paper document, so it keeps the Ivory palette in day and night.
const paper = tokens.colors.light;

export function PackingSlipExportModal({ order, visible, onClose }: PackingSlipExportModalProps): React.JSX.Element | null {
  const { colors } = useAppTheme();

  if (!visible) {
    return null;
  }

  const units = unitCount(order);

  const handleShare = async () => {
    void hapticFeedback.selection();
    try {
      await Share.share({ title: `Packing slip - ${order.orderNumber}`, message: packingSlipText(order) });
    } catch {
      Alert.alert("Couldn't share", "The packing slip could not be shared. Try again.");
    }
  };

  const close = () => {
    void hapticFeedback.selection();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View style={[styles.backdrop, { backgroundColor: colors.bgOverlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.bgCanvas, borderColor: colors.borderSubtle }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: colors.gold }]}>{statusTitle(order.status).toUpperCase()}</Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Packing slip</Text>
            </View>
            <Pressable
              onPress={close}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close packing slip"
              style={[styles.closeBtn, { backgroundColor: colors.bgRaised }]}
            >
              <Ionicons name="close" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <View style={[styles.paper, { backgroundColor: paper.bgSurface, borderColor: paper.borderStrong }]}>
              <View style={styles.brandRow}>
                <Text style={[styles.brand, { color: paper.gold }]}>{"\u06DE"} HALAL MARKET</Text>
                <Text style={[styles.docTitle, { color: paper.textSecondary }]}>PACKING SLIP</Text>
              </View>

              <View style={[styles.rule, { backgroundColor: paper.borderSubtle }]} />

              <View style={styles.metaRow}>
                <View style={styles.metaCol}>
                  <Text style={[styles.metaLabel, { color: paper.textTertiary }]}>ORDER</Text>
                  <Text style={[styles.metaValue, { color: paper.textPrimary }]}>{order.orderNumber}</Text>
                </View>
                <View style={[styles.metaCol, styles.metaRight]}>
                  <Text style={[styles.metaLabel, { color: paper.textTertiary }]}>DATE</Text>
                  <Text style={[styles.metaValue, { color: paper.textPrimary }]}>
                    {new Date(order.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              </View>

              <View style={[styles.shipTo, { backgroundColor: paper.bgRaised }]}>
                <Text style={[styles.metaLabel, { color: paper.textTertiary }]}>SHIP TO</Text>
                <Text style={[styles.recipient, { color: paper.textPrimary }]}>{order.customer.name}</Text>
                <View style={styles.contactRow}>
                  <Ionicons name="call-outline" size={13} color={paper.textSecondary} />
                  <Text style={[styles.contact, { color: paper.textSecondary }]}>{order.customer.phone}</Text>
                </View>
                <View style={styles.contactRow}>
                  <Ionicons name="location-outline" size={13} color={paper.textSecondary} />
                  <Text style={[styles.contact, { color: paper.textSecondary }]}>{order.customer.shippingAddress}</Text>
                </View>
              </View>

              <Text style={[styles.metaLabel, { color: paper.textTertiary }]}>
                ITEMS {"\u00B7"} {units} {units === 1 ? "PIECE" : "PIECES"}
              </Text>
              {order.items.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.itemRow,
                    index < order.items.length - 1 ? { borderBottomColor: paper.borderSubtle, borderBottomWidth: 1 } : null,
                  ]}
                >
                  <View style={[styles.tickBox, { borderColor: paper.borderStrong }]} />
                  <View style={styles.itemText}>
                    <Text style={[styles.itemTitle, { color: paper.textPrimary }]}>{item.productTitle}</Text>
                    <Text style={[styles.itemSku, { color: paper.textSecondary }]}>SKU {item.sku}</Text>
                  </View>
                  <Text style={[styles.itemQty, { color: paper.textPrimary }]}>{"\u00D7"}{item.quantity}</Text>
                </View>
              ))}

              <View style={[styles.rule, { backgroundColor: paper.borderSubtle }]} />

              <View style={styles.signRow}>
                <Text style={[styles.signLabel, { color: paper.textSecondary }]}>Packed by</Text>
                <View style={[styles.signLine, { borderBottomColor: paper.borderStrong }]} />
              </View>
            </View>

            <Text style={[styles.note, { color: colors.textSecondary }]}>
              Tick each item as it goes in the box. Share sends the slip as text, ready to print from another app.
            </Text>

            <Button title="Share slip" variant="gold" size="lg" onPress={handleShare} />
            <Button title="Close" variant="outline" onPress={close} />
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
    gap: 12,
  },
  paper: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  brandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 16,
    letterSpacing: 0.6,
  },
  docTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  rule: {
    height: 1,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metaCol: {
    gap: 2,
  },
  metaRight: {
    alignItems: "flex-end",
  },
  metaLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.2,
  },
  metaValue: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
  shipTo: {
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  recipient: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  contact: {
    flex: 1,
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 18,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  tickBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
  itemSku: {
    fontFamily: fontFamilies.body,
    fontSize: 11.5,
  },
  itemQty: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
  },
  signRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingTop: 8,
  },
  signLabel: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
  },
  signLine: {
    flex: 1,
    borderBottomWidth: 1,
    marginBottom: 3,
  },
  note: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: "center",
  },
});
