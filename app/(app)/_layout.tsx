import { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View, AppState } from 'react-native';
import { AnimatedTabIcon } from '@/components/ui/animated-tab-icon';
import { NavBouquetBackdrop } from '@/components/ui/nav-bouquet-backdrop';
import { queryClient } from '@/lib/query-client';
import { queryKeys } from '@/lib/query-keys';
import { todayIso } from '@/lib/supabase-helpers';
import {
  reconcilePendingWidgetToggles,
  refreshWidgetFromCurrentPlan,
} from '@/lib/widget-bridge';
import { usePomodoroStore } from '@/stores';

export default function AppLayout() {
  // Global Pomodoro + Android home-screen widget background/active synchronizer
  useEffect(() => {
    const syncWidgetState = async () => {
      const reconciled = await reconcilePendingWidgetToggles();
      const activeDate = todayIso();
      if (reconciled > 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(activeDate) });
      }
      void refreshWidgetFromCurrentPlan(activeDate);
    };

    // 1. Sync timer once store finishes rehydrating from AsyncStorage and on mount
    if (usePomodoroStore.persist.hasHydrated()) {
      void usePomodoroStore.getState().syncBackgroundTime();
    }
    const unsubHydration = usePomodoroStore.persist.onFinishHydration(() => {
      void usePomodoroStore.getState().syncBackgroundTime();
    });
    void syncWidgetState();

    // 2. Sync timer & widget toggles when AppState changes to active
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void usePomodoroStore.getState().syncBackgroundTime();
        void syncWidgetState();
      }
    });

    // 3. Periodic check every 5 seconds to catch timer expiration while inside the app on other screens
    const checkInterval = setInterval(() => {
      const { isRunning, isPaused, targetEndTime } = usePomodoroStore.getState();
      if (isRunning && !isPaused && targetEndTime) {
        if (Date.now() >= targetEndTime) {
          void usePomodoroStore.getState().syncBackgroundTime();
        }
      }
    }, 5000);

    return () => {
      unsubHydration();
      subscription.remove();
      clearInterval(checkInterval);
    };
  }, []);

  const tabBarStyleResolved = [
    {
      position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
      bottom: Platform.OS === 'ios' ? 24 : 18,
      left: Platform.OS === 'web' ? '50%' : 16,
      right: Platform.OS === 'web' ? 'auto' : 16,
      width: Platform.OS === 'web' ? '92%' : undefined,
      maxWidth: 480,
      alignSelf: 'center',
      height: 64,
      borderRadius: 32,
      backgroundColor: '#FFF6DC',
      borderWidth: 1.5,
      borderTopColor: 'rgba(255, 253, 244, 0.92)',
      borderLeftColor: 'rgba(255, 253, 244, 0.88)',
      borderRightColor: 'rgba(4, 34, 50, 0.24)',
      borderBottomColor: 'rgba(4, 34, 50, 0.30)',
      paddingHorizontal: 8,
      paddingBottom: 0,
      paddingTop: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      elevation: 10,
      shadowColor: '#042232',
      shadowOffset: { width: 4, height: 6 },
      shadowOpacity: 0.3,
      shadowRadius: 14,
      zIndex: 99999,
    },
    Platform.OS === 'web' &&
      ({
        transform: 'translateX(-50%)',
        boxShadow:
          '6px 8px 18px rgba(4, 34, 50, 0.32), -2px -2px 8px rgba(255, 239, 196, 0.16), inset 2px 2px 4px rgba(255, 253, 244, 0.90), inset -2px -2px 4px rgba(210, 188, 130, 0.42)',
        backdropFilter: 'blur(16px) saturate(160%)',
        WebkitBackdropFilter: 'blur(16px) saturate(160%)',
      } as any),
  ];

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        ...({ safeAreaInsets: { bottom: 0, top: 0 } } as any),
        tabBarItemStyle: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          height: 62,
          paddingVertical: 0,
        },
        tabBarIconStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          alignSelf: 'center',
          width: '100%',
          height: '100%',
        },
        tabBarStyle: tabBarStyleResolved,
        tabBarBackground: () => (
          <View
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              width: '100%',
              height: '100%',
              borderRadius: 31,
              overflow: 'hidden',
            }}
          >
            <NavBouquetBackdrop />
          </View>
        ),
      }}
    >
      {/* Main Visible Tabs (4 Items) */}
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon name="home" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="accountability"
        options={{
          title: 'Plan',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon name="accountability" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="pomodoro"
        options={{
          title: 'Timer',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon name="pomodoro" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="statistics"
        options={{
          title: 'Stats',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon name="statistics" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Settings',
          tabBarIcon: ({ focused }) => <AnimatedTabIcon name="profile" focused={focused} />,
        }}
      />

      {/* Hidden tabs */}
      <Tabs.Screen name="campaign" options={{ href: null }} />
      <Tabs.Screen name="journey" options={{ href: null }} />
      <Tabs.Screen name="planner" options={{ href: null }} />
      <Tabs.Screen name="achievements" options={{ href: null }} />
      <Tabs.Screen name="testing" options={{ href: null }} />
      <Tabs.Screen name="dashboard" options={{ href: null }} />
      <Tabs.Screen name="pyq" options={{ href: null }} />
      <Tabs.Screen name="flashcards" options={{ href: null }} />
      <Tabs.Screen name="water" options={{ href: null }} />
      <Tabs.Screen name="english" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="notifications-settings" options={{ href: null }} />
      <Tabs.Screen name="urge-control" options={{ href: null }} />
      <Tabs.Screen name="companion" options={{ href: null }} />
    </Tabs>
  );
}
