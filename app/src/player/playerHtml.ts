// WebView 안에서 도는 유튜브 공식 IFrame 플레이어. 화면 위에 아무것도 겹치지 않는다.
export function playerHtml(videoId: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body,#player{margin:0;padding:0;width:100%;height:100%;background:#000}</style>
</head>
<body>
<div id="player"></div>
<script id="app">
  var player, segment, ready = false;
  function post(m) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function from() { return Math.max(0, segment[0] - 1); }
  function to() { var d = player.getDuration() || Infinity; return Math.min(d, segment[1] + 1); }
  // 재생 중에 playVideo 를 또 부르면 조작 버튼이 다시 뜬다.
  function restart() { player.seekTo(from(), true); if (player.getPlayerState() !== 1) player.playVideo(); }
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
        onReady: function () { ready = true; if (segment) restart(); },
        onStateChange: function (e) { if (e.data === YT.PlayerState.ENDED && segment) restart(); },
        onError: function (e) { post({ type: 'error', code: e.data }); }
      }
    });
  };
  setInterval(function () {
    if (!ready || !segment) return;
    var t = player.getCurrentTime();
    if (t >= to() || t < from() - 1) player.seekTo(from(), true);
  }, 250);
</script>
<script src="https://www.youtube.com/iframe_api"></script>
</body>
</html>`;
}
