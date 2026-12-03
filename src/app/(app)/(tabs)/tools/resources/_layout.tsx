import { Stack } from 'expo-router';
import { MatchingProvider } from '@/context/MatchingContext';
import { ResourcesProvider } from '@/context/ResourcesContext';

export default function ResourcesLayout() {
  return (
    <ResourcesProvider>
      <MatchingProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="quiz" />
          <Stack.Screen name="results" />
          <Stack.Screen name="[id]" />
        </Stack>
      </MatchingProvider>
    </ResourcesProvider>
  );
}
