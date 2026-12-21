import { Star, X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Review } from '../../data/types';
import type { ReviewTarget } from './ReviewsSection';
import { useI18n } from '../../i18n/I18nProvider';
import { useReviews } from '../../state/ReviewsProvider';
import { palette } from '../../theme/palette';
import { PressableScale } from '../PressableScale';

const MIN_CHARS = 10;
const MAX_CHARS = 500;

interface Props {
  visible: boolean;
  target: ReviewTarget;
  onClose: () => void;
  onPosted: () => void;
}

/** Bottom sheet to rate (1–5 stars) and comment. Posted reviews wait for moderation. */
export function ReviewComposer({ visible, target, onClose, onPosted }: Props) {
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const { add } = useReviews();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const canPost = rating > 0 && comment.trim().length >= MIN_CHARS;

  const close = () => {
    setRating(0);
    setComment('');
    onClose();
  };

  const post = () => {
    if (!canPost) return;
    add({
      targetType: target.kind,
      targetId: target.id,
      rating: rating as Review['rating'],
      comment: comment.trim(),
      lang,
    });
    setRating(0);
    setComment('');
    onPosted();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end">
        <Pressable onPress={close} accessibilityLabel={t.place.composer.cancel} className="absolute inset-0 bg-black/40" />
        <View style={{ paddingBottom: insets.bottom + 16 }} className="rounded-t-[32px] bg-sand px-5 pt-3">
          <View className="mb-3 h-1 w-10 self-center rounded-full bg-sand-200" />
          <View className="flex-row items-center justify-between">
            <Text accessibilityRole="header" className="flex-1 font-display text-[22px] text-ink">
              {t.place.composer.title.replace('{place}', target.title)}
            </Text>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t.place.composer.cancel}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-white"
            >
              <X size={18} color={palette.ink[600]} />
            </Pressable>
          </View>

          <View className="mt-5 items-center">
            <View className="flex-row gap-2" accessibilityRole="radiogroup">
              {[1, 2, 3, 4, 5].map((i) => (
                <Pressable
                  key={i}
                  onPress={() => setRating(i)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: rating === i }}
                  accessibilityLabel={`${i} / 5 · ${t.place.composer.words[i - 1]}`}
                  hitSlop={4}
                >
                  <Star
                    size={38}
                    color={i <= rating ? palette.gold.DEFAULT : palette.ink[200]}
                    fill={i <= rating ? palette.gold.DEFAULT : 'transparent'}
                    strokeWidth={1.6}
                  />
                </Pressable>
              ))}
            </View>
            <Text className="mt-2 font-sans-semibold text-[13px] text-ink-600">
              {rating ? t.place.composer.words[rating - 1] : t.place.composer.tapToRate}
            </Text>
          </View>

          <TextInput
            value={comment}
            onChangeText={(v) => setComment(v.slice(0, MAX_CHARS))}
            placeholder={t.place.composer.placeholder}
            placeholderTextColor={palette.ink[400]}
            accessibilityLabel={t.place.composer.placeholder}
            multiline
            textAlignVertical="top"
            className="mt-5 h-32 rounded-2xl bg-white p-4 font-sans text-[15px] leading-[22px] text-ink"
            style={{ outlineStyle: 'none' } as object}
          />
          <View className="mt-1.5 flex-row justify-between px-1">
            <Text className="font-sans text-[11px] text-ink-400">{t.place.composer.moderation}</Text>
            <Text className="font-sans text-[11px] text-ink-400">
              {comment.length}/{MAX_CHARS}
            </Text>
          </View>

          <PressableScale
            onPress={post}
            disabled={!canPost}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canPost }}
            className={`mt-4 h-[52px] items-center justify-center rounded-full ${canPost ? 'bg-forest' : 'bg-ink-200'}`}
          >
            <Text className={`font-sans-bold text-[15px] ${canPost ? 'text-white' : 'text-ink-500'}`}>
              {t.place.composer.submit}
            </Text>
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
