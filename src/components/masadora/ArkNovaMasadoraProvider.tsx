import { MasadoraProvider } from '@masadora/react';
import { createLocalSlot } from '@masadora/storage';
import React, { useMemo } from 'react';
import {
  ARK_NOVA_MASADORA_CONFIG,
  SOVEREIGN_SANCTUARY_PACK_ID,
} from '@/lib/masadora/config';

export function ArkNovaMasadoraProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const slot = useMemo(
    () =>
      createLocalSlot(ARK_NOVA_MASADORA_CONFIG, {
        dbName: 'ark-nova-masadora-v1',
        scope: 'local',
        starterFreePacks: {
          [SOVEREIGN_SANCTUARY_PACK_ID]: 3,
        },
        dailySupply: {
          defaultPackId: SOVEREIGN_SANCTUARY_PACK_ID,
          packsPerClaim: 2,
          rewardBalance: 20,
        },
      }),
    [],
  );

  return (
    <MasadoraProvider config={ARK_NOVA_MASADORA_CONFIG} slot={slot}>
      {children}
    </MasadoraProvider>
  );
}
