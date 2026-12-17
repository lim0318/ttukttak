// WebView 안에서 도는 유튜브 공식 IFrame 플레이어. 화면 위에 아무것도 겹치지 않는다.
export function playerHtml(videoId: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<!-- PC 크기로 그리고 줄여서 보여준다. 유튜브가 띄우는 제목·일시정지 표시가 그만큼 작아진다. -->
<meta name="viewport" content="width=1920, minimum-scale=0.1">
<style>html,body,#player{margin:0;padding:0;width:100%;height:100%;background:#000}</style>
</head>
<body>
<div id="player"></div>
<script id="app">
  var player, segment, ready = false, loop = true, rate = 1;
  function post(m) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function from() { return Math.max(0, segment[0] - 1); }
  function to() { var d = player.getDuration() || Infinity; return Math.min(d, segment[1] + 1); }
  // 재생 중에 playVideo 를 또 부르면 조작 버튼이 다시 뜬다.
  function restart() { player.seekTo(from(), true); if (player.getPlayerState() !== 1) player.playVideo(); }
  // 유튜브 자막 끄기. 문서에 없는 방법이라 유튜브가 바꾸면 다시 나올 수 있다.
  function noCaptions() { if (player.unloadModule) { player.unloadModule('captions'); player.unloadModule('cc'); } }
  window.setLoop = function (on) { loop = on; };
  window.setRate = function (r) { rate = r; if (ready) player.setPlaybackRate(rate); };
  window.setSegment = function (start, end) {
    segment = [start, end];
    if (ready) restart();
  };
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('player', {
      videoId: '${videoId}',
      width: '100%',
      height: '100%',
      playerVars: { controls: 0, autoplay: 1, playsinline: 1, rel: 0 },
      events: {
        onReady: function () { ready = true; noCaptions(); if (rate !== 1) player.setPlaybackRate(rate); if (segment) restart(); },
        onApiChange: noCaptions,
        onStateChange: function (e) { if (e.data === 1) { noCaptions(); if (!loop && segment && player.getCurrentTime() >= to()) restart(); } if (e.data === YT.PlayerState.ENDED && segment && loop) restart(); },
        onError: function (e) { post({ type: 'error', code: e.data }); }
      }
    });
  };
  setInterval(function () {
    if (!ready || !segment) return;
    noCaptions(); // 자막 모듈이 늦게 로드되는 경우까지 끈다.
    var t = player.getCurrentTime();
    if (t < from() - 1 || (loop && t >= to())) player.seekTo(from(), true);
    else if (!loop && t >= to() && player.getPlayerState() === 1) player.pauseVideo();
  }, 250);
</script>
<script src="https://www.youtube.com/iframe_api"></script>
</body>
</html>`;
}
