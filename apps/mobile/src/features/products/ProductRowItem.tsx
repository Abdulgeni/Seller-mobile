import React, { memo } from "react";
import { Image, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { Product } from "@repo/schemas";
import { fontFamilies, hapticFeedback, t, tokens } from "@repo/ui";
import { useAppTheme } from "../theme/ThemeContext";
import { formatPrice, stockLine } from "./catalogueFormat";

interface ProductRowItemProps {
  product: Product;
  onToggleStock: (productId: string, inStock: boolean) => void;
  onQuickEditPrice: (product: Product) => void;
  isSelectMode?: boolean;
  isSelected?: boolean;
  onSelect?: (productId: string) => void;
  onLongPress?: () => void;
}

/**
 * One piece in the Catalogue. Tapping the row opens the product (or selects it in bulk mode);
 * the price pill edits the price in place and the switch toggles stock.
 */
export const ProductRowItem = memo(function ProductRowItem({
  product,
  onToggleStock,
  onQuickEditPrice,
  isSelectMode = false,
  isSelected = false,
  onSelect,
  onLongPress,
}: ProductRowItemProps): React.JSX.Element {
  const { isDark, colors } = useAppTheme();
  const coverImage = product.images.find((img) => img.isCover) ?? product.images[0];
  const thumbnailUri = coverImage?.thumbnailUri ?? coverImage?.uri;
  const price = formatPrice(product.currency, product.price);
  const stock = stockLine(product.inStock, product.stockCount, {
    inStock: t("products.inStock"),
    outOfStock: t("products.outOfStock"),
  });
  const goldEdge = isDark ? "rgba(212, 175, 106, 0.28)" : "rgba(142, 106, 40, 0.22)";

  const handlePressCard = () => {
    hapticFeedback.selection();
    if (isSelectMode) {
      onSelect?.(product.id);
    } else {
      router.push(`/products/${product.id}`);
    }
  };

  const handleLongPressCard = () => {
    if (onLongPress) {
      hapticFeedback.selection();
      onLongPress();
    }
  };

  return (
    <Pressable
      onPress={handlePressCard}
      onLongPress={handleLongPressCard}
      accessibilityRole={isSelectMode ? "checkbox" : "button"}
      accessibilityState={isSelectMode ? { checked: isSelected } : {}}
      accessibilityLabel={`${product.title}, ${price}, ${stock}`}
      accessibilityHint={isSelectMode ? undefined : "Opens the product. Long press to select several."}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: isSelected ? colors.goldSubtle : colors.bgSurface,
          borderColor: isSelected ? colors.gold : colors.borderSubtle,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      {isSelectMode && (
        <View
          style={[
            styles.checkbox,
            {
              borderColor: isSelected ? colors.gold : colors.borderStrong,
              backgroundColor: isSelected ? colors.gold : "transparent",
            },
          ]}
        >
          {isSelected && <Ionicons name="checkmark" size={14} color={colors.textInverse} />}
        </View>
      )}

      {thumbnailUri ? (
        <Image
          source={{ uri: thumbnailUri }}
          style={[styles.thumbnail, { borderColor: goldEdge, backgroundColor: colors.bgRaised }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={[styles.thumbnail, styles.thumbnailEmpty, { backgroundColor: colors.goldSubtle, borderColor: goldEdge }]}>
          <Text style={[styles.thumbnailGlyph, { color: colors.gold }]}>{"\u06DE"}</Text>
        </View>
      )}

      <View style={styles.content}>
        <Text style={[styles.category, { color: colors.textSecondary }]} numberOfLines={1}>
          {product.category.toUpperCase()}
        </Text>
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>
          {product.title}
        </Text>
        <Text
          style={[styles.stockLabel, { color: product.inStock ? colors.accent : colors.textSecondary }]}
          numberOfLines={1}
        >
          {stock}
        </Text>

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => {
              hapticFeedback.selection();
              onQuickEditPrice(product);
            }}
            disabled={isSelectMode}
            hitSlop={6}
            style={[styles.pricePill, { borderColor: goldEdge }]}
            accessibilityRole="button"
            accessibilityLabel={`Edit price for ${product.title}, now ${price}`}
          >
            <Text style={[styles.price, { color: colors.textPrimary }]} numberOfLines={1}>
              {price}
            </Text>
            {!isSelectMode && <Ionicons name="pencil" size={11} color={colors.gold} />}
          </Pressable>

          <Switch
            value={product.inStock}
            onValueChange={(val) => {
              hapticFeedback.selection();
              onToggleStock(product.id, val);
            }}
            trackColor={{ false: colors.borderStrong, true: colors.accent }}
            thumbColor={colors.bgSurface}
            ios_backgroundColor={colors.borderStrong}
            disabled={isSelectMode}
            accessibilityLabel={`${product.title} in stock`}
          />
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnail: {
    width: 76,
    height: 76,
    borderRadius: 16,
    borderWidth: 1,
  },
  thumbnailEmpty: {
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnailGlyph: {
    fontSize: 26,
    lineHeight: 32,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  category: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 9.5,
    letterSpacing: 1.1,
  },
  title: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14.5,
    lineHeight: 19,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 4,
  },
  pricePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
    flexShrink: 1,
  },
  price: {
    fontFamily: fontFamilies.display,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  stockLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11,
  },
});
