import { useRoute, type RouteProp } from '@react-navigation/native';
import { ExternalLink } from 'lucide-react-native';
import { Linking, Pressable, Text, View } from 'react-native';
import { Group, SubPage } from '../components/profile/SettingsUI';
import { LICENSES, PHOTO_CREDITS } from '../i18n/accountStrings';
import { useI18n } from '../i18n/I18nProvider';
import type { RootStackParamList } from '../navigation/types';
import { palette } from '../theme/palette';

export function LegalScreen() {
  const { doc } = useRoute<RouteProp<RootStackParamList, 'Legal'>>().params;
  const { t } = useI18n();
  const l = t.account.legal;

  if (doc === 'licenses') {
    return (
      <SubPage title={l.licenses.title} subtitle={l.licenses.updated}>
        <Group>
          {LICENSES.map((x) => (
            <View key={x.name} className="flex-row items-center justify-between gap-4 px-4 py-3">
              <Text className="flex-1 font-sans-semibold text-[14px] text-ink">{x.name}</Text>
              <Text className="font-sans text-[13px] text-ink-500">{x.license}</Text>
            </View>
          ))}
        </Group>
        <Group title={l.licenses.photos} delay={60}>
          {PHOTO_CREDITS.map((c) => (
            <Pressable
              key={c.url}
              onPress={() => Linking.openURL(c.url)}
              accessibilityRole="link"
              accessibilityLabel={`${c.title}, ${c.author}, ${c.license}`}
              className="flex-row items-center gap-3 px-4 py-3"
            >
              <View className="flex-1">
                <Text className="font-sans-semibold text-[14px] text-ink" numberOfLines={1}>
                  {c.title}
                </Text>
                <Text className="mt-0.5 font-sans text-[12px] text-ink-500">
                  {c.author} · {c.license}
                </Text>
              </View>
              <ExternalLink size={16} color={palette.ink[400]} />
            </Pressable>
          ))}
        </Group>
      </SubPage>
    );
  }

  const d = doc === 'privacy' ? l.privacy : l.terms;
  return (
    <SubPage title={d.title} subtitle={d.updated}>
      <Group>
        {d.sections.map((sec) => (
          <View key={sec.h} className="px-4 py-3.5">
            <Text className="font-sans-bold text-[15px] text-ink">{sec.h}</Text>
            <Text className="mt-1 font-sans text-[14px] leading-[21px] text-ink-600">{sec.p}</Text>
          </View>
        ))}
      </Group>
    </SubPage>
  );
}
