import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { DiaryProvider } from '../context/DiaryContext';
import { COLORS } from '../../constants/theme';
import { Provider } from 'react-redux';
import { store } from '../services/store';

export default function RootLayout() {
  return (
    <Provider store={store}>
    <DiaryProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.placeholder,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="home-outline"
                size={size}
                color={typeof color === 'string' ? color : COLORS.primary}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="explore"
          options={{
            title: 'Explore',
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="compass-outline"
                size={size}
                color={typeof color === 'string' ? color : COLORS.primary}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="diary"
          options={{
            title: 'Diary',
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="book-outline"
                size={size}
                color={typeof color === 'string' ? color : COLORS.primary}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="person-outline"
                size={size}
                color={typeof color === 'string' ? color : COLORS.primary}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="nutrition"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="water"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="edit-meal"
          options={{
            href: null,
          }}
        />

        <Tabs.Screen name="meal/[id]" options={{ href: null }} />
        <Tabs.Screen name="auth" options={{ href: null }} />
        <Tabs.Screen name="create-meal" options={{ href: null }} />
        <Tabs.Screen name="verify-email" options={{ href: null }} />
        <Tabs.Screen name="forgot-password" options={{ href: null }} />
        <Tabs.Screen name="reset-password" options={{ href: null }} />
        <Tabs.Screen name="edit-profile" options={{ href: null }} />
        <Tabs.Screen name="weight-log" options={{ href: null }} />
        <Tabs.Screen name="statistics" options={{ href: null }} />
        <Tabs.Screen name="recipes" options={{ href: null }} />
        <Tabs.Screen name="recipe/[id]" options={{ href: null }} />
        <Tabs.Screen name="meal-plans" options={{ href: null }} />
        <Tabs.Screen name="meal-plan/[id]" options={{ href: null }} />
        <Tabs.Screen name="reminders" options={{ href: null }} />
        <Tabs.Screen name="account" options={{ href: null }} />
        <Tabs.Screen name="admin" options={{ href: null }} />
      </Tabs>
    </DiaryProvider>
    </Provider>
  );
}
