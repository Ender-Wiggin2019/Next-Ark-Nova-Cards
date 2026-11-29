import { CloudOff, Server } from 'lucide-react';
import { useTranslation } from 'next-i18next';
import React from 'react';
import { toast } from 'sonner';
import { useRuntimeMode } from '@/components/runtime/RuntimeModeProvider';
import { Button } from '@/components/ui/button';
import { checkApiCapabilities, isStaticSiteBuild } from '@/lib/runtime-mode';

export default function RuntimeModeToggle() {
  const { t } = useTranslation('common');
  const { mode, isReady, apiCapabilities, setMode } = useRuntimeMode();
  const [checkingApi, setCheckingApi] = React.useState(false);
  const nextMode = mode === 'offline' ? 'api' : 'offline';
  const label = t(`runtimeMode.${mode}`);
  const readOnly =
    mode === 'api' &&
    isStaticSiteBuild &&
    apiCapabilities?.writes.quizSubmit !== true;
  const modeLabel = readOnly ? t('runtimeMode.readOnly') : label;
  const nextLabel = t(`runtimeMode.switchTo.${nextMode}`);
  const accessibleLabel = readOnly ? `${modeLabel}. ${nextLabel}` : nextLabel;
  const ModeIcon = mode === 'offline' ? CloudOff : Server;

  if (!isStaticSiteBuild) return null;

  const handleToggle = async () => {
    if (nextMode !== 'api') {
      if (!setMode(nextMode)) {
        toast.error(t('runtimeMode.persistenceUnavailable'));
      }
      return;
    }

    setCheckingApi(true);
    try {
      await checkApiCapabilities();
      if (!setMode('api')) {
        toast.error(t('runtimeMode.persistenceUnavailable'));
      }
    } catch {
      toast.error(t('runtimeMode.apiUnavailable'));
    } finally {
      setCheckingApi(false);
    }
  };

  return (
    <div className='pointer-events-auto'>
      <Button
        type='button'
        variant='outline'
        size='sm'
        disabled={!isReady || checkingApi}
        onClick={handleToggle}
        aria-label={accessibleLabel}
        title={accessibleLabel}
        className='h-10 rounded-full border-border/70 bg-card/70 px-3 text-xs shadow-lg shadow-sage-800/5 backdrop-blur-md hover:bg-primary/10 hover:text-primary dark:bg-sage-950/70'
      >
        <ModeIcon className='mr-1.5 h-4 w-4' aria-hidden='true' />
        <span className='hidden sm:inline'>{modeLabel}</span>
      </Button>
    </div>
  );
}
