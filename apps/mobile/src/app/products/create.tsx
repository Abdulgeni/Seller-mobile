import React, { useCallback, useEffect, useRef, useState } from "react";
import { defaultApiClient, defaultStorageClient, queryKeys } from "@repo/api";
import {
  type ProductCategory,
  type ProductDraft,
  type ProductImage,
  type ProductVariant,
} from "@repo/schemas";
import { Button, fontFamilies, hapticFeedback, Input, tokens } from "@repo/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { Controller, type Resolver, useForm, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { z } from "zod";
import { AIStudioLightboxModal } from "../../features/camera/AIStudioLightboxModal";
import { compressProductPhoto } from "../../features/camera/compression";
import { parsePriceInput } from "../../features/products/catalogueFormat";
import {
  type CreateProductForm,
  CreateProductFormSchema,
  fieldText,
  variantCount,
} from "../../features/products/createProductForm";
import { defaultDraftStorage } from "../../features/products/draftStorage";
import { generateVariantMatrix } from "../../features/products/variants";
import { useAppTheme } from "../../features/theme/ThemeContext";

type FormInput = z.input<typeof CreateProductFormSchema>;
// The fields hold typed text; the schema turns price and stock into numbers on submit.
// resolvers 3.x does not carry that input/output split in its types, so it is stated here.
const formResolver = zodResolver(CreateProductFormSchema) as unknown as Resolver<FormInput, unknown, CreateProductForm>;
type IconName = keyof typeof Ionicons.glyphMap;

const AVAILABLE_SIZES = ["S", "M", "L", "XL"];
const AVAILABLE_COLORS = ["Black", "White", "Navy", "Brown"];
const CATEGORIES: ProductCategory[] = [
  "Apparel",
  "Footwear",
  "Accessories",
  "Specialty Coffee",
  "Home & Living",
  "Jewelry",
  "Beauty & Personal Care",
  "General",
];

/** Reads a typed count for the draft and variant stock; unreadable text counts as 0. */
function typedCount(value: unknown): number {
  const n = Number(String(value ?? "").replace(/[\s,]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export default function CreateProductScreen(): React.JSX.Element {
  const { isDark, colors } = useAppTheme();
  const [photos, setPhotos] = useState<ProductImage[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [aiStudioPhoto, setAiStudioPhoto] = useState<{ uri: string; id: string } | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const queryClient = useQueryClient();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormInput, unknown, CreateProductForm>({
    resolver: formResolver,
    defaultValues: {
      title: "",
      description: "",
      category: "Apparel",
      stockCount: "0",
    },
  });

  const formValues = useWatch({ control });

  // Check and restore draft on mount
  useEffect(() => {
    let isMounted = true;
    void defaultDraftStorage.loadDraft().then((saved) => {
      if (saved && isMounted && !hasRestoredDraft) {
        setValue("title", saved.title);
        setValue("description", saved.description);
        setValue("category", saved.category);
        if (saved.price > 0) setValue("price", String(saved.price));
        setValue("stockCount", String(saved.stockCount));
        setPhotos(saved.images);
        setVariants(saved.variants);
        setHasRestoredDraft(true);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [hasRestoredDraft, setValue]);

  // Debounced auto-save draft to MMKV/disk
  useEffect(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      const draftCategory = formValues?.category ?? "Apparel";
      const draft: ProductDraft = {
        draftId: "current_active_draft",
        title: formValues?.title ?? "",
        description: formValues?.description ?? "",
        category: draftCategory,
        price: parsePriceInput(String(formValues?.price ?? "")) ?? 0,
        currency: "ETB",
        stockCount: typedCount(formValues?.stockCount),
        images: photos,
        variants,
        tags: [draftCategory.toLowerCase()],
        lastSavedAt: new Date().toISOString(),
      };
      void defaultDraftStorage.saveDraft(draft);
    }, 1000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [formValues, photos, variants]);

  const handlePickFromLibrary = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        quality: 1,
      });

      if (result.canceled || !result.assets[0]) return;
      await processAndUploadAsset(result.assets[0]);
    } catch {
      Alert.alert("Permission needed", "Unable to open your photo library.");
    }
  };

  const handleCaptureCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Camera permission", "Allow camera access to take product photos.");
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 1,
      });

      if (result.canceled || !result.assets[0]) return;
      await processAndUploadAsset(result.assets[0]);
    } catch {
      Alert.alert("Camera unavailable", "Unable to open the camera.");
    }
  };

  const processAndUploadAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setIsProcessingPhoto(true);
    try {
      const compressed = await compressProductPhoto({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        fileSizeBytes: asset.fileSize,
      });

      const photoId = `img_${Date.now()}`;
      const storagePath = `products/${photoId}.jpg`;

      const uploadRes = await defaultStorageClient
        .from("product-photos")
        .upload(storagePath, compressed.uri, {
          contentType: "image/jpeg",
        });

      if (uploadRes.error) {
        Alert.alert("Upload failed", uploadRes.error.message);
        return;
      }

      const publicUrl = uploadRes.data?.publicUrl ?? compressed.uri;
      const isFirst = photos.length === 0;

      const newPhoto: ProductImage = {
        id: photoId,
        uri: publicUrl,
        thumbnailUri: compressed.thumbnailUri,
        isCover: isFirst,
        order: photos.length,
        fileSizeBytes: compressed.fileSizeBytes,
        width: compressed.width,
        height: compressed.height,
      };

      setPhotos((prev) => [...prev, newPhoto]);
    } catch (err: unknown) {
      Alert.alert("Photo not added", err instanceof Error ? err.message : "Failed to process photo");
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSetCover = (id: string) => {
    setPhotos((prev) =>
      prev.map((p) => ({
        ...p,
        isCover: p.id === id,
      }))
    );
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      if (filtered.length > 0 && !filtered.some((p) => p.isCover)) {
        filtered[0] = { ...filtered[0]!, isCover: true };
      }
      return filtered;
    });
  };

  const handleAiSuggest = async () => {
    setAiLoading(true);
    try {
      const coverPhoto = photos.find((p) => p.isCover) ?? photos[0];
      const imageHash = coverPhoto ? `hash_${coverPhoto.id}` : "img_mock_hash_123";
      const suggestion = await defaultApiClient.getAiSuggestions(imageHash);
      setValue("title", suggestion.suggestedTitle);
      setValue("category", suggestion.suggestedCategory);
      Alert.alert(
        "Suggestions applied",
        `Title: ${suggestion.suggestedTitle}\nCategory: ${suggestion.suggestedCategory}\n\nCheck them before adding the piece.`
      );
    } catch {
      Alert.alert("No suggestions", "Could not fetch suggestions right now.");
    } finally {
      setAiLoading(false);
    }
  };

  const toggleSize = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const handleGenerateVariants = () => {
    const baseSku = formValues?.title ? formValues.title.slice(0, 6) : "PROD";
    const generated = generateVariantMatrix({
      baseSku,
      sizes: selectedSizes,
      colors: selectedColors,
      defaultStock: typedCount(formValues?.stockCount),
      defaultPriceOffset: 0,
    });
    setVariants(generated);
  };

  const createMutation = useMutation({
    mutationFn: (draft: ProductDraft) =>
      defaultApiClient.createProduct(draft, `create_prod_${Date.now()}`),
    onSuccess: async (newProduct) => {
      await defaultDraftStorage.clearDraft();
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
      void hapticFeedback.success();
      Alert.alert("Added to your catalogue", newProduct.title);
      router.back();
    },
    onError: (err) => {
      Alert.alert("Couldn't add the piece", err instanceof Error ? err.message : "Failed to create product");
    },
  });

  const onSubmit = useCallback(
    (data: CreateProductForm) => {
      const now = Date.now();
      // Only the seller's own photos are listed. With none, the product shows the brand
      // placeholder rather than someone else's picture.
      const draft: ProductDraft = {
        draftId: `draft_${now}`,
        title: data.title,
        description: data.description,
        category: data.category,
        price: data.price,
        currency: "ETB",
        stockCount: data.stockCount,
        images: photos,
        variants,
        tags: [data.category.toLowerCase()],
        lastSavedAt: new Date(now).toISOString(),
      };

      createMutation.mutate(draft);
    },
    [photos, variants, createMutation]
  );

  const handlePressSubmit = useCallback(() => {
    void handleSubmit(onSubmit)();
  }, [handleSubmit, onSubmit]);

  const goldEdge = isDark ? "rgba(212, 175, 106, 0.28)" : "rgba(142, 106, 40, 0.22)";
  const cardStyle = [styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }];
  const plannedVariants = variantCount(selectedSizes.length, selectedColors.length);

  const chip = (label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={() => {
        void hapticFeedback.selection();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.gold : colors.bgRaised,
          borderColor: selected ? colors.gold : colors.borderSubtle,
        },
      ]}
    >
      <Text style={[styles.chipText, selected ? styles.textBold : null, { color: selected ? colors.textInverse : colors.textPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );

  const photoAction = (label: string, icon: IconName, onPress: () => void, tone: "gold" | "danger" = "gold") => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={[styles.photoAction, { backgroundColor: colors.bgRaised }]}
    >
      <Ionicons name={icon} size={14} color={tone === "danger" ? colors.critical : colors.gold} />
      <Text style={[styles.photoActionText, { color: tone === "danger" ? colors.critical : colors.textPrimary }]}>{label}</Text>
    </Pressable>
  );

  const sectionTitle = (title: string, hint?: string) => (
    <View style={styles.sectionHead}>
      <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{title}</Text>
      {hint ? <Text style={[styles.cardHint, { color: colors.textSecondary }]}>{hint}</Text> : null}
    </View>
  );

  return (
    <ScrollView
      style={{ backgroundColor: colors.bgCanvas }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* Photos */}
      <View style={cardStyle}>
        {sectionTitle("Photos", "The first photo is the cover. Photos are resized to 1600 px and up to 200 KB before upload.")}

        {photos.length > 0 ? (
          <View style={styles.photoGrid}>
            {photos.map((item) => (
              <View key={item.id} style={[styles.photoTile, { borderColor: item.isCover ? colors.gold : goldEdge }]}>
                <Image
                  source={{ uri: item.thumbnailUri }}
                  style={[styles.thumbnail, { backgroundColor: colors.bgRaised }]}
                  accessibilityLabel={item.isCover ? "Cover photo" : "Product photo"}
                />
                {item.isCover && (
                  <View style={[styles.coverBadge, { backgroundColor: colors.gold }]}>
                    <Text style={[styles.coverBadgeText, { color: colors.textInverse }]}>COVER</Text>
                  </View>
                )}
                <Text style={[styles.photoMeta, { color: colors.textSecondary }]}>
                  {Math.round(item.fileSizeBytes / 1024)} KB {"\u00B7"} {item.width}{"\u00D7"}{item.height}
                </Text>
                <View style={styles.photoActions}>
                  {photoAction("Studio", "sparkles-outline", () => setAiStudioPhoto({ uri: item.uri, id: item.id }))}
                  {!item.isCover && photoAction("Cover", "star-outline", () => handleSetCover(item.id))}
                  {photoAction("Remove", "trash-outline", () => handleRemovePhoto(item.id), "danger")}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.photoEmpty, { borderColor: goldEdge, backgroundColor: colors.goldSubtle }]}>
            <Text style={[styles.photoEmptyGlyph, { color: colors.gold }]}>{"\u06DE"}</Text>
            <Text style={[styles.photoEmptyText, { color: colors.textPrimary }]}>No photos yet</Text>
            <Text style={[styles.photoEmptyHint, { color: colors.textSecondary }]}>
              Buyers decide with their eyes. Add at least one photo of the real piece.
            </Text>
          </View>
        )}

        {isProcessingPhoto && (
          <View style={styles.processingRow}>
            <ActivityIndicator size="small" color={colors.gold} />
            <Text style={[styles.processingText, { color: colors.textSecondary }]}>Resizing and uploading</Text>
          </View>
        )}

        <View style={styles.buttonRow}>
          <View style={styles.flexItem}>
            <Button title="Take photo" variant="outline" disabled={isProcessingPhoto} onPress={handleCaptureCamera} />
          </View>
          <View style={styles.flexItem}>
            <Button title="From library" variant="outline" disabled={isProcessingPhoto} onPress={handlePickFromLibrary} />
          </View>
        </View>

        <Button
          title={aiLoading ? "Suggesting" : "Suggest title & category"}
          variant="secondary"
          loading={aiLoading}
          onPress={handleAiSuggest}
        />
      </View>

      {/* Details */}
      <View style={cardStyle}>
        {sectionTitle("Details")}
        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Title"
              value={value ?? ""}
              onChangeText={onChange}
              placeholder="e.g. Handwoven Menen Habesha Kemis"
              error={errors.title?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Description"
              value={value ?? ""}
              onChangeText={onChange}
              placeholder="Fabric, weave, sizing and care"
              multiline
              style={styles.multiline}
              error={errors.description?.message}
            />
          )}
        />

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Category</Text>
        <View style={styles.chipsRow}>
          {CATEGORIES.map((cat) => chip(cat, formValues?.category === cat, () => setValue("category", cat)))}
        </View>

        <View style={styles.inputPair}>
          <View style={styles.flexItem}>
            <Controller
              control={control}
              name="price"
              render={({ field: { onChange, value } }) => (
                <Input
                  label="Price (ETB)"
                  value={fieldText(value)}
                  onChangeText={onChange}
                  placeholder="24,500"
                  keyboardType="decimal-pad"
                  error={errors.price?.message}
                />
              )}
            />
          </View>
          <View style={styles.flexItem}>
            <Controller
              control={control}
              name="stockCount"
              render={({ field: { onChange, value } }) => (
                <Input
                  label="In stock"
                  value={fieldText(value)}
                  onChangeText={onChange}
                  keyboardType="number-pad"
                  error={errors.stockCount?.message}
                />
              )}
            />
          </View>
        </View>
      </View>

      {/* Variants */}
      <View style={cardStyle}>
        {sectionTitle("Sizes & colours", "Pick any sizes and colours, then generate one variant for each pair.")}

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Sizes</Text>
        <View style={styles.chipsRow}>{AVAILABLE_SIZES.map((sz) => chip(sz, selectedSizes.includes(sz), () => toggleSize(sz)))}</View>

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Colours</Text>
        <View style={styles.chipsRow}>
          {AVAILABLE_COLORS.map((col) => chip(col, selectedColors.includes(col), () => toggleColor(col)))}
        </View>

        <Button
          title={plannedVariants > 0 ? `Generate ${plannedVariants} ${plannedVariants === 1 ? "variant" : "variants"}` : "Pick sizes or colours"}
          variant="outline"
          disabled={plannedVariants === 0}
          onPress={handleGenerateVariants}
        />

        {variants.length > 0 && (
          <View style={[styles.variantList, { borderTopColor: colors.borderSubtle }]}>
            {variants.map((v) => (
              <View key={v.id} style={styles.variantRow}>
                <View style={styles.variantMeta}>
                  <Text style={[styles.variantAttr, { color: colors.textPrimary }]}>
                    {[v.size, v.color].filter(Boolean).join(" \u00B7 ") || "Standard"}
                  </Text>
                  <Text style={[styles.variantSku, { color: colors.textSecondary }]}>SKU {v.sku}</Text>
                </View>
                <Text style={[styles.variantStock, { color: colors.textSecondary }]}>{v.stock} in stock</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Button title="Add to catalogue" variant="gold" size="lg" loading={createMutation.isPending} onPress={handlePressSubmit} />

      <AIStudioLightboxModal
        visible={!!aiStudioPhoto}
        imageUri={aiStudioPhoto?.uri ?? null}
        onClose={() => setAiStudioPhoto(null)}
        onApply={(enhancedUri) => {
          setPhotos((prev) =>
            prev.map((p) =>
              p.id === aiStudioPhoto?.id
                ? { ...p, uri: enhancedUri, thumbnailUri: enhancedUri }
                : p
            )
          );
        }}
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
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  sectionHead: {
    gap: 4,
  },
  cardTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    letterSpacing: -0.3,
  },
  cardHint: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  fieldLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
    marginTop: 2,
  },
  textBold: {
    fontFamily: fontFamilies.bodyBold,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  photoTile: {
    width: "48%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 8,
    gap: 6,
  },
  thumbnail: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
  },
  coverBadge: {
    position: "absolute",
    top: 14,
    left: 14,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: tokens.radii.full,
  },
  coverBadgeText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 9.5,
    letterSpacing: 1,
  },
  photoMeta: {
    fontFamily: fontFamilies.body,
    fontSize: 11,
  },
  photoActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  photoAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 8,
    borderRadius: tokens.radii.full,
  },
  photoActionText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
  },
  photoEmpty: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  photoEmptyGlyph: {
    fontSize: 34,
    lineHeight: 42,
  },
  photoEmptyText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  photoEmptyHint: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: "center",
  },
  processingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  processingText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },
  flexItem: {
    flex: 1,
  },
  multiline: {
    height: 96,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
  inputPair: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  variantList: {
    borderTopWidth: 1,
    paddingTop: 6,
  },
  variantRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  variantMeta: {
    flex: 1,
    gap: 2,
  },
  variantAttr: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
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
