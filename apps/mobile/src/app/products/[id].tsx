import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { Alert, Image, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { defaultApiClient, queryKeys } from "@repo/api";
import type { Product } from "@repo/schemas";
import { Button, EmptyState, fontFamilies, Input, Skeleton, t, tokens } from "@repo/ui";
import { formatPrice } from "../../features/products/catalogueFormat";
import { planProductEdit } from "../../features/products/productEdit";
import { useAppTheme } from "../../features/theme/ThemeContext";

export default function EditProductScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ id?: string }>();
  const productId = params.id ?? "";
  const queryClient = useQueryClient();
  const { isDark, colors } = useAppTheme();

  const { data: product, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.products.detail(productId),
    queryFn: () => defaultApiClient.getProduct(productId),
    enabled: Boolean(productId),
  });

  const [priceInput, setPriceInput] = useState<string | null>(null);
  const [inStock, setInStock] = useState<boolean | null>(null);

  const currentPrice = priceInput ?? (product ? String(product.price) : "");
  const currentInStock = inStock ?? (product ? product.inStock : true);

  // Sends only what changed: the price, the stock switch, or both.
  const saveMutation = useMutation<Product | undefined, Error, { price?: number; inStock?: boolean }>({
    mutationFn: async (changes) => {
      let updated: Product | undefined;
      if (changes.price !== undefined) {
        updated = await defaultApiClient.editProductPrice({
          productId,
          price: changes.price,
          idempotencyKey: `price_${productId}_${Date.now()}`,
        });
      }
      if (changes.inStock !== undefined) {
        updated = await defaultApiClient.toggleProductStock({
          productId,
          inStock: changes.inStock,
          idempotencyKey: `stock_${productId}_${Date.now()}`,
        });
      }
      return updated;
    },
    onSuccess: (updated) => {
      if (updated) queryClient.setQueryData(queryKeys.products.detail(productId), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    },
    onError: (err) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert("Couldn't save", err.message || "Your changes were not saved. Try again.");
    },
  });

  const screen = [styles.container, { backgroundColor: colors.bgCanvas }];

  if (!productId) {
    return (
      <View style={screen}>
        <EmptyState title="Invalid product link" description="No product ID was provided." />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={screen}>
        <Skeleton height={260} borderRadius={tokens.radii.sheet} />
        <Skeleton height={36} width="70%" borderRadius={tokens.radii.md} />
        <Skeleton height={180} borderRadius={tokens.radii.sheet} />
      </View>
    );
  }

  if (isError || !product) {
    return (
      <View style={screen}>
        <EmptyState
          title="Product not found"
          description={error instanceof Error ? error.message : "Could not load product"}
          actionTitle={t("common.retry")}
          onAction={() => refetch()}
        />
      </View>
    );
  }

  const plan = planProductEdit(product, currentPrice, currentInStock);
  const cover = product.images.find((img) => img.isCover) ?? product.images[0];
  const coverUri = cover?.uri ?? cover?.thumbnailUri;
  const goldEdge = isDark ? "rgba(212, 175, 106, 0.28)" : "rgba(142, 106, 40, 0.22)";
  const cardStyle = [styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }];

  const handleSave = () => {
    if (plan.invalidPrice) {
      Alert.alert("Check the price", "Enter a price above zero, for example 24,500.");
      return;
    }
    if (plan.unchanged) {
      router.back();
      return;
    }
    saveMutation.mutate({
      ...(plan.price !== undefined ? { price: plan.price } : {}),
      ...(plan.inStock !== undefined ? { inStock: plan.inStock } : {}),
    });
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bgCanvas }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Cover */}
      {coverUri ? (
        <Image
          source={{ uri: coverUri }}
          style={[styles.cover, { borderColor: goldEdge, backgroundColor: colors.bgRaised }]}
          resizeMode="cover"
          accessibilityLabel={`Photo of ${product.title}`}
        />
      ) : (
        <View style={[styles.cover, styles.coverEmpty, { borderColor: goldEdge, backgroundColor: colors.goldSubtle }]}>
          <Text style={[styles.coverGlyph, { color: colors.gold }]}>{"\u06DE"}</Text>
          <Text style={[styles.coverHint, { color: colors.textSecondary }]}>No photo yet</Text>
        </View>
      )}

      {/* Identity */}
      <View style={styles.identity}>
        <Text style={[styles.category, { color: colors.textSecondary }]}>{product.category.toUpperCase()}</Text>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{product.title}</Text>
        {product.description ? (
          <Text style={[styles.description, { color: colors.textSecondary }]}>{product.description}</Text>
        ) : null}
      </View>

      {/* Price & stock */}
      <View style={cardStyle}>
        <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>PRICE & AVAILABILITY</Text>
        <Input
          label={`${t("products.price")} (${product.currency})`}
          value={currentPrice}
          onChangeText={setPriceInput}
          keyboardType="decimal-pad"
          error={plan.invalidPrice ? "Enter a price above zero, e.g. 24,500" : undefined}
          accessibilityLabel={`Price in ${product.currency}`}
        />
        <View style={[styles.stockRow, { borderTopColor: colors.borderSubtle }]}>
          <View style={styles.stockText}>
            <Text style={[styles.stockLabel, { color: colors.textPrimary }]}>
              {currentInStock ? t("products.inStock") : t("products.outOfStock")}
            </Text>
            <Text style={[styles.stockHint, { color: colors.textSecondary }]}>
              {product.stockCount > 0 ? `${product.stockCount} on hand` : "No stock count recorded"}
            </Text>
          </View>
          <Switch
            value={currentInStock}
            onValueChange={setInStock}
            trackColor={{ false: colors.borderStrong, true: colors.accent }}
            thumbColor={colors.bgSurface}
            ios_backgroundColor={colors.borderStrong}
            accessibilityLabel={`${product.title} in stock`}
          />
        </View>
      </View>

      {/* Variants */}
      {product.variants.length > 0 && (
        <View style={cardStyle}>
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>
            {t("products.variants").toUpperCase()} {"\u00B7"} {product.variants.length}
          </Text>
          {product.variants.map((v, index) => {
            const specs = [v.size, v.color].filter(Boolean) as string[];
            return (
              <View
                key={v.id}
                style={[
                  styles.variantRow,
                  index > 0 ? { borderTopColor: colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth } : null,
                ]}
              >
                <View style={styles.variantText}>
                  <View style={styles.specRow}>
                    {specs.length > 0 ? (
                      specs.map((spec) => (
                        <View key={spec} style={[styles.specChip, { backgroundColor: colors.bgRaised }]}>
                          <Text style={[styles.specText, { color: colors.textPrimary }]}>{spec}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={[styles.specText, { color: colors.textPrimary }]}>Standard</Text>
                    )}
                  </View>
                  <Text style={[styles.variantSku, { color: colors.textSecondary }]}>SKU {v.sku}</Text>
                </View>
                <Text style={[styles.variantStock, { color: v.stock > 0 ? colors.accent : colors.textSecondary }]}>
                  {v.stock > 0 ? `${v.stock} in stock` : "Sold out"}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <Button
        title={plan.unchanged ? "Done" : `${t("common.save")} \u00B7 ${plan.invalidPrice ? "check price" : formatPrice(product.currency, plan.price ?? product.price)}`}
        variant="gold"
        size="lg"
        loading={saveMutation.isPending}
        disabled={plan.invalidPrice}
        onPress={handleSave}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 48,
    gap: 16,
  },
  cover: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: 24,
    borderWidth: 1,
  },
  coverEmpty: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  coverGlyph: {
    fontSize: 44,
    lineHeight: 52,
  },
  coverHint: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
  },
  identity: {
    gap: 6,
  },
  category: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  description: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 4,
  },
  cardLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    marginBottom: 10,
  },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 14,
  },
  stockText: {
    flex: 1,
    gap: 2,
  },
  stockLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
  },
  stockHint: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
  },
  variantRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  variantText: {
    flex: 1,
    gap: 4,
  },
  specRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  specChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: tokens.radii.full,
  },
  specText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
  },
  variantSku: {
    fontFamily: fontFamilies.body,
    fontSize: 11.5,
  },
  variantStock: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
  },
});
