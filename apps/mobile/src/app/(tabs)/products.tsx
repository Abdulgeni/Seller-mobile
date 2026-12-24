import React, { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { defaultApiClient, queryKeys } from "@repo/api";
import type { Product, ProductCategory } from "@repo/schemas";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, EmptyState, fontFamilies, hapticFeedback, Skeleton, t, tokens } from "@repo/ui";
import { parsePriceInput } from "../../features/products/catalogueFormat";
import { ProductRowItem } from "../../features/products/ProductRowItem";
import { useAppTheme } from "../../features/theme/ThemeContext";

interface CategoryChipOption {
  label: string;
  value?: ProductCategory | undefined;
  icon: keyof typeof Ionicons.glyphMap;
}

const CATEGORY_CHIPS: CategoryChipOption[] = [
  { label: "All Items", icon: "sparkles-outline" },
  { label: "Apparel", value: "Apparel", icon: "shirt-outline" },
  { label: "Footwear", value: "Footwear", icon: "footsteps-outline" },
  { label: "Accessories", value: "Accessories", icon: "watch-outline" },
  { label: "Coffee", value: "Specialty Coffee", icon: "cafe-outline" },
  { label: "Jewelry", value: "Jewelry", icon: "diamond-outline" },
  { label: "Home", value: "Home & Living", icon: "home-outline" },
  { label: "Beauty", value: "Beauty & Personal Care", icon: "rose-outline" },
];

export default function ProductsScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newPriceText, setNewPriceText] = useState("");

  // Bulk Multi-Select state
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchPriceModalVisible, setIsBatchPriceModalVisible] = useState(false);
  const [batchPriceText, setBatchPriceText] = useState("");

  const queryClient = useQueryClient();

  const queryFilters = useMemo(
    () => ({
      category: selectedCategory,
      search: search || undefined,
    }),
    [selectedCategory, search]
  );

  const { data: products = [], isLoading, isError, error, isStale, refetch } = useQuery({
    queryKey: queryKeys.products.list(queryFilters),
    queryFn: () => defaultApiClient.getProducts(queryFilters),
  });

  // Optimistic Stock Toggle Mutation
  const stockMutation = useMutation<
    Product,
    Error,
    { productId: string; inStock: boolean },
    { previous: Product[] | undefined }
  >({
    mutationFn: (vars) =>
      defaultApiClient.toggleProductStock({
        productId: vars.productId,
        inStock: vars.inStock,
        idempotencyKey: `stock_${vars.productId}_${Date.now()}`,
      }),
    onMutate: async ({ productId, inStock }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.products.lists() });
      const previous = queryClient.getQueryData<Product[]>(queryKeys.products.list(queryFilters));

      if (previous) {
        queryClient.setQueryData<Product[]>(
          queryKeys.products.list(queryFilters),
          previous.map((p) => (p.id === productId ? { ...p, inStock } : p))
        );
      }
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.products.list(queryFilters), context.previous);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert(
        "Stock Update Failed",
        err.message || "Failed to update stock status. Rolled back."
      );
    },
    onSuccess: () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
    },
  });

  // Optimistic Price Edit Mutation
  const priceMutation = useMutation<
    Product,
    Error,
    { productId: string; price: number },
    { previous: Product[] | undefined }
  >({
    mutationFn: (vars) =>
      defaultApiClient.editProductPrice({
        productId: vars.productId,
        price: vars.price,
        idempotencyKey: `price_${vars.productId}_${Date.now()}`,
      }),
    onMutate: async ({ productId, price }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.products.lists() });
      const previous = queryClient.getQueryData<Product[]>(queryKeys.products.list(queryFilters));

      if (previous) {
        queryClient.setQueryData<Product[]>(
          queryKeys.products.list(queryFilters),
          previous.map((p) => (p.id === productId ? { ...p, price } : p))
        );
      }
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.products.list(queryFilters), context.previous);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert("Price Update Failed", err.message || "Failed to update price. Rolled back.");
    },
    onSuccess: () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
    },
  });

  const handleToggleStock = useCallback(
    (productId: string, inStock: boolean) => {
      stockMutation.mutate({ productId, inStock });
    },
    [stockMutation]
  );

  const handleQuickEditPrice = useCallback((prod: Product) => {
    setEditingProduct(prod);
    setNewPriceText(String(prod.price));
  }, []);

  const handleSavePrice = () => {
    if (!editingProduct) return;
    const numPrice = parsePriceInput(newPriceText);
    if (numPrice === null) {
      Alert.alert("Invalid Input", "Price must be a positive number.");
      return;
    }
    priceMutation.mutate({ productId: editingProduct.id, price: numPrice });
    setEditingProduct(null);
  };

  const handleToggleSelectId = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const handleSelectAll = useCallback(() => {
    hapticFeedback.selection();
    if (selectedIds.length === products.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  }, [selectedIds.length, products]);

  const handleBatchToggleStock = useCallback(
    async (inStock: boolean) => {
      if (selectedIds.length === 0) return;
      hapticFeedback.buttonPress();

      const previous = queryClient.getQueryData<Product[]>(queryKeys.products.list(queryFilters));
      if (previous) {
        queryClient.setQueryData<Product[]>(
          queryKeys.products.list(queryFilters),
          previous.map((p) => (selectedIds.includes(p.id) ? { ...p, inStock } : p))
        );
      }

      try {
        await Promise.all(
          selectedIds.map((id) =>
            defaultApiClient.toggleProductStock({
              productId: id,
              inStock,
              idempotencyKey: `batch_stock_${id}_${Date.now()}`,
            })
          )
        );
        hapticFeedback.success();
        setIsSelectMode(false);
        setSelectedIds([]);
      } catch {
        if (previous) {
          queryClient.setQueryData(queryKeys.products.list(queryFilters), previous);
        }
        hapticFeedback.warning();
        Alert.alert("Batch Update Failed", "Failed to update selected items. Rolled back.");
      } finally {
        void queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
      }
    },
    [selectedIds, queryClient, queryFilters]
  );

  const handleBatchAdjustPrice = useCallback(async () => {
    const numPrice = parsePriceInput(batchPriceText);
    if (numPrice === null || selectedIds.length === 0) {
      Alert.alert("Invalid Input", "Please enter a valid positive price.");
      return;
    }
    hapticFeedback.buttonPress();
    setIsBatchPriceModalVisible(false);

    const previous = queryClient.getQueryData<Product[]>(queryKeys.products.list(queryFilters));
    if (previous) {
      queryClient.setQueryData<Product[]>(
        queryKeys.products.list(queryFilters),
        previous.map((p) => (selectedIds.includes(p.id) ? { ...p, price: numPrice } : p))
      );
    }

    try {
      await Promise.all(
        selectedIds.map((id) =>
          defaultApiClient.editProductPrice({
            productId: id,
            price: numPrice,
            idempotencyKey: `batch_price_${id}_${Date.now()}`,
          })
        )
      );
      hapticFeedback.success();
      setIsSelectMode(false);
      setSelectedIds([]);
      setBatchPriceText("");
    } catch {
      if (previous) {
        queryClient.setQueryData(queryKeys.products.list(queryFilters), previous);
      }
      hapticFeedback.warning();
      Alert.alert("Batch Price Failed", "Failed to update prices. Rolled back.");
    } finally {
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
    }
  }, [batchPriceText, selectedIds, queryClient, queryFilters]);

  const renderItem = useCallback(
    ({ item }: { item: Product }) => (
      <ProductRowItem
        product={item}
        onToggleStock={handleToggleStock}
        onQuickEditPrice={handleQuickEditPrice}
        isSelectMode={isSelectMode}
        isSelected={selectedIds.includes(item.id)}
        onSelect={handleToggleSelectId}
        onLongPress={() => {
          setIsSelectMode(true);
          setSelectedIds([item.id]);
        }}
      />
    ),
    [handleToggleStock, handleQuickEditPrice, isSelectMode, selectedIds, handleToggleSelectId]
  );

  const keyExtractor = useCallback((item: Product) => item.id, []);

  const filtersActive = selectedCategory !== undefined || search.length > 0;
  const categoryLabel = CATEGORY_CHIPS.find((c) => c.value === selectedCategory)?.label ?? CATEGORY_CHIPS[0]?.label ?? "";
  const countLine = isLoading
    ? t("common.loading")
    : `${products.length} ${products.length === 1 ? "piece" : "pieces"} \u00B7 ${categoryLabel.toLowerCase()}`;
  const allSelected = products.length > 0 && selectedIds.length === products.length;

  return (
    <View style={[styles.container, { backgroundColor: colors.bgCanvas, paddingTop: Math.max(insets.top, 16) + 4 }]}>
      {/* Title */}
      <View style={styles.titleRow}>
        <View style={styles.titleBlock}>
          <Text style={[styles.countLine, { color: colors.textSecondary }]}>{countLine}</Text>
          <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>Catalogue</Text>
        </View>
        <Pressable
          onPress={() => {
            hapticFeedback.buttonPress();
            router.push("/products/create");
          }}
          accessibilityRole="button"
          accessibilityLabel={t("products.newProduct")}
          style={[styles.createButton, { backgroundColor: colors.gold }]}
        >
          <Ionicons name="add" size={18} color={colors.textInverse} />
          <Text style={[styles.createButtonText, { color: colors.textInverse }]}>New</Text>
        </Pressable>
      </View>

      {/* Search + bulk select */}
      <View style={styles.searchRow}>
        <View style={[styles.searchBar, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            placeholder={t("products.searchPlaceholder")}
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: colors.textPrimary }]}
            accessibilityLabel="Search the catalogue"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => {
            hapticFeedback.selection();
            setIsSelectMode(!isSelectMode);
            setSelectedIds([]);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: isSelectMode }}
          accessibilityLabel={isSelectMode ? "Finish selecting" : "Select several products"}
          style={[
            styles.selectToggle,
            {
              backgroundColor: isSelectMode ? colors.goldSubtle : colors.bgSurface,
              borderColor: isSelectMode ? colors.gold : colors.borderSubtle,
            },
          ]}
        >
          <Ionicons
            name={isSelectMode ? "checkmark-done" : "checkbox-outline"}
            size={18}
            color={isSelectMode ? colors.gold : colors.textPrimary}
          />
        </Pressable>
      </View>

      {/* Bulk selection header */}
      {isSelectMode && (
        <View style={[styles.selectHeader, { backgroundColor: colors.goldSubtle, borderColor: colors.gold }]}>
          <View style={styles.selectCountRow}>
            <Ionicons name="layers-outline" size={16} color={colors.gold} />
            <Text style={[styles.selectCountText, { color: colors.gold }]}>
              {selectedIds.length} of {products.length} selected
            </Text>
          </View>
          <Pressable
            onPress={handleSelectAll}
            accessibilityRole="button"
            style={[styles.selectAllBtn, { borderColor: colors.gold }]}
          >
            <Text style={[styles.selectAllText, { color: colors.textPrimary }]}>
              {allSelected ? "Deselect all" : "Select all"}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Category chips */}
      <View style={styles.chipsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
          {CATEGORY_CHIPS.map((chip) => {
            const isSelected = selectedCategory === chip.value;
            const tint = isSelected ? colors.textInverse : colors.textPrimary;
            return (
              <Pressable
                key={chip.label}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Show ${chip.label.toLowerCase()}`}
                onPress={() => {
                  hapticFeedback.selection();
                  setSelectedCategory(chip.value);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? colors.gold : colors.bgSurface,
                    borderColor: isSelected ? colors.gold : colors.borderSubtle,
                  },
                ]}
              >
                <Ionicons name={chip.icon} size={13} color={isSelected ? tint : colors.textSecondary} />
                <Text style={[styles.chipText, isSelected ? styles.textBold : null, { color: tint }]}>{chip.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Offline cache notice */}
      {isStale && !isLoading && products.length > 0 && (
        <View style={[styles.staleBanner, { backgroundColor: colors.warningSubtle, borderColor: colors.warning }]}>
          <Ionicons name="cloud-offline-outline" size={14} color={colors.warning} />
          <Text style={[styles.staleText, { color: colors.warning }]}>Offline cache active (showing cached products)</Text>
        </View>
      )}

      {/* Product list */}
      {isLoading ? (
        <View style={styles.skeletons}>
          <Skeleton height={100} borderRadius={tokens.radii.xl} />
          <Skeleton height={100} borderRadius={tokens.radii.xl} />
          <Skeleton height={100} borderRadius={tokens.radii.xl} />
        </View>
      ) : isError ? (
        <EmptyState
          title="Catalogue sync error"
          description={error instanceof Error ? error.message : "Failed to load products"}
          actionTitle={t("common.retry")}
          onAction={() => refetch()}
        />
      ) : products.length === 0 ? (
        filtersActive ? (
          <EmptyState
            title="Nothing matches"
            description="No pieces match this category and search."
            actionTitle="Show all pieces"
            onAction={() => {
              hapticFeedback.selection();
              setSelectedCategory(undefined);
              setSearch("");
            }}
          />
        ) : (
          <EmptyState
            title={t("products.empty")}
            description="Add your first piece: a Habesha Kemis, a leather bag or a specialty coffee."
            actionTitle={t("products.newProduct")}
            onAction={() => router.push("/products/create")}
          />
        )
      ) : (
        <FlashList
          data={products}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          extraData={{ isSelectMode, selectedIds }}
          contentContainerStyle={{ paddingBottom: isSelectMode ? 200 : 130 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Bulk actions: a floating capsule above the dock */}
      {isSelectMode && selectedIds.length > 0 && (
        <View style={[styles.batchBar, { backgroundColor: colors.bgSurface, borderColor: colors.gold }]}>
          <Pressable
            onPress={() => handleBatchToggleStock(true)}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${selectedIds.length} in stock`}
            style={[styles.batchAction, { backgroundColor: colors.accentSubtle }]}
          >
            <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
            <Text style={[styles.batchActionText, { color: colors.accent }]}>In stock</Text>
          </Pressable>
          <Pressable
            onPress={() => handleBatchToggleStock(false)}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${selectedIds.length} out of stock`}
            style={[styles.batchAction, { backgroundColor: colors.criticalSubtle }]}
          >
            <Ionicons name="close-circle" size={16} color={colors.critical} />
            <Text style={[styles.batchActionText, { color: colors.critical }]}>Sold out</Text>
          </Pressable>
          <Pressable
            onPress={() => setIsBatchPriceModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Set one price for ${selectedIds.length} products`}
            style={[styles.batchAction, { backgroundColor: colors.goldSubtle }]}
          >
            <Ionicons name="pricetag" size={16} color={colors.gold} />
            <Text style={[styles.batchActionText, { color: colors.gold }]}>Set price</Text>
          </Pressable>
        </View>
      )}

      {/* Edit one price */}
      <PriceSheet
        visible={!!editingProduct}
        title="Edit price"
        subtitle={editingProduct?.title ?? ""}
        value={newPriceText}
        onChangeText={setNewPriceText}
        placeholder="New price"
        confirmTitle="Save price"
        onCancel={() => setEditingProduct(null)}
        onConfirm={handleSavePrice}
      />

      {/* One price for several products */}
      <PriceSheet
        visible={isBatchPriceModalVisible}
        title="Set one price"
        subtitle={`Applies to ${selectedIds.length} selected ${selectedIds.length === 1 ? "piece" : "pieces"}`}
        value={batchPriceText}
        onChangeText={setBatchPriceText}
        placeholder="Unit price"
        confirmTitle="Apply to all"
        onCancel={() => setIsBatchPriceModalVisible(false)}
        onConfirm={handleBatchAdjustPrice}
      />
    </View>
  );
}

interface PriceSheetProps {
  visible: boolean;
  title: string;
  subtitle: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  confirmTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** The price editor used for one product and for a bulk selection. */
function PriceSheet({
  visible,
  title,
  subtitle,
  value,
  onChangeText,
  placeholder,
  confirmTitle,
  onCancel,
  onConfirm,
}: PriceSheetProps): React.JSX.Element {
  const { isDark, colors } = useAppTheme();
  const isValid = parsePriceInput(value) !== null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.modalOverlay, { backgroundColor: colors.bgOverlay }]}>
        <View
          style={[
            styles.modalCard,
            { backgroundColor: colors.bgSurface, borderColor: isDark ? "rgba(212, 175, 106, 0.36)" : "rgba(142, 106, 40, 0.28)" },
          ]}
        >
          <View style={styles.modalTitleRow}>
            <Ionicons name="pricetag-outline" size={18} color={colors.gold} />
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{title}</Text>
          </View>
          <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]} numberOfLines={2}>
            {subtitle}
          </Text>

          <View style={[styles.modalInputWrap, { backgroundColor: colors.bgRaised, borderColor: isValid || value.length === 0 ? colors.borderSubtle : colors.critical }]}>
            <Text style={[styles.modalCurrency, { color: colors.gold }]}>ETB</Text>
            <TextInput
              value={value}
              onChangeText={onChangeText}
              keyboardType="decimal-pad"
              placeholder={placeholder}
              placeholderTextColor={colors.textTertiary}
              style={[styles.modalInput, { color: colors.textPrimary }]}
              accessibilityLabel={`${title}, in birr`}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={onConfirm}
            />
          </View>
          {!isValid && value.length > 0 && (
            <Text style={[styles.modalError, { color: colors.critical }]}>Enter a price above zero, e.g. 24,500</Text>
          )}

          <View style={styles.modalButtons}>
            <View style={styles.modalButton}>
              <Button title={t("common.cancel")} variant="outline" onPress={onCancel} />
            </View>
            <View style={styles.modalButton}>
              <Button title={confirmTitle} variant="gold" disabled={!isValid} onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  titleBlock: {
    gap: 2,
    flexShrink: 1,
  },
  countLine: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
  },
  screenTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: tokens.radii.full,
    marginBottom: 2,
  },
  createButtonText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    paddingVertical: 0,
  },
  selectToggle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  selectHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: tokens.radii.lg,
    borderWidth: 1,
    marginTop: 10,
  },
  selectCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  selectCountText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
  },
  selectAllBtn: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  selectAllText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
  },
  chipsWrap: {
    marginTop: 12,
    marginBottom: 12,
    marginHorizontal: -20,
  },
  chipsScroll: {
    gap: 8,
    paddingHorizontal: 20,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
  textBold: {
    fontFamily: fontFamilies.bodyBold,
  },
  staleBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: tokens.radii.md,
    borderLeftWidth: 3,
    marginBottom: 10,
  },
  staleText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
    flexShrink: 1,
  },
  skeletons: {
    gap: 12,
  },
  batchBar: {
    position: "absolute",
    bottom: 104,
    left: 16,
    right: 16,
    padding: 8,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    elevation: 10,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  batchAction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 44,
    borderRadius: 22,
  },
  batchActionText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12.5,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: tokens.spacing.lg,
  },
  modalCard: {
    borderRadius: 28,
    borderWidth: 1,
    padding: tokens.spacing.lg,
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 22,
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    marginBottom: tokens.spacing.md,
  },
  modalInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 58,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radii.lg,
    borderWidth: 1,
  },
  modalCurrency: {
    fontFamily: fontFamilies.display,
    fontSize: 18,
  },
  modalInput: {
    flex: 1,
    fontFamily: fontFamilies.display,
    fontSize: 24,
    fontVariant: ["tabular-nums"],
    paddingVertical: 0,
  },
  modalError: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    marginTop: 6,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: tokens.spacing.md,
  },
  modalButton: {
    flex: 1,
  },
});
