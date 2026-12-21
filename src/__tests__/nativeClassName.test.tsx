// On phones, NativeWind turns className into a style object. When the same element also gets a
// Reanimated animated style, both must reach the native view: earlier the class styles vanished
// (hero copy at the top-left, rows without flex-row, buttons without background).
import { expect, test } from '@jest/globals';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { cssInterop, registerCSS, render } from 'react-native-css-interop/test';
import { PressableScale } from '../components/PressableScale';

cssInterop(Animated.View, { className: 'style' });

const CSS = '.bg-red { background-color: #ff0000 } .p-4 { padding: 16px } .flex-row { flex-direction: row }';

function Box() {
  const animated = useAnimatedStyle(() => ({ opacity: 0.5 }));
  return <Animated.View testID="box" className="bg-red p-4 flex-row" style={animated} />;
}

type Rendered = { getByTestId: (id: string) => { props: { style?: unknown } } };
const hostStyle = (r: Rendered, testID: string) => StyleSheet.flatten(r.getByTestId(testID).props.style as never);

test('Animated.View keeps its classes next to an animated style', async () => {
  registerCSS(CSS);
  const r = await render(<Box />);
  expect(hostStyle(r, 'box')).toMatchObject({ backgroundColor: '#ff0000', padding: 16, flexDirection: 'row', opacity: 0.5 });
});

test('PressableScale keeps its classes (it animates its scale)', async () => {
  registerCSS(CSS);
  const r = await render(
    <PressableScale testID="btn" className="bg-red p-4 flex-row" onPress={() => {}}>
      {null}
    </PressableScale>,
  );
  expect(hostStyle(r, 'btn')).toMatchObject({ backgroundColor: '#ff0000', padding: 16, flexDirection: 'row', transform: [{ scale: 1 }] });
});
