import { requestAnalysis } from '../api/analyze';
import { markSaved } from '../api/community';
import { getRecipe, saveRecipe, type Db } from '../db/recipes';

export async function addRecipe(
  db: Db,
  videoId: string,
  signal: AbortSignal,
  request: typeof requestAnalysis = requestAnalysis,
): Promise<'saved' | 'exists' | 'cancelled'> {
  if (await getRecipe(db, videoId)) return 'exists';
  try {
    const recipe = await request(videoId, signal);
    if (signal.aborted) return 'cancelled';
    await saveRecipe(db, recipe);
    markSaved(recipe.videoId, true);
    return 'saved';
  } catch (e) {
    if (signal.aborted) return 'cancelled';
    throw e;
  }
}
