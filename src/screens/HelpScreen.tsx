import { useNavigation } from '@react-navigation/native';
import { ChevronDown, Lightbulb, Mail, MessageCircle, Sparkles, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Group, Row, SubPage } from '../components/profile/SettingsUI';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '../config/app';
import { useI18n } from '../i18n/I18nProvider';
import { diagnostics, openMail, openWhatsApp } from '../state/contact';
import { palette } from '../theme/palette';

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(open ? '180deg' : '0deg', { duration: 220 }) }] }));
  return (
    <View>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-[56px] flex-row items-center gap-3 px-4 py-3"
      >
        <Text className="flex-1 font-sans-semibold text-[15px] leading-5 text-ink">{q}</Text>
        <Animated.View style={chevron}>
          <ChevronDown size={18} color={palette.ink[400]} />
        </Animated.View>
      </Pressable>
      {open ? (
        <Animated.Text entering={FadeIn.duration(200)} className="px-4 pb-4 font-sans text-[14px] leading-[21px] text-ink-600">
          {a}
        </Animated.Text>
      ) : null}
    </View>
  );
}

export function HelpScreen() {
  const navigation = useNavigation();
  const { t, lang } = useI18n();
  const h = t.account.help;
  const hasContact = !!SUPPORT_EMAIL || !!SUPPORT_WHATSAPP;

  return (
    <SubPage title={h.title}>
      <Group title={h.faqTitle}>
        {h.faq.map((f) => (
          <Faq key={f.q} q={f.q} a={f.a} />
        ))}
      </Group>

      <Group title={h.contactTitle} footer={hasContact ? undefined : h.noContact} delay={60}>
        <Row Icon={Sparkles} tone="gold" label={h.askAfiwa} sub={h.askAfiwaSub} onPress={() => navigation.navigate('Tabs', { screen: 'Guide' })} />
        {SUPPORT_EMAIL ? <Row Icon={Mail} tone="forest" label={h.email} sub={SUPPORT_EMAIL} role="link" onPress={() => openMail(SUPPORT_EMAIL, h.feedbackSubject)} /> : null}
        {SUPPORT_WHATSAPP ? <Row Icon={MessageCircle} tone="forest" label={h.whatsapp} sub={`+${SUPPORT_WHATSAPP}`} role="link" onPress={() => openWhatsApp(SUPPORT_WHATSAPP)} /> : null}
        {SUPPORT_EMAIL ? (
          <Row
            Icon={TriangleAlert}
            tone="amber"
            label={h.report}
            sub={h.reportSub}
            role="link"
            onPress={() => openMail(SUPPORT_EMAIL, h.reportSubject, diagnostics(h.reportBody, lang))}
          />
        ) : null}
        {SUPPORT_EMAIL ? (
          <Row Icon={Lightbulb} tone="lagoon" label={h.suggest} sub={h.suggestSub} role="link" onPress={() => openMail(SUPPORT_EMAIL, h.suggestSubject, h.suggestBody)} />
        ) : null}
      </Group>
    </SubPage>
  );
}
