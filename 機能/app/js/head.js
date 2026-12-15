// 本棚を表示する前に、<html> に印を付ける(ちらつかないように <head> の中で読む)

// スマホ・タブレット(下の MOBILE と同じ判定)なら html に touch を付ける。一部の端末は「マウスあり」と答えるので、hover の判定には頼らない
if(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||(window.matchMedia&&matchMedia('(hover:none) and (pointer:coarse)').matches))document.documentElement.classList.add('touch');

// 表紙の大きさ(小・中・大)。保存は ebookshelf:csize(中のときは保存しない)
try{
  var C=localStorage.getItem('ebookshelf:csize');
  if(C==='s'||C==='l')document.documentElement.setAttribute('data-cs',C)
}catch(e){}

// アプリとして置く(Chrome・Edge・Android)の案内を、ブラウザの自動の表示の代わりに、アイコンを押したときに出す(機能/app/js/menus.js の instApp)
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__bip=e});
