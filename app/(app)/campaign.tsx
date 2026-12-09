import { ScrollView, View } from 'react-native';

import { HeaderTitleCard, Screen } from '@/components/ui';
import { CampaignProgressCard } from '@/features/campaign/campaign-progress-card';
import { spacing } from '@/theme';

export default function CampaignScreen() {
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing[16], paddingBottom: 120 }}>
          <HeaderTitleCard
            title="Campaign Target"
            subtitle="Track hours, approved days & pace"
            backUrl="/(app)/home"
          />
          <CampaignProgressCard />
        </View>
      </ScrollView>
    </Screen>
  );
}
