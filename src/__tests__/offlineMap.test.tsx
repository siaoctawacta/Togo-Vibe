import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, render } from '@testing-library/react-native';
import { OfflineMapCanvas } from '../components/map/OfflineMapCanvas';
import { MAP_ITEMS, TOGO_REGION } from '../data/smartMap';
import { I18nProvider } from '../i18n/I18nProvider';

// The offline map was written for web; Android builds without a Maps key now use it on phones.
test('offline map renders on native with pins', async () => {
  const onSelect = jest.fn();
  const r = await render(
    <I18nProvider initialLang="en">
      <OfflineMapCanvas
        items={MAP_ITEMS}
        selectedKey={null}
        onSelect={onSelect}
        onMapPress={() => {}}
        initialRegion={TOGO_REGION}
        onRegionChange={() => {}}
        user={null}
        insets={{ top: 0, bottom: 0 }}
      />
    </I18nProvider>,
  );
  // The map draws once it knows its size, as on a phone after the first layout pass.
  const root = r.container.queryAll((n) => typeof n.props.onLayout === 'function')[0];
  await act(async () => {
    fireEvent(root, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
  });
  expect(r.getAllByText(/GHANA|BÉNIN/).length).toBeGreaterThan(0);
});
