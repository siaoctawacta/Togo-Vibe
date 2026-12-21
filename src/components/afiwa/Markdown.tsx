import { Fragment } from 'react';
import { Text, View } from 'react-native';

/**
 * The small Markdown subset Afiwa writes: paragraphs, "- " bullets, "### " day
 * titles, **bold** and _italic_. Anything else shows as plain text.
 */

function inline(text: string, keyBase: string) {
  // Split on **bold**, _italic_ and *italic* runs, keeping the markers to tell them apart.
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_\s][^_]*_|\*[^*\s][^*]*\*)/g).filter(Boolean);
  return parts.map((p, i) => {
    const key = `${keyBase}-${i}`;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) {
      return (
        <Text key={key} className="font-sans-bold text-ink">
          {p.slice(2, -2)}
        </Text>
      );
    }
    if ((p.startsWith('_') && p.endsWith('_')) || (p.startsWith('*') && p.endsWith('*') && p.length > 2)) {
      return (
        <Text key={key} className="font-sans text-ink-500">
          {p.slice(1, -1)}
        </Text>
      );
    }
    return <Fragment key={key}>{p}</Fragment>;
  });
}

/** Markdown text for speech: no markers, bullets read as separate sentences. */
export function plainText(md: string) {
  return md
    .split('\n')
    .map((l) => l.replace(/^#{1,6}\s*/, '').replace(/^[-•*]\s+/, '').trim())
    .filter(Boolean)
    .join('. ')
    .replace(/\*\*|__|[_*]/g, '')
    .replace(/\.\s*\./g, '.')
    .replace(/:\./g, ':');
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flush = (key: string) => {
    if (!bullets.length) return;
    const items = bullets;
    bullets = [];
    out.push(
      <View key={key} className="gap-1.5">
        {items.map((b, i) => (
          <View key={i} className="flex-row gap-2 pr-1">
            <View className="mt-[8px] h-[5px] w-[5px] rounded-full bg-forest" />
            <Text className="flex-1 font-sans text-[15px] leading-[22px] text-ink-800">{inline(b, `${key}-${i}`)}</Text>
          </View>
        ))}
      </View>,
    );
  };

  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-•*]\s+(.*)$/) ?? line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1]);
      return;
    }
    flush(`b${i}`);
    if (!line.trim()) return;
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    if (heading) {
      out.push(
        <Text key={i} className="mt-1 font-display text-[17px] leading-[22px] text-forest-900">
          {heading[1].replace(/\*\*/g, '')}
        </Text>,
      );
      return;
    }
    out.push(
      <Text key={i} className="font-sans text-[15px] leading-[22px] text-ink-800">
        {inline(line, `p${i}`)}
      </Text>,
    );
  });
  flush('b-end');

  return <View className="gap-2.5">{out}</View>;
}
