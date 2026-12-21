import { Clock3, PenLine, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import type { EntityKind, Review } from '../../data/types';
import { useI18n } from '../../i18n/I18nProvider';
import { useReviews } from '../../state/ReviewsProvider';
import { palette } from '../../theme/palette';
import { shadows } from '../../theme/shadows';
import { PressableScale } from '../PressableScale';
import { ReviewComposer } from './ReviewComposer';

const COLLAPSED = 3;

/** What is being reviewed: a place, restaurant or hotel. */
export interface ReviewTarget {
  kind: EntityKind;
  id: string;
  title: string;
  ratingAvg: number;
  reviewCount: number;
}

/** Rating summary, recent reviews and "Write a review" (new reviews await moderation). */
export function ReviewsSection({ target }: { target: ReviewTarget }) {
  const { t } = useI18n();
  const { reviewsFor } = useReviews();
  const reviews = reviewsFor(target.kind, target.id);
  const [expanded, setExpanded] = useState(false);
  const [composing, setComposing] = useState(false);
  const [thanked, setThanked] = useState(false);
  const shown = expanded ? reviews : reviews.slice(0, COLLAPSED);

  return (
    <View>
      <View style={shadows.card} className="flex-row items-center gap-4 rounded-3xl bg-white p-4">
        <View className="items-center">
          <Text className="font-display text-[40px] leading-[44px] text-ink">{target.reviewCount > 0 ? target.ratingAvg.toFixed(1) : '–'}</Text>
          <Stars value={target.ratingAvg} size={13} />
          <Text className="mt-1 font-sans text-[11px] text-ink-500">
            {t.place.reviewsCount.replace('{n}', target.reviewCount.toLocaleString())}
          </Text>
        </View>
        <View className="flex-1 border-l border-sand-100 pl-4">
          <PressableScale
            onPress={() => setComposing(true)}
            accessibilityRole="button"
            className="h-11 flex-row items-center justify-center gap-2 rounded-full bg-forest"
          >
            <PenLine size={15} color="#FFFFFF" />
            <Text className="font-sans-bold text-[13px] text-white">{t.place.writeReview}</Text>
          </PressableScale>
          <Text className="mt-2 text-center font-sans text-[11px] leading-4 text-ink-400">
            {t.place.composer.moderation}
          </Text>
        </View>
      </View>

      {thanked && (
        <Animated.View entering={FadeInDown.duration(300)} className="mt-3 rounded-2xl bg-gold-50 px-4 py-3">
          <Text className="font-sans-semibold text-[13px] text-ink-800">{t.place.thanks}</Text>
        </Animated.View>
      )}

      {reviews.length === 0 ? (
        <Text className="mt-4 text-center font-sans text-[13px] text-ink-500">{t.place.noReviews}</Text>
      ) : (
        <View className="mt-3 gap-3">
          {shown.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </View>
      )}

      {reviews.length > COLLAPSED && (
        <Pressable onPress={() => setExpanded((e) => !e)} hitSlop={8} className="mt-3 self-center px-3 py-1">
          <Text className="font-sans-bold text-[13px] text-forest">
            {expanded ? t.place.showFewer : t.place.showAll.replace('{n}', String(reviews.length))}
          </Text>
        </Pressable>
      )}

      <ReviewComposer
        visible={composing}
        target={target}
        onClose={() => setComposing(false)}
        onPosted={() => {
          setComposing(false);
          setThanked(true);
        }}
      />
    </View>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const { t, lang } = useI18n();
  const mine = review.status === 'pending';
  const name = mine ? t.place.you : review.author;
  const date = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { month: 'long', year: 'numeric' }).format(
    new Date(`${review.date}T12:00:00Z`),
  );
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      layout={LinearTransition}
      className={`rounded-3xl p-4 ${mine ? 'border border-dashed border-gold-600 bg-gold-50' : 'bg-white'}`}
    >
      <View className="flex-row items-center gap-3">
        <View className={`h-9 w-9 items-center justify-center rounded-full ${mine ? 'bg-gold' : 'bg-forest-50'}`}>
          <Text className={`font-sans-bold text-[14px] ${mine ? 'text-forest-900' : 'text-forest'}`}>{name[0]}</Text>
        </View>
        <View className="flex-1">
          <Text className="font-sans-bold text-[14px] text-ink">{name}</Text>
          <Text className="font-sans text-[11px] capitalize text-ink-500">{date}</Text>
        </View>
        <Stars value={review.rating} size={12} />
      </View>
      {review.comment ? (
        <Text className="mt-2.5 font-sans text-[14px] leading-[21px] text-ink-800">
          {review.comment}
        </Text>
      ) : null}
      {mine && (
        <View className="mt-2.5 flex-row items-center gap-1.5">
          <Clock3 size={12} color={palette.amber[700]} />
          <Text className="font-sans-semibold text-[11px] text-amber-700">{t.place.pending}</Text>
        </View>
      )}
    </Animated.View>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <View className="flex-row gap-0.5" accessibilityLabel={`${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = value >= i - 0.25;
        return (
          <Star
            key={i}
            size={size}
            color={filled ? palette.gold.DEFAULT : palette.ink[200]}
            fill={filled ? palette.gold.DEFAULT : palette.ink[200]}
          />
        );
      })}
    </View>
  );
}
