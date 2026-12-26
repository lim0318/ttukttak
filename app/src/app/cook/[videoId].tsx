import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CookView from '../../components/CookView';
import { getSettings, getState, setSetting, type Settings } from '../../db/meta';
import { getRecipe, saveRecipe } from '../../db/recipes';
import { recallPreview } from '../../flow/previewCache';
import { servingFactor } from '../../shared/amount';
import type { Recipe } from '../../shared/recipe';
import { DARK } from '../../theme';

export default function Cook() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [previewOnly, setPreviewOnly] = useState(false);
  const [options, setOptions] = useState<(Settings & { servings?: number }) | null>(null);

  useEffect(() => {
    getRecipe(db, videoId).then(r => {
      setRecipe(r ?? recallPreview(videoId));
      setPreviewOnly(!r);
    });
    Promise.all([getSettings(db), getState(db, videoId)]).then(([settings, state]) => {
      setOptions({ ...settings, servings: state.servings });
      // 말풍선은 처음 요리할 때 한 번만 보인다.
      if (!settings.voiceTipSeen) setSetting(db, 'voiceTipSeen', true);
    });
  }, [db, videoId]);

  const keepAwake = options?.keepAwake;
  useEffect(() => {
    if (!keepAwake) return;
    activateKeepAwakeAsync('cook');
    return () => void deactivateKeepAwake('cook');
  }, [keepAwake]);

  if (!recipe || !options) return null;

  const change = (next: Recipe) => {
    setRecipe(next);
    // 담지 않은 미리보기는 폰에 남기지 않는다.
    if (!previewOnly) saveRecipe(db, next);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: DARK.bg }} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />
      <CookView
        onClose={() => router.back()}
        recipe={recipe}
        onChange={change}
        onFinish={() => router.replace(`/done/${videoId}`)}
        factor={servingFactor(recipe.servings, options.servings)}
        loop={options.autoLoop}
        fontScale={options.fontScale}
        rate={options.playbackRate}
        voiceTip={!options.voiceTipSeen}
        askVoice={!options.voiceAgreed}
        onVoiceAgree={() => {
          setOptions({ ...options, voiceAgreed: true });
          setSetting(db, 'voiceAgreed', true);
        }}
        onRate={rate => {
          setOptions({ ...options, playbackRate: rate });
          setSetting(db, 'playbackRate', rate);
        }}
      />
    </SafeAreaView>
  );
}
