import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { defaultApiClient, queryKeys } from "@repo/api";
import type { Product } from "@repo/schemas";
import { fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { formatPrice } from "../products/catalogueFormat";
import { useAppTheme } from "../theme/ThemeContext";

export interface StorefrontPreviewModalProps {
  visible: boolean;
  onClose: () => void;
}

export const PREVIEW_LIMIT = 20;

/** The line under the store name: how many pieces buyers can see, and how many are shown here. */
export function storefrontSummary(products: readonly Pick<Product, "inStock">[], limit = PREVIEW_LIMIT): string {
  if (products.length === 0) return "No products yet";
  const available = products.filter((p) => p.inStock).length;
  const base = `${products.length} ${products.length === 1 ? "piece" : "pieces"} \u00B7 ${available} in stock`;
  return products.length > limit ? `${base} \u00B7 showing the first ${limit}` : base;
}

export function StorefrontPreviewModal({ visible, onClose }: StorefrontPreviewModalProps): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useAppTheme();

  const { data: products = [], isLoading } = useQuery({
    queryKey: queryKeys.products.list(),
    queryFn: () => defaultApiClient.getProducts(),
    enabled: visible,
  });

  if (!visible) {
    return null;
  }

  const close = () => {
    void hapticFeedback.buttonPress();
    onClose();
  };

  const cardEdge = isDark ? "rgba(212, 175, 106, 0.18)" : "rgba(142, 106, 40, 0.14)";

  const header = (
    <View style={styles.storeHeader}>
      <View style={[styles.emblem, { backgroundColor: colors.goldSubtle, borderColor: colors.gold }]}>
        <Text style={[styles.emblemText, { color: colors.gold }]}>{"\u06DE"}</Text>
      </View>
      <Text style={[styles.storeName, { color: colors.textPrimary }]}>Your store</Text>
      <Text style={[styles.storeSummary, { color: colors.textSecondary }]}>{storefrontSummary(products)}</Text>
    </View>
  );

  const renderItem = ({ item }: { item: Product }) => {
    const cover = item.images.find((i) => i.isCover) ?? item.images[0];
    const uri = cover?.thumbnailUri ?? cover?.uri;
    return (
      <View style={[styles.card, { backgroundColor: colors.bgSurface, borderColor: cardEdge }]}>
        <View style={[styles.imageWrap, { backgroundColor: colors.bgRaised }]}>
          {uri ? (
            <Image source={{ uri }} style={styles.image} resizeMode="cover" accessibilityLabel={item.title} />
          ) : (
            <Text style={[styles.placeholder, { color: colors.gold }]}>{"\u06DE"}</Text>
          )}
          {!item.inStock ? (
            <View style={[styles.soldOut, { backgroundColor: colors.bgCanvas }]}>
              <Text style={[styles.soldOutText, { color: colors.textPrimary }]}>SOLD OUT</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.cardBody}>
          <Text style={[styles.category, { color: colors.textTertiary }]} numberOfLines={1}>
            {item.category.toUpperCase()}
          </Text>
          <Text style={[styles.productTitle, { color: colors.textPrimary }]} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={[styles.price, { color: colors.gold }]}>{formatPrice(item.currency, item.price)}</Text>
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <View style={[styles.container, { paddingTop: Math.max(insets.top, 16), backgroundColor: colors.bgCanvas }]}>
        <View style={[styles.topBar, { borderBottomColor: colors.borderSubtle }]}>
          <Pressable
            onPress={close}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back to Halal Market"
            style={[styles.backBtn, { backgroundColor: colors.bgRaised }]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.topText}>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>BUYER VIEW</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Store preview</Text>
          </View>
          <View style={styles.backBtn} />
        </View>

        <View style={[styles.banner, { backgroundColor: colors.goldSubtle }]}>
          <Ionicons name="eye-outline" size={15} color={colors.gold} />
          <Text style={[styles.bannerText, { color: colors.textPrimary }]}>
            This is how buyers see your catalogue. Nothing here can be bought.
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.gold} />
          </View>
        ) : (
          <FlatList
            data={products.slice(0, PREVIEW_LIMIT)}
            keyExtractor={(item) => item.id}
            numColumns={2}
            ListHeaderComponent={header}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: colors.textSecondary }]}>
                Add a product and it will show here the way buyers see it.
              </Text>
            }
            renderItem={renderItem}
            columnWrapperStyle={styles.column}
            contentContainerStyle={[styles.grid, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: tokens.radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  topText: {
    alignItems: "center",
    gap: 2,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 19,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  bannerText: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  column: {
    gap: 12,
  },
  storeHeader: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 20,
  },
  emblem: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  emblemText: {
    fontSize: 30,
    lineHeight: 36,
  },
  storeName: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 26,
    letterSpacing: -0.4,
  },
  storeSummary: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
  },
  card: {
    flex: 1,
    maxWidth: "48.4%",
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  imageWrap: {
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    fontSize: 34,
    lineHeight: 42,
  },
  soldOut: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: tokens.radii.full,
  },
  soldOutText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 9.5,
    letterSpacing: 1,
  },
  cardBody: {
    padding: 12,
    gap: 4,
  },
  category: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 9.5,
    letterSpacing: 1.1,
  },
  productTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  price: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    marginTop: 2,
  },
  empty: {
    fontFamily: fontFamilies.body,
    fontSize: 13.5,
    textAlign: "center",
    paddingVertical: 24,
  },
});
