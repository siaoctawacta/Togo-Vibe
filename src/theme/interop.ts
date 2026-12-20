import { cssInterop } from 'nativewind';
import Animated from 'react-native-reanimated';

// NativeWind only maps `className` on core RN components. Register the
// Reanimated ones we style with Tailwind classes. Imported once from App.tsx.
cssInterop(Animated.View, { className: 'style' });
cssInterop(Animated.Text, { className: 'style' });
cssInterop(Animated.ScrollView, { className: 'style', contentContainerClassName: 'contentContainerStyle' });
