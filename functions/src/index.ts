import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { deleteAccountData } from './account';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onCall } from 'firebase-functions/v2/https';
import { firestoreStore } from './adapters/firestore';
import { geminiRest } from './adapters/gemini';
import { oembedFetch } from './adapters/oembed';
import { analyzeVideo } from './analyze';
import { config } from './config';
import { youtubeChannelImage, youtubeDuration, youtubeSearch, youtubeViews } from './adapters/youtube';
import { adminCorrections, adminDetail, adminEdit, adminImport, adminQueue, adminRemove, adminStats, adminVerify } from './admin';
import { IMPORT_PROMPT } from './importPrompt';
import { popularPage, popularVideos } from './popular';
import { channelImages, rateVideo, setSaved, videoRatings } from './community';
import { handleAdmin, handleAnalyze, handlePopular, handleRate, handleRatings, handleReport, handleSaved, handleSearch } from './handlers';
import { reportRecipe } from './report';
import { handleReviews } from './reviews';
import { searchVideos } from './search';
import { withChannelImage } from './videos';

initializeApp();
const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
const YOUTUBE_API_KEY = defineSecret('YOUTUBE_API_KEY');

export const analyze = onCall(
  {
    region: config.region,
    secrets: [GEMINI_API_KEY, YOUTUBE_API_KEY],
    enforceAppCheck: true,
    timeoutSeconds: 300,
    memory: '512MiB',
    // 한꺼번에 몰려도 한도 확인이 따라가도록 인스턴스를 제한한다.
    maxInstances: 5,
    concurrency: 20,
  },
  request =>
    handleAnalyze(
      async input => {
        const result = await analyzeVideo(
          {
            store: firestoreStore(getFirestore()),
            now: Date.now,
            sleep: ms => new Promise(r => setTimeout(r, ms)),
            oembed: oembedFetch(),
            duration: youtubeDuration(YOUTUBE_API_KEY.value()),
            gemini: geminiRest({ apiKey: GEMINI_API_KEY.value(), model: config.model }),
          },
          { ...input, admin: isAdmin(input.uid) },
        );
        if (!result.ok) return result;
        const video = await withChannelImage(firestoreStore(getFirestore()), result.video, channelImage(), Date.now());
        return { ...result, video };
      },
      request.auth?.uid,
      request.data,
    ),
);

export const search = onCall(
  { region: config.region, secrets: [YOUTUBE_API_KEY], enforceAppCheck: true, timeoutSeconds: 30, maxInstances: 3 },
  request =>
    handleSearch(
      (query, uid) =>
        searchVideos(
          { store: firestoreStore(getFirestore()), fetchSearch: youtubeSearch(YOUTUBE_API_KEY.value()) },
          { query, uid, now: Date.now(), admin: isAdmin(uid) },
        ),
      request.auth?.uid,
      request.data,
    ),
);

export const report = onCall({ region: config.region, enforceAppCheck: true, timeoutSeconds: 30, maxInstances: 3 }, request =>
  handleReport(
    input => reportRecipe(firestoreStore(getFirestore()), { ...input, now: Date.now() }),
    request.auth?.uid,
    request.data,
  ),
);

const light = { region: config.region, enforceAppCheck: true, timeoutSeconds: 30, maxInstances: 3 } as const;

export const save = onCall(light, request =>
  handleSaved(input => setSaved(firestoreStore(getFirestore()), input), request.auth?.uid, request.data),
);

export const rate = onCall(light, request =>
  handleRate(input => rateVideo(firestoreStore(getFirestore()), input), request.auth?.uid, request.data),
);

export const reviews = onCall(light, request => handleReviews(firestoreStore(getFirestore()), request.auth?.uid, request.data));

// 로그인 계정까지 서버에서 지운다(폰에서 지우면 방금 로그인한 것이 아니라고 거절될 수 있다).
export const deleteAccount = onCall({ ...light, timeoutSeconds: 120 }, async request => {
  const uid = request.auth?.uid;
  if (!uid) return { ok: false, code: 'unauthenticated' };
  await deleteAccountData(firestoreStore(getFirestore()), uid);
  await getAuth().deleteUser(uid);
  return { ok: true };
});

const channelImage = () => youtubeChannelImage(YOUTUBE_API_KEY.value());
const pictured = { ...light, secrets: [YOUTUBE_API_KEY] };

export const ratings = onCall(pictured, request =>
  handleRatings(
    ids => videoRatings(firestoreStore(getFirestore()), ids),
    request.auth?.uid,
    request.data,
    ids => channelImages(firestoreStore(getFirestore()), ids, channelImage(), Date.now()),
  ),
);

// 조회수를 처음 받을 때는 영상 수만큼 저장하므로 시간을 넉넉히 둔다.
export const popular = onCall({ ...pictured, timeoutSeconds: 60 }, request => {
  const store = firestoreStore(getFirestore());
  const image = channelImage();
  const views = youtubeViews(YOUTUBE_API_KEY.value());
  return handlePopular(
    {
      legacy: () => popularVideos(store, Date.now(), image, views),
      page: q => popularPage(store, Date.now(), q, { image, views }),
    },
    request.auth?.uid,
    request.data,
  );
});

// 운영자 계정 번호(쉼표로 구분). functions/.env 에 적는다. 비밀은 아니지만 저장소에는 올리지 않는다.
const ADMIN_UIDS = defineString('ADMIN_UIDS', { default: '' });
const adminList = () => ADMIN_UIDS.value().split(',').map(s => s.trim()).filter(Boolean);
function isAdmin(uid: string | undefined) {
  return !!uid && adminList().includes(uid);
}

export const admin = onCall({ ...light, timeoutSeconds: 60 }, request => {
  const store = firestoreStore(getFirestore());
  return handleAdmin(
    {
      admins: adminList(),
      run: async (action, d) => {
        const videoId = String(d.videoId ?? '');
        switch (action) {
          case 'queue': return adminQueue(store);
          case 'detail': return (await adminDetail(store, videoId)) ?? null;
          case 'verify': return adminVerify(store, videoId, d.verified !== false);
          case 'edit': return adminEdit(store, videoId, (d.patch ?? {}) as Record<string, unknown>);
          case 'remove': return adminRemove(store, videoId);
          case 'prompt': return IMPORT_PROMPT;
          case 'corrections': return adminCorrections(store);
          case 'import': return adminImport(store, { oembed: oembedFetch(), now: Date.now() }, String(d.text ?? ''), videoId);
          case 'stats': return adminStats(store, Date.now());
          default: return null;
        }
      },
    },
    request.auth?.uid,
    request.data,
  );
});
