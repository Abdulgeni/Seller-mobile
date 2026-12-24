import React, { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { useAppTheme } from "../theme/ThemeContext";

export interface AIStudioLightboxModalProps {
  visible: boolean;
  imageUri: string | null;
  onClose: () => void;
}

export interface Backdrop {
  id: string;
  label: string;
  /** Top and bottom colours of the surface the photo sits on. */
  top: string;
  bottom: string;
}

/** Surfaces to see a photo against. Only a preview: the photo itself is never changed. */
export const BACKDROPS: readonly Backdrop[] = [
  { id: "white", label: "White", top: "#FFFFFF", bottom: "#EDEAE3" },
  { id: "ivory", label: "Ivory", top: "#F6F1E7", bottom: "#E4D9C3" },
  { id: "stone", label: "Stone", top: "#D9D6CF", bottom: "#A9A59B" },
  { id: "emerald", label: "Emerald", top: "#113528", bottom: "#061A14" },
];

export function AIStudioLightboxModal({ visible, imageUri, onClose }: AIStudioLightboxModalProps): React.JSX.Element | null {
  const { colors } = useAppTheme();
  const [backdropId, setBackdropId] = useState<string>("white");

  if (!visible || !imageUri) {
    return null;
  }

  const backdrop = BACKDROPS.find((b) => b.id === backdropId) ?? BACKDROPS[0]!;

  const close = () => {
    void hapticFeedback.selection();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View style={[styles.overlay, { backgroundColor: colors.bgOverlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.bgCanvas, borderColor: colors.borderSubtle }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: colors.gold }]}>PHOTO</Text>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Backdrop preview</Text>
            </View>
            <Pressable
              onPress={close}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              style={[styles.closeBtn, { backgroundColor: colors.bgRaised }]}
            >
              <Ionicons name="close" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={[styles.stage, { backgroundColor: backdrop.bottom, borderColor: colors.borderSubtle }]}>
            <View style={[styles.stageTop, { backgroundColor: backdrop.top }]} />
            <Image
              source={{ uri: imageUri }}
              style={styles.photo}
              resizeMode="contain"
              accessibilityLabel={`Product photo on a ${backdrop.label.toLowerCase()} backdrop`}
            />
          </View>

          <View style={styles.swatches}>
            {BACKDROPS.map((b) => {
              const selected = b.id === backdrop.id;
              return (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    void hapticFeedback.selection();
                    setBackdropId(b.id);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${b.label} backdrop`}
                  style={styles.swatchItem}
                >
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: b.top, borderColor: selected ? colors.gold : colors.borderStrong },
                      selected ? styles.swatchSelected : null,
                    ]}
                  >
                    <View style={[styles.swatchBottom, { backgroundColor: b.bottom }]} />
                  </View>
                  <Text
                    style={[
                      styles.swatchLabel,
                      { color: selected ? colors.textPrimary : colors.textSecondary },
                      selected ? styles.bold : null,
                    ]}
                  >
                    {b.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.note, { backgroundColor: colors.bgRaised }]}>
            <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.noteText, { color: colors.textSecondary }]}>
              This only shows how your photo looks against each backdrop. The photo itself is not changed. For the
              cleanest cover, shoot on a plain surface in daylight.
            </Text>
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
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 34,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  stage: {
    aspectRatio: 1,
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  stageTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "62%",
  },
  photo: {
    width: "78%",
    height: "78%",
  },
  swatches: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  swatchItem: {
    alignItems: "center",
    gap: 6,
    minWidth: 64,
  },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },
  swatchSelected: {
    borderWidth: 2.5,
  },
  swatchBottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "40%",
  },
  swatchLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
  },
  bold: {
    fontFamily: fontFamilies.bodyBold,
  },
  note: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
    borderRadius: 14,
  },
  noteText: {
    flex: 1,
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
