// WebView 안에서 도는 유튜브 공식 IFrame 플레이어. 화면 위에 아무것도 겹치지 않는다.
export function playerHtml(videoId: string, debug = false): string {
  return `<!DOCTYPE html>
<html>
<head>
<!-- PC 크기로 그리고 줄여서 보여준다. 유튜브가 띄우는 제목·일시정지 표시가 그만큼 작아진다. -->
<meta name="viewport" content="width=1920, minimum-scale=0.1">
<style>html,body,#player{margin:0;padding:0;width:100%;height:100%;background:#000}</style>
</head>
<body>
<div id="player"></div>
${debug ? '<div id="dbg" style="position:fixed;left:0;top:0;right:0;padding:14px;font:40px monospace;color:#0f0;background:rgba(0,0,0,.65);z-index:9;pointer-events:none"></div>' : ''}
<script id="app">
  var player, segment, ready = false, loop = true, rate = 1, muted = false;
  function post(m) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function from() { return Math.max(0, segment[0] - 1); }
  function to() { var d = player.getDuration() || Infinity; return Math.min(d, segment[1] + 1); }
  // 재생 중에 playVideo 를 또 부르면 조작 버튼이 다시 뜬다.
  // 진단용: 몇 번 되감았고 마지막으로 왜 되감았는지 센다. 동작에는 영향이 없다.
  var seeks = 0, why = '-', events = '';
  function seek(reason) { seeks++; why = reason; player.seekTo(from(), true); }
  function restart() { seek('restart'); if (player.getPlayerState() !== 1) player.playVideo(); }
  var debug = ${debug};
  function show() {
    if (!debug) return;
    var el = document.getElementById('dbg');
    if (!el) return;
    var t = ready ? player.getCurrentTime() : -1;
    el.textContent = 'seg ' + (segment ? segment[0] + '-' + segment[1] : '-') + ' | from ' + (segment && ready ? from() : '-') + ' to ' + (segment && ready ? to() : '-') + '\\nt ' + t.toFixed(1) + ' | state ' + (ready ? player.getPlayerState() : '-') + ' | dur ' + (ready ? player.getDuration() : '-') + '\\nseeks ' + seeks + ' (' + why + ') | rate ' + rate + ' | loop ' + loop + '\\n' + events;
  }
  // 유튜브 자막 끄기. 문서에 없는 방법이라 유튜브가 바꾸면 다시 나올 수 있다.
  function noCaptions() { if (player.unloadModule) { player.unloadModule('captions'); player.unloadModule('cc'); } }
  window.setLoop = function (on) { loop = on; };
  window.setRate = function (r) { rate = r; if (ready) player.setPlaybackRate(rate); };
  function applyMute() { if (muted) player.mute(); else player.unMute(); }
  window.setMuted = function (on) { muted = on; if (ready) applyMute(); };
  window.control = function (name) {
    if (!ready || !segment) return;
    if (name === 'pause') player.pauseVideo();
    // 반복을 끄면 장면 끝에서 멈춰 있다. 그때의 "재생"은 처음부터 다시 튼다.
    else if (!loop && player.getCurrentTime() >= to()) restart();
    else player.playVideo();
  };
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
        onReady: function () { ready = true; noCaptions(); if (muted) applyMute(); if (rate !== 1) player.setPlaybackRate(rate); if (segment) restart(); },
        onApiChange: noCaptions,
        onStateChange: function (e) { events = ('st' + e.data + ' ' + events).slice(0, 60); if (e.data === 1) { noCaptions(); if (!loop && segment && player.getCurrentTime() >= to()) restart(); } if (e.data === YT.PlayerState.ENDED && segment && loop) restart(); },
        onError: function (e) { post({ type: 'error', code: e.data }); }
      }
    });
  };
  setInterval(function () {
    show();
    if (!ready || !segment) return;
    noCaptions(); // 자막 모듈이 늦게 로드되는 경우까지 끈다.
    var t = player.getCurrentTime();
    if (t < from() - 1 || (loop && t >= to())) seek(t < from() - 1 ? 'before' : 'after');
    else if (!loop && t >= to() && player.getPlayerState() === 1) player.pauseVideo();
  }, 250);
</script>
<script src="https://www.youtube.com/iframe_api"></script>
</body>
</html>`;
}
