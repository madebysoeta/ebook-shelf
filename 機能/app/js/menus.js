// 画面上の操作:検索、並べ替え・サービス・使い方・表示の切り替えのメニュー、タブ
// (ほかのファイルと同じ場所(グローバル)に関数・変数を作る。読み込む順番は index.html の <script> の順)

$('#q').oninput=function(e){q=e.target.value.trim().toLowerCase();render()};
// 検索:虫眼鏡を押すと検索欄が開く(ボタンの並びの枠の幅のまま、右のボタンをすべて覆う)。空のまま離れる・Esc・✕ で閉じる(Esc・✕ は検索の言葉も消す)
function qOpen(o){
  var t=$('#tools');
  if(o&&!t.classList.contains('qon'))t.style.width=t.getBoundingClientRect().width+'px';
  if(!o)t.style.width='';
  t.classList.toggle('qon',o);$('#qBtn').setAttribute('aria-expanded',String(o));if(o)$('#q').focus()
}
function qClose(){var x=$('#q');if(x.value){x.value='';q='';render()}x.blur();qOpen(false);$('#qBtn').focus()}
$('#qX').onclick=qClose;
$('#qBtn').onclick=function(){qOpen(true)};
$('#q').addEventListener('blur',function(){if(!this.value)qOpen(false)});
$('#q').addEventListener('keydown',function(e){
  if(e.key!=='Escape')return;
  e.stopPropagation();
  qClose()
});
if($('#q').value)qOpen(true);
// メニューを、外をクリック・Escキーで閉じる(menu・btn:メニューと開くボタンのセレクタ、show:開け閉めする関数)
function autoClose(menu,btn,show){
  document.addEventListener('click',function(e){if(!$(menu).hidden&&!e.target.closest('.mw'))show(false)});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&!$(menu).hidden){show(false);$(btn).focus()}
  });
}
// 並べ替え:⇅ ボタンでメニューを開いて選ぶ
var SORTS={};
[].forEach.call(document.querySelectorAll('#sortMenu button'),function(b){SORTS[b.dataset.v]=b.textContent});
if(!SORTS[sort])sort='new';
function sortUi(){
  var t='並べ替え:'+SORTS[sort];$('#sortBtn').title=t;$('#sortBtn').setAttribute('aria-label',t);
  [].forEach.call(document.querySelectorAll('#sortMenu button'),function(b){b.setAttribute('aria-checked',String(b.dataset.v===sort))});
}
function sortMenu(open){$('#sortMenu').hidden=!open;$('#sortBtn').setAttribute('aria-expanded',String(open))}
$('#sortBtn').onclick=function(e){e.stopPropagation();var o=$('#sortMenu').hidden;closeMenus();sortMenu(o)};
[].forEach.call(document.querySelectorAll('#sortMenu button'),function(b){b.onclick=function(e){
  e.stopPropagation();
  sort=b.dataset.v;
  try{localStorage.setItem('ebookshelf:sort',sort)}catch(x){}
  sortUi();
  sortMenu(false);
  render();
}});
autoClose('#sortMenu','#sortBtn',sortMenu);
sortUi();
// 本の開き方・同期・追加・取り込み:丸いボタン(.qb)で、下の欄(#manage)にその中身(.mp)を出す。
// 開いているボタンをもう一度押す・✕・欄の外を押す(main.js)と閉じる。p:開く中身(''なら閉じる)
var MANT={mob:'本の開き方',bak:'同期',add:'本を追加',imp:'購入済み一覧から取り込む',svc:'対応サービス'};
// お知らせ(news.html):まだ見ていない新しいお知らせがあれば、ボタンに赤い印を付ける。一覧は 機能/app/js/news.js の NEWS
function newsDot(){
  var on=newsUnseen();
  $('#ndot').hidden=!on;
  $('#newsBtn').setAttribute('aria-label',on?'お知らせ(新しいお知らせがあります)':'お知らせ')
}
newsDot();
// お知らせのページから戻ったとき(ページが前のまま出るとき)も、印を直す
window.addEventListener('pageshow',newsDot);
function manOpen(p){
  var m=$('#manage');
  m.hidden=!p;
  [].forEach.call(document.querySelectorAll('.qb[data-p]'),function(b){b.setAttribute('aria-expanded',String(!!p&&b.dataset.p===p))});
  [].forEach.call(document.querySelectorAll('.mp'),function(x){x.hidden=x.dataset.p!==p});
  // 取り込み・1冊ずつ追加 を開いているときは、本を追加 のボタンを押している形にする
  $('#addBtn').classList.toggle('on',p==='imp'||p==='add');
  if(!p)return;
  $('#manT').textContent=MANT[p]||'';
  if(p==='mob')drawMob();
  if(p==='svc')drawSvc();
}
[].forEach.call(document.querySelectorAll('.qb[data-p]'),function(b){b.onclick=function(e){
  e.stopPropagation();
  manOpen(b.getAttribute('aria-expanded')==='true'?'':b.dataset.p)
}});
$('#manX').onclick=function(){var p=document.querySelector('.qb[aria-expanded=true]');manOpen('');if(p)p.focus()};
// 本の開き方(スマホ・タブレットも PC も)。PC でアプリで開けるのは、PC 版のアプリがある Kindle・ヨドバシ(PCAPPS・appOk)
var ml=$('#mobl'),drawMob,moGo;
(function(){
  // サービスごとに「アプリを起動」「ブラウザで読む」の2つから選ぶ(1回押すだけで選べるボタンの形のラジオボタン)。
  // 選ぶとすぐ保存し、お知らせの「元に戻す」で戻せる。
  // 本棚に本があるサービスだけを、ジャンルごと(byGenre。読み込むサービス選択と同じ分け方)に、ジャンルの中は本の多い順に出す(topStores)。
  // アプリがないサービス(なろう・カクヨム・ハーメルン)は「ブラウザで読む」だけ(「アプリなし」は押せない)。
  // 対応サービスの一覧と同じく、広い画面では2〜3列に並べ、枠の中をスクロールして見せる(.mog・.mobl)。本は増えたり減ったりするので、開くたびに作り直す
  drawMob=function(){
    ml.replaceChildren();
    var ks=topStores(mobStores()),rows=[];
    $('#moq').hidden=ks.length<2;
    if(!ks.length){ml.appendChild(el('p','a','本棚にまだ本がありません。本を取り込むと、そのサービスの開き方をここで選べます。'));$('#mo_none').hidden=true;return}
    byGenre(ks).forEach(function(gr){
      var sec=el('div','mog');sec.appendChild(el('p','mogh',gr[0]));ml.appendChild(sec);
      gr[1].forEach(function(k){
        var row=el('div','morow'),nm=el('button','mon',NAMES[k]);nm.type='button';nm.id='mo_'+k;row.appendChild(nm);
        nm.title=NAMES[k]+'を開く';nm.onclick=function(){moGo(k)};
        var g=el('div','mopt');g.setAttribute('role','radiogroup');g.setAttribute('aria-labelledby','mo_'+k);
        rows.push(row);
        if(!appOk(k)){
          // アプリがないサービス(PC では Kindle・ヨドバシ以外):ブラウザで読むだけ
          [['app','アプリなし'],['web','ブラウザで読む']].forEach(function(o){
            var lb=el('label',''),r=document.createElement('input');
            r.type='radio';r.name='mo_'+k;r.value=o[0];r.checked=o[0]==='web';r.disabled=o[0]==='app';
            lb.appendChild(r);lb.appendChild(el('span','',o[1]));g.appendChild(lb)
          });
          row.appendChild(g);sec.appendChild(row);
          return
        }
        function setMo(v){
          var m=mOpen();m[k]=v;
          try{localStorage.setItem(MKEY,JSON.stringify(m))}catch(e){}
          [].forEach.call(g.querySelectorAll('input'),function(x){x.checked=x.value===v});
          render()
        }
        [['app','アプリを起動'],['web','ブラウザで読む']].forEach(function(o){
          var lb=el('label',''),r=document.createElement('input');
          r.type='radio';r.name='mo_'+k;r.value=o[0];r.checked=mMode(k)===o[0];
          r.onchange=function(){
            var old=this.value==='web'?'app':'web';setMo(this.value);
            toast(NAMES[k]+'の本を'+(this.value==='web'?'ブラウザで読む':'アプリを起動する')+'ようにしました。',function(){setMo(old)})
          };
          lb.appendChild(r);lb.appendChild(el('span','',o[1]));g.appendChild(lb)
        });
        row.appendChild(g);sec.appendChild(row);
      });
    });
    $('#moq').value='';$('#mo_none').hidden=true
  };
  // サービス名を押したとき:アプリを起動にしていればアプリを起動、ブラウザで読むにしていれば、そのサービスのマイ本棚(購入済み一覧)を開く。
  // PC は PC 版のアプリ(PCAPPS)。起動用のリンクがなければ、そのアプリで開くよう知らせる
  moGo=function(k){
    if(!MOBILE&&mMode(k)==='app'&&PCAPPS[k]){pcOpen(PCAPPS[k],'');return}
    if(MOBILE&&mMode(k)==='app'&&APPS[k]){
      var al=appLink(k),an=APPS[k].name,sn=ANDROID?'Google Play':'App Store';
      if(/^https?:/i.test(al.href))window.open(al.href,'_blank','noopener');else location.href=al.href;
      if(al.direct)toast(an+'アプリを起動します。開かないときは、アプリを '+sn+' から入れてください。',null,[sn,al.store]);
      else toast(an+'アプリの '+sn+' のページを開きます。開く を押すとアプリが起動します。');
      return
    }
    var u=myShelf(k);
    if(u)window.open(u,'_blank','noopener');else toast(NAMES[k]+'のマイ本棚のページは登録されていません。')
  };
  // サービス名で探す(ひらがなとカタカナ、大文字と小文字は同じとみなす)
  var kn=function(s){return String(s).toLowerCase().replace(/[\u3041-\u3096]/g,function(c){return String.fromCharCode(c.charCodeAt(0)+96)}).replace(/\s+/g,'')};
  $('#moq').oninput=function(){
    var q=kn(this.value),n=0;
    [].forEach.call(ml.querySelectorAll('.morow'),function(row){var k=row.querySelector('.mon').id.slice(3),hit=!q||kn(NAMES[k]+' '+k).indexOf(q)>-1;row.hidden=!hit;if(hit)n++});
    // 当てはまるサービスがないジャンルは、見出しごと隠す
    [].forEach.call(ml.querySelectorAll('.mog'),function(s){s.hidden=!s.querySelector('.morow:not([hidden])')});
    $('#mo_none').hidden=n>0
  };
})();
// 対応サービス(丸いボタン):対応しているサービス(LISTS があるもの)を、ジャンルごと(byGenre)に一覧にする。
// 1行に サービス名(本棚にある冊数)と ログイン ↗(そのサービスの本棚のページ。ログインしていなければログイン画面になる)
// サービスの一覧の形(対応サービスと、取り込みの ブックマークで取り込む の ② で同じ形にする)。
// ジャンルごと(byGenre)に、1行に サービス名(本棚にある冊数)と右にボタン。広い画面では枠の幅に合わせて2〜3列(.lsg)。
// rows(k) は [名前, ボタン] の配列を返す(1つのサービスに2つ以上のページがあれば、2行め以降は冊数を出さない)
function svcGrid(m,keys,rows){
  m.replaceChildren();
  var n={};books.forEach(function(b){n[b.store]=(n[b.store]||0)+1});
  byGenre(keys).forEach(function(g){
    var box=el('div','lsg');box.setAttribute('role','group');box.setAttribute('aria-label',g[0]);
    var h=el('p','mogh',g[0]);h.setAttribute('aria-hidden','true');box.appendChild(h);
    g[1].forEach(function(k){
      rows(k).forEach(function(r,i){
        var row=el('div','lsrow'),nm=el('span','lsn',r[0]);
        if(!i&&n[k])nm.appendChild(el('span','lsc','(本棚に'+n[k]+'冊)'));
        row.appendChild(nm);
        if(r[1])row.appendChild(r[1]);
        box.appendChild(row)
      })
    });
    m.appendChild(box)
  })
}
function drawSvc(){
  // ジャンル(UGRP)に入っていないサービス(そのほか)は出さない
  svcGrid($('#svcl'),Object.keys(NAMES).filter(function(k){return LISTS[k]&&UGRP.some(function(g){return g[1].indexOf(k)>-1})}),function(k){
    var a=storeLink(k,'ログイン ↗');
    if(a)a.setAttribute('aria-label',NAMES[k]+'にログインする(新しいタブで開く)');
    return [[NAMES[k],a]]
  })
}
// 使い方(? ボタン)
function helpMenu(open){$('#helpBox').hidden=!open;$('#helpBtn').setAttribute('aria-expanded',String(open))}
function closeMenus(){sortMenu(false);helpMenu(false);layMenu(false);addMenu(false)}
// 本を追加:ストアから本を読み込む(拡張機能)・購入済み一覧から取り込む・1冊ずつ追加 のメニュー。
// 拡張機能が入っていれば読み込む・⚙、入っていないパソコンの Chrome・Edge では入れ方、スマホなどでは出さない
function addMenu(open){
  var m=$('#addMenu');
  if(open){
    m.replaceChildren();
    var ext=!$('#updbar').hidden,ua=navigator.userAgent,pc=!MOBILE&&/(Chrome|Chromium|Edg)\//.test(ua)&&!/OPR\/|Firefox\//.test(ua);
    var item=function(t,d,fn,cls){
      var b=el('button',cls||'');b.type='button';b.setAttribute('role','menuitem');
      b.appendChild(el('b','',t));if(d)b.appendChild(el('span','',d));
      b.onclick=function(e){e.stopPropagation();addMenu(false);fn()};m.appendChild(b)
    };
    if(ext){
      item('↻ ストアから本を読み込む','ログインしているストアの本を、まとめて読み込みます',function(){$('#upd').click()});
      item('⚙ 読み込むサービス選択','',function(){$('#updSet').click()},'sub');
    }else if(pc)item('↻ ストアから本を読み込む','拡張機能を入れると使えます(入れ方を見る)',function(){extGuide(false)});
    if(ext||pc)m.appendChild(el('hr',''));
    item('購入済み一覧から取り込む',ext?'拡張機能で読めないストアの本を、ブックマークや貼り付けで取り込みます':'ブックマーク、またはコピーして貼り付けで取り込みます',function(){manOpen('imp')});
    item('1冊ずつ追加','タイトルやリンクを入れて追加します。紙の本もここから',function(){manOpen('add')});
  }
  m.hidden=!open;$('#addBtn').setAttribute('aria-expanded',String(open))
}
$('#addBtn').onclick=function(e){e.stopPropagation();var o=$('#addMenu').hidden;closeMenus();addMenu(o)};
autoClose('#addMenu','#addBtn',addMenu);
// いちばん下の案内:使い方(上の ? を開く)・拡張機能の入れ方(パソコンの Chrome・Edge だけ)
$('#ft_help').onclick=function(e){e.stopPropagation();scrollTo(0,0);closeMenus();helpMenu(true)};
$('#ft_ext').hidden=MOBILE||!/(Chrome|Chromium|Edg)\//.test(navigator.userAgent);
$('#ft_ext').onclick=function(){extGuide(false)};
// ページトップ:ページのいちばん上に戻る(動きを減らす設定の端末では、すぐに移る)
$('#ft_top').onclick=function(){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})};
$('#helpBtn').onclick=function(e){e.stopPropagation();var o=$('#helpBox').hidden;closeMenus();helpMenu(o)};
autoClose('#helpBox','#helpBtn',helpMenu);
// 表示の切り替え:表紙を並べる(grid。大きさは小・中・大) / リスト(list)。ボタンを押すとメニューから選ぶ
function csGet(){return document.documentElement.getAttribute('data-cs')||'m'}
function layCur(){return layout==='list'?'list':csGet()}
function layUi(){
  var v=layCur(),nm={s:'表紙・小',m:'表紙・中',l:'表紙・大',list:'リスト'}[v],t='表示:'+nm;
  $('#layBtn').textContent=layout==='list'?'☰':'▦';$('#layBtn').title=t;$('#layBtn').setAttribute('aria-label',t);
  [].forEach.call(document.querySelectorAll('#layMenu button'),function(b){b.setAttribute('aria-checked',String(b.dataset.v===v))});
}
function layMenu(open){$('#layMenu').hidden=!open;$('#layBtn').setAttribute('aria-expanded',String(open))}
$('#layBtn').onclick=function(e){e.stopPropagation();var o=$('#layMenu').hidden;closeMenus();layMenu(o)};
[].forEach.call(document.querySelectorAll('#layMenu button'),function(b){b.onclick=function(e){
  e.stopPropagation();var v=b.dataset.v;
  layout=v==='list'?'list':'grid';
  if(v!=='list'){
    if(v==='m')document.documentElement.removeAttribute('data-cs');
    else document.documentElement.setAttribute('data-cs',v);
    try{
      if(v==='m')localStorage.removeItem('ebookshelf:csize');
      else localStorage.setItem('ebookshelf:csize',v)
    }catch(x){}
  }
  try{localStorage.setItem('ebookshelf:layout',layout)}catch(x){}
  layMenu(false);layUi();render();
}});
autoClose('#layMenu','#layBtn',layMenu);
layUi();
// 自分のタブでシリーズのフォルダを開いているときは、タブの一覧に戻る
$('#back').onclick=function(){navTo((view.indexOf('c:')===0&&!ctFolderView()||!fdata[folder])?'':(fdata[folder].parent||''))};
// フォルダを閉じる(右上の ✕):いちばん外(タブの一覧)に戻る。スクロールの位置は開く前に戻る(placeScroll)
$('#fclose').onclick=function(){navTo('')};
// 押した瞬間にメニュー(並べ替え・表示など)が開いていたか(閉じる処理より先に調べる)
var menuWasOpen=false;
document.addEventListener('click',function(){menuWasOpen=[].some.call(document.querySelectorAll('.menu'),function(m){return !m.hidden})},true);
// フォルダを開いているとき、ボタンや本・フォルダ以外のところ(余白)を押すと、「← 上へ」と同じく一つ上に戻る。
// 本と本のすきま・フォルダの枠の中の余白・ボタンの並びのすきまも含む。
// 押せるもの(ボタン・リンク・入力欄など)、本・フォルダのカード、開いている「同期・追加・取り込み」などの中は除く
document.addEventListener('click',function(e){
  if(!$('#view').classList.contains('fold')||document.querySelector('dialog[open]'))return;
  var t=e.target;if(!t||!t.closest)return;
  if(t.closest('button,a,input,select,textarea,label,summary,[contenteditable],[role=menu],[tabindex],dialog,details,.book,.cw,.menu,#toast,.outzone,.updlogin,#manage,.apb,.apf'))return;
  // メニューが開いていたときの「外を押して閉じる」は、戻らずに閉じるだけにする
  if(menuWasOpen)return;
  if(String(window.getSelection?window.getSelection():'').length)return;
  $('#back').click();
});
Object.keys(TABVIEW).forEach(function(t){$('#'+t).onclick=function(){goView(TABVIEW[t])}});
// タブの並べ替え:ドラッグで入れ替える(マウスは少し動かすと、スマホ・タブレットは0.4秒長押ししてから)。
// 並びは端末ごとに ebookshelf:tabs に保存(タブのIDの一覧)。保存した並びにないタブ(あとで増えたものなど)は右端に置く
(function(){
  var TABKEY='ebookshelf:tabs',bar=document.querySelector('.tabs'),drag=null,timer=0,noClick=false;
  try{
    var ord=JSON.parse(localStorage.getItem(TABKEY)||'null');
    // 初めの並びを「すべて・最近読んだ本・ブックマーク・ゴミ箱」にした(2026-12)。保存した並びでも、1回だけこの順を先頭にする
    if(localStorage.getItem(TABKEY+'v')!=='4'){
      if(Array.isArray(ord)){
        var base=['tabAll','tabRead','tabFav','tabTrash'];
        ord=base.concat(ord.filter(function(x){return base.indexOf(x)<0}));
        localStorage.setItem(TABKEY,JSON.stringify(ord))
      }
      localStorage.setItem(TABKEY+'v','4')
    }
    if(Array.isArray(ord)){
      var all=[].slice.call(bar.children),known=ord.map(function(id){return document.getElementById(id)}).filter(function(t){return t&&t.parentNode===bar});
      known.concat(all.filter(function(t){return known.indexOf(t)<0})).forEach(function(t){bar.appendChild(t)});
    }
  }catch(e){}
  function begin(st){st.on=true;st.t.classList.add('tabdrag');try{bar.setPointerCapture(st.id)}catch(e){}}
  bar.addEventListener('pointerdown',function(e){
    var t=e.target.closest('.tab');if(!t||e.button>0)return;
    var st={t:t,x:e.clientX,y:e.clientY,id:e.pointerId,on:false,touch:e.pointerType!=='mouse'};
    drag=st;clearTimeout(timer);
    if(st.touch)timer=setTimeout(function(){if(drag===st)begin(st)},400);
  });
  bar.addEventListener('pointermove',function(e){
    var st=drag;if(!st||e.pointerId!==st.id)return;
    if(!st.on){
      var d=Math.max(Math.abs(e.clientX-st.x),Math.abs(e.clientY-st.y));
      // スマホ・タブレットで長押しの前に動いたら、横スクロールとみなす
      if(st.touch){if(d>8){clearTimeout(timer);drag=null}return}
      if(d<6)return;
      begin(st);
    }
    e.preventDefault();
    // 指(マウス)の下のタブの、左半分なら前・右半分なら後ろに入れる
    var over=[].filter.call(bar.children,function(x){if(x.hidden||x===st.t)return false;var r=x.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right})[0];
    if(over){var r=over.getBoundingClientRect();bar.insertBefore(st.t,e.clientX<r.left+r.width/2?over:over.nextSibling)}
    // 端に来たら、タブの列をスクロール
    var br=bar.getBoundingClientRect();if(e.clientX<br.left+30)bar.scrollLeft-=12;else if(e.clientX>br.right-30)bar.scrollLeft+=12;
  });
  function end(e){
    var st=drag;if(!st||e.pointerId!==st.id)return;
    clearTimeout(timer);drag=null;if(!st.on)return;
    st.t.classList.remove('tabdrag');
    // ドラッグのあとのクリックで、タブが切り替わらないようにする
    noClick=true;setTimeout(function(){noClick=false},50);
    try{localStorage.setItem(TABKEY,JSON.stringify([].map.call(bar.children,function(x){return x.id})))}catch(x){}
  }
  bar.addEventListener('pointerup',end);
  bar.addEventListener('pointercancel',end);
  bar.addEventListener('click',function(e){if(noClick){e.stopPropagation();e.preventDefault()}},true);
  // ドラッグ中は、画面やタブの列がスクロールしないようにする
  bar.addEventListener('touchmove',function(e){if(drag&&drag.on)e.preventDefault()},{passive:false});
})();
// マウスでタブの列を横に動かす:タブの上でホイールを回すと横に動く(端まで来たら、ふつうに画面がスクロールする)。
// はみ出している側だけ、左右の端に ‹ › を出し、押すと列の幅の7割ずつ動く(本をドラッグして重ねても動く)
(function(){
  var bar=document.querySelector('.tabs'),L=$('#tabL'),R=$('#tabR');
  window.tabArrUi=function(){
    var max=bar.scrollWidth-bar.clientWidth;
    L.hidden=!(max>1&&bar.scrollLeft>1);R.hidden=!(max>1&&bar.scrollLeft<max-1)
  };
  function go(d){bar.scrollBy({left:d*bar.clientWidth*.7,behavior:'smooth'})}
  L.onclick=function(){go(-1)};R.onclick=function(){go(1)};
  [L,R].forEach(function(b,i){b.addEventListener('dragover',function(e){if(drag){e.preventDefault();bar.scrollLeft+=i?12:-12}})});
  $('.tabsw').addEventListener('wheel',function(e){
    var d=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:0,max=bar.scrollWidth-bar.clientWidth;
    if(!d||max<=1||(d<0&&bar.scrollLeft<=0)||(d>0&&bar.scrollLeft>=max-1))return;
    e.preventDefault();bar.scrollLeft+=d*(e.deltaMode===1?16:1)
  },{passive:false});
  bar.addEventListener('scroll',tabArrUi,{passive:true});
  window.addEventListener('resize',tabArrUi);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(tabArrUi);
  tabArrUi()
})();
// スマホ・タブレット:画面を横にスワイプすると、となりのタブへ移る(左へはらうと右のタブ、右へはらうと左のタブ)。
// 本棚(#view)・下の注意書き・フッターは指について動き、動かした側から、となりのタブの本棚が並んで見えてくる(となりの本棚は、動かし始めたときに
// 一度そのタブを描いて写しをとり、すぐ元のタブを描き直す。写しは押せない)。タブの下の線も、指の動きに合わせて
// となりのタブへ動き、タブの列も一緒にスクロールする。
// 離したとき、画面の幅の4分の1より多く動かしたか、速くはらっていたら、そのまま となりの本棚がすべって入り、タブが切り替わる
// (そうでなければ元の位置に戻る)。端のタブでは、少しだけ動いて戻る。端末の「動きを減らす」設定では、指についてこず、離したときにすぐ切り替える。
// 縦のスクロール・本の長押しドラッグ・タブの列の横スクロール・入力欄・開いたメニューや欄・編集画面・選択中・拡大中は除く。
// 画面の左右の端から始めたスワイプは、ブラウザの「戻る」などに任せる
if(MOBILE)(function(){
  var st=null,busy=false,V=$('#view'),F=document.querySelector('.apf'),N=document.querySelector('main>.note'),H=document.documentElement,BAR=document.querySelector('.tabs'),G=16,
      RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):null;
  function still(){return !!(RM&&RM.matches)}
  // 見えているタブの中で、いまのタブのとなり(dir:1 は右、-1 は左)
  function curTab(){return BAR.querySelector('.tab[aria-selected="true"]')}
  function nextTab(dir){
    var tabs=[].filter.call(BAR.querySelectorAll('.tab'),function(b){return !b.hidden}),i=tabs.indexOf(curTab());
    return i<0?null:tabs[i+dir]||null
  }
  function tx(e,x){e.style.transform=x?'translateX('+x+'px)':''}
  // スワイプの間に動かすもの:いまの本棚の写し(なければ本物の本棚)
  function txS(s,x){if(s.me)tx(s.me,x);else txV(x)}
  // 本棚・注意書き・フッターは一緒に動かす
  function txV(x){tx(V,x);tx(N,x);tx(F,x)}
  // タブ t が真ん中に来るときの、タブの列の横スクロールの位置
  function center(t){return Math.max(0,Math.min(BAR.scrollWidth-BAR.clientWidth,t.offsetLeft-(BAR.clientWidth-t.offsetWidth)/2))}
  function lerp(a,b,p){return a+(b-a)*p}
  // タブ n を切り替えたあと、本棚の上の端が画面のどこに来るか。下まで読んでいて、本棚の上の端が画面の上に残した
  // 検索〜タブ(#stick)の下に隠れているときは、そのすぐ下(ふだんと同じ 16px あけた位置)まで戻すため
  // となりの本棚に入れる本の数:画面に入る分(いまの本棚の1段の冊数 × 画面に入る段数 + 1段)。
  // 多く入れると、すべり始めに表紙をたくさん描くことになり、指の動きが引っかかる
  function peekN(g){
    var k=g.firstElementChild,cols=0,t0=k?k.offsetTop:0,rh=0;
    for(;k;k=k.nextElementSibling){if(k.offsetTop!==t0){rh=k.offsetTop-t0;break}cols++}
    if(!cols||!rh)return 40;
    return Math.min(200,cols*(Math.ceil(innerHeight/rh)+1))
  }
  function topMin(){return $('#stick').getBoundingClientRect().bottom+16}
  function toTop(){var t=V.getBoundingClientRect().top,m=topMin();if(t<m)window.scrollTo(0,window.scrollY+t-m)}
  // となりのタブ n の本棚の写し(画面に固定した枠の中。本棚と同じ幅・位置)
  function mkPeek(n){
    // 位置は、ずらす前の本棚ではかる
    txV(0);
    var v0=view,f0=folder,y0=window.scrollY,x0=BAR.scrollLeft,
        // fk:となりのタブの中身がしまってあれば、その名前(render.js の NAV)。そのときはタブを描き直さずに、しまった本で写しを作る
        // (描き直しは本が多いと重く、指を動かしている途中で引っかかるため)。フォルダの中や重複の一覧からは、ふつうに描く
        nv=TABVIEW[n.id]||(n.id.indexOf('tc_')===0?'c:'+n.id.slice(3):''),
        fk=nv&&!folder&&view!=='dups'?[nv,'',q,sort,layout].join('\u0001'):'';
    // しまっていなければ、本棚に描かずに、並べるものだけ決めてしまう(カードは写しに入れる分だけ作る)。
    // ゴミ箱・なくなった自分のタブ、本のないタブは、ふつうに描く
    if(fk&&!NAV[fk]&&nv!=='trash'&&(nv.indexOf('c:')<0||ctab('tc_'+nv.slice(2)))){
      var sv=view,sf=folder,R=null;
      view=nv;folder='';
      try{var ct=curCtab();R=gridSeq(ct,!!ct&&ct.type==='folder')}finally{view=sv;folder=sf}
      if(R&&R.list.length){
        NAV[fk]={n:R.list,c:layout,t:R.tiles,i:R.items.map(function(b){return b.id}),s:R.seq};
        NAVO=NAVO.filter(function(k){return k!==fk});NAVO.push(fk);
        while(NAVO.length>8)delete NAV[NAVO.shift()]
      }
    }
    if(!NAV[fk])fk='';
    if(!fk){
      // 先に上へ戻してからタブを描く(下まで読んでいるときに、となりのタブの本をたくさん並べないように)
      toTop();
      n.click();
      // 切り替えたあとと同じ位置までスクロールしてから、本棚・注意書き・フッターの位置をはかって写しをとる
      toTop();
    }
    // kN:n のタブの中身をしまう名前(render.js の NAV)。しまえるタブでは、本は写さず、あとで本物を入れる
    // (写した表紙は画像の読み込み直しになり、すべり込むあいだに表紙がぽつぽつ出てくるため)
    var G0=$('#grid'),kN=fk||gridKey,vr=V.getBoundingClientRect(),top=fk?Math.max(vr.top,topMin()):vr.top,nr=N.getBoundingClientRect(),gy=G0.getBoundingClientRect().top-vr.top,
        c=V.cloneNode(false),cg=null,m=N.cloneNode(true),f=F.cloneNode(true);
    [].forEach.call(V.childNodes,function(x){var y=x.cloneNode(x!==G0||!kN);if(x===G0)cg=y;c.appendChild(y)});
    if(fk)cg.className=NAV[fk].c;
    m.style.margin=(nr.top-vr.bottom)+'px 0 0';
    f.style.cssText='margin:'+(F.getBoundingClientRect().top-nr.bottom)+'px 0 0;max-width:none;padding-left:0;padding-right:0';
    if(!fk){
      navGo(function(){view=v0;folder=f0});
      gridNeed(y0);window.scrollTo(0,y0);BAR.scrollLeft=x0;
    }
    // しまった本物の本のうち、画面に入る分だけを写しの枠に入れる。タブを切り替えるときは、render.js がそのまま本棚に戻す
    var h=kN&&NAV[kN],real=null;
    // まだ作っていないカード(関数)は、ここで作る
    if(h){var pn=peekN(G0);for(var j=0;j<Math.min(pn,h.n.length);j++)h.n[j]=gridCard(h.n[j]);real=h.n.slice(0,pn)}
    if(h){
      var fr=document.createDocumentFragment();
      // pkv:本棚に戻した最初の1コマから、仮の高さではなく本当の高さで並べる(shelf.css。少しあとで外す)
      real.forEach(function(x){if(x.classList)x.classList.add('pkv');fr.appendChild(x)});
      cg.appendChild(fr);
    }
    c.removeAttribute('id');c.removeAttribute('role');
    [c,f].forEach(function(e){[].forEach.call(e.querySelectorAll('[id]'),function(x){x.removeAttribute('id')})});
    var p=document.createElement('div');
    p.className='swpeek';p.setAttribute('aria-hidden','true');p.setAttribute('inert','');
    p.style.cssText='position:fixed;left:'+vr.left+'px;top:'+top+'px;width:'+vr.width+'px;height:'+Math.max(0,innerHeight-top)+'px';
    p.appendChild(c);p.appendChild(m);p.appendChild(f);document.body.appendChild(p);
    // 写しの枠の中では、本棚の中の余白の分だけ本が下にずれるので、本物と同じ高さにそろえる
    c.style.marginTop=(gy-(cg.getBoundingClientRect().top-top))+'px';
    return {el:p,n:n,real:real}
  }
  // pkv を外す
  function unPkv(a){if(a)a.forEach(function(x){if(x.classList)x.classList.remove('pkv')})}
  // いまの本棚のうち、画面に見えている部分の写し(画面に固定した枠。本・注意書き・フッターを、見えている位置にそのまま置く)。
  // スワイプの間は、本物の本棚の代わりにこの写しを動かす(本物の本棚は動かさない)。
  // 本が多いと、本物の本棚を動かすたびに描き直しになり、スマホでは動きがゆっくりになっていたため。
  // 枠は左右に画面1つ分ずつ広げて、背景で本物の本棚を覆う(本物を隠すと、本棚全体の描き直しになり、動かし始めが重いため)
  function mkSelf(){
    var g=$('#grid'),vr=V.getBoundingClientRect(),T=Math.max(vr.top,$('#stick').getBoundingClientRect().bottom),W=innerWidth,
        p=document.createElement('div'),c=V.cloneNode(false),cg=g.cloneNode(false);
    p.className='swpeek';p.setAttribute('aria-hidden','true');p.setAttribute('inert','');
    p.style.cssText='position:fixed;left:'+(-W)+'px;top:'+T+'px;width:'+(3*W)+'px;height:'+Math.max(0,innerHeight-T)+'px';
    c.removeAttribute('id');c.removeAttribute('role');cg.removeAttribute('id');
    c.style.cssText='position:absolute;left:0;top:0;width:0;height:0;margin:0;padding:0';
    cg.style.cssText='display:block;margin:0;padding:0';
    c.appendChild(cg);p.appendChild(c);
    // x を、いま見えている位置・大きさのまま、写しに置く(見えていなければ置かない)
    function put(x,host){
      var b=x.getBoundingClientRect();
      if(!b.height||b.bottom<=T||b.top>=innerHeight)return;
      var y=x.cloneNode(true);y.removeAttribute('id');
      [].forEach.call(y.querySelectorAll('[id]'),function(z){z.removeAttribute('id')});
      // 表紙は、見えていた画像をそのまま出す(読み込み直しで、一瞬白くならないように)
      [].forEach.call(y.querySelectorAll('img'),function(im){im.loading='eager'});
      y.style.position='absolute';y.style.margin='0';y.style.boxSizing='border-box';y.style.maxWidth='none';
      y.style.left=(b.left+W)+'px';y.style.top=(b.top-T)+'px';y.style.width=b.width+'px';y.style.height=b.height+'px';
      host.appendChild(y)
    }
    for(var k=g.firstElementChild;k;k=k.nextElementSibling){if(k.getBoundingClientRect().top>=innerHeight)break;put(k,cg)}
    [].forEach.call(V.children,function(x){if(x!==g&&!x.hidden)put(x,c)});
    put(N,p);put(F,p);
    document.body.appendChild(p);
    return p
  }
  // 動かし始め:いまの本棚の写しを作り、タブの下の線の代わりに動く線を出す
  function begin(s){
    s.me=mkSelf();
    H.classList.add('swp');
    s.cur=curTab();s.sc0=BAR.scrollLeft;s.w=V.getBoundingClientRect().width;
    var i=document.createElement('i');i.className='tabind';i.setAttribute('aria-hidden','true');
    BAR.appendChild(i);s.ind=i;
    if(s.cur){i.style.left=s.cur.offsetLeft+'px';i.style.width=s.cur.offsetWidth+'px'}
  }
  function done(s){
    if(s&&s.me){s.me.remove();s.me=null}
    if(s){[1,-1].forEach(function(k){var p=s.pk[k];if(p){p.el.remove();if(!p.keep)unPkv(p.real)}});s.pk={};if(s.ind)s.ind.remove();s.ind=null}
    txV(0);H.classList.remove('swp');busy=false
  }
  // 本棚を dx だけずらした見た目にする(となりの写し・タブの下の線・タブの列のスクロールも合わせる)
  function paint(s,dx){
    var k=dx<0?1:-1,n=dx?nextTab(k):null,c=s.cur;
    [1,-1].forEach(function(j){var p=s.pk[j];if(p)p.el.hidden=!(n&&j===k)});
    if(!n){
      txS(s,dx*.25);
      if(c&&s.ind){s.ind.style.left=c.offsetLeft+'px';s.ind.style.width=c.offsetWidth+'px'}
      BAR.scrollLeft=s.sc0;return
    }
    if(!s.pk[k])s.pk[k]=mkPeek(n);
    var p=s.pk[k],q=Math.min(1,Math.abs(dx)/(s.w+G));
    txS(s,dx);tx(p.el,dx+k*(s.w+G));
    if(c&&s.ind){s.ind.style.left=lerp(c.offsetLeft,n.offsetLeft,q)+'px';s.ind.style.width=lerp(c.offsetWidth,n.offsetWidth,q)+'px'}
    BAR.scrollLeft=lerp(s.sc0,center(n),q);
  }
  // dx を to まで ms ミリ秒かけて動かし、終わったら fin(1コマずつ描く。指についていたときと同じ見た目のまま動く)
  function anim(s,to,ms,fin){
    busy=true;
    var from=s.dx,t0=0;
    function f(t){
      if(!t0)t0=t;
      var u=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-u,3);
      s.dx=lerp(from,to,e);paint(s,s.dx);
      if(u<1)requestAnimationFrame(f);else fin();
    }
    requestAnimationFrame(f);
  }
  function back(s){anim(s,0,220,function(){done(s)})}
  // タブを切り替える。移ったタブが見えるよう、タブの列を横にスクロールする。下まで読んでいたら、本棚の上の端まで戻す
  function go(n){
    toTop();
    n.click();
    BAR.scrollLeft=center(n);
    toTop();
  }
  // 写しをとるときに本棚を描き直すので、指を置いた本のカードは画面から外れ、そのあとの指の動き(touchmove・touchend)は
  // document まで届かなくなる。指を置いた要素にも同じ処理を付け、同じ動きを2回は扱わない(e._sw)
  function onMove(e){if(e._sw)return;e._sw=1;move(e)}
  function onEnd(e){if(e._sw)return;e._sw=1;end(e)}
  function onCancel(e){if(e._sw)return;e._sw=1;var s=st;st=null;unhook(s);if(s&&s.lock===1)back(s)}
  function unhook(s){
    if(!s||!s.tg)return;
    s.tg.removeEventListener('touchmove',onMove);s.tg.removeEventListener('touchend',onEnd);s.tg.removeEventListener('touchcancel',onCancel);
  }
  document.addEventListener('touchstart',function(e){
    // 前の動きの終わりが届かなかったときは、ここで元に戻す
    if(st){unhook(st);if(st.lock===1&&!busy)done(st)}
    st=null;
    if(busy||e.touches.length!==1||selMode||document.querySelector('dialog[open]')||H.classList.contains('popopen'))return;
    if(window.visualViewport&&visualViewport.scale>1.01)return;
    var t=e.touches[0],tg=e.target;
    if(t.clientX<24||t.clientX>innerWidth-24)return;
    if(!tg.closest||tg.closest('input,textarea,select,[contenteditable],.tabs,.menu,details,dialog,#toast'))return;
    // lock:0 まだ決めていない、1 横(タブの切り替え)、-1 縦(スクロール。このあとは何もしない)。pk:となりの写し(1 右、-1 左)
    st={x:t.clientX,y:t.clientY,lock:0,dx:0,v:0,px:0,pt:e.timeStamp,pk:{},tg:tg};
    tg.addEventListener('touchmove',onMove,{passive:false});tg.addEventListener('touchend',onEnd);tg.addEventListener('touchcancel',onCancel);
  },{passive:true});
  // 本の長押しドラッグ(dnd.js)より先に動くので、ドラッグが始まっていたら(drag)やめる
  function move(e){
    var s=st;if(!s)return;
    if(e.touches.length!==1||drag){st=null;unhook(s);if(s.lock===1)back(s);return}
    var t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;
    if(!s.lock){
      // 本の長押し(dnd.js)は 10px より多く動くとやめるので、それと同じところで決める
      if(Math.abs(dx)<=10&&Math.abs(dy)<=10)return;
      s.lock=Math.abs(dx)>Math.abs(dy)*1.2?1:-1;
      if(s.lock===1&&!still())begin(s);
    }
    if(s.lock<0)return;
    if(e.cancelable)e.preventDefault();
    // はらう速さ(px/ミリ秒)。直前の動きを重めに見る
    var dt=e.timeStamp-s.pt;if(dt>0)s.v=s.v*.3+(dx-s.px)/dt*.7;
    s.px=dx;s.pt=e.timeStamp;s.dx=dx;
    if(!still())paint(s,dx);
  }
  function end(e){
    var s=st;if(!s||e.touches.length)return;
    st=null;unhook(s);
    if(s.lock!==1)return;
    if(drag){back(s);return}
    var dx=s.dx,k=dx<0?1:-1,n=nextTab(k),w=s.w||V.getBoundingClientRect().width,
        fast=Math.abs(dx)>30&&Math.abs(s.v)>.5&&(s.v<0)===(dx<0),
        ok=!!n&&(Math.abs(dx)>w/4||fast);
    if(still()){if(ok)go(n);done(s);return}
    if(!ok){back(s);return}
    // となりの写しが本棚の位置まで入ってから、本当にタブを切り替える(写しと同じ見た目になる)
    var ms=Math.round(Math.max(140,Math.min(300,(w+G-Math.abs(dx))/w*300)));
    anim(s,-k*(w+G),ms,function(){
      go(n);txV(0);
      var p=s.pk[k];
      if(p&&p.real){
        // 本物の本を入れていたときは、本がもう本棚に戻っているので、すぐ写しの枠を外す
        // (残すと、本が抜けて縮んだ枠の注意書き・フッターが、本の上に一瞬出てしまう)
        p.keep=1;done(s);
        requestAnimationFrame(function(){requestAnimationFrame(function(){unPkv(p.real)})});
        return
      }
      // 写しのときは、切り替えた直後は本の高さが仮の値のことがあるので、描き終わるまで写しを上に重ねておく
      requestAnimationFrame(function(){requestAnimationFrame(function(){done(s)})});
    });
  }
  document.addEventListener('touchmove',onMove,{passive:false});
  document.addEventListener('touchend',onEnd,{passive:true});
  document.addEventListener('touchcancel',onCancel,{passive:true});
})();

// ヘッダーのアイコン:eBookoneをアプリとしてデスクトップ・ホーム画面に置く
// Chrome・Edge・Android はブラウザの確認画面を出す。出せないとき(iPhone・iPad・Safari・Firefox・もう置いたあと)は手順を出す
function instApp(){
  var ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),
    and=/Android/.test(ua),edge=/Edg/.test(ua),ff=/Firefox|FxiOS/.test(ua),
    mac=/Macintosh/.test(ua)&&!ios,saf=/Safari/.test(ua)&&!/Chrome|Chromium|Edg|OPR|Firefox/.test(ua),
    app=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone;
  if(!app&&window.__bip){
    var p=window.__bip;window.__bip=null;
    p.prompt();
    if(p.userChoice)p.userChoice.then(function(r){if(r&&r.outcome!=='accepted')window.__bip=p});
    return;
  }
  var ol=$('#insd_steps'),s='',n='';
  ol.replaceChildren();
  var li=function(){var x=el('li','');[].forEach.call(arguments,function(a){x.appendChild(typeof a==='string'?document.createTextNode(a):a)});ol.appendChild(x)};
  if(app)s='今はアプリとして開いています。もう置いてあります。';
  else if(location.protocol==='file:'){
    s='パソコンのファイルとして開いた本棚は、アプリとして置けません。';
    var a=el('a','','https://ebookone.pages.dev/app/');a.href=a.textContent;a.rel='noopener';
    li(a,' を開いて、そこでもう一度アイコンを押してください。');
  }else if(ios){
    s='Safari(iPhone・iPad の Chrome も同じ)で、ホーム画面に置きます。';
    li('アドレス欄のそばにある 共有 ボタン(四角から上向きの矢印)を押します。');
    li('ホーム画面に追加 を選びます(見つからないときは、下へ動かすか 編集 から出します)。');
    li('右上の 追加 を押すと、ホーム画面にeBookoneのアイコンができます。');
    n='ホーム画面から開いたeBookoneは、ブラウザで開いたときとは本棚が別になります。同期の合言葉を入れると、同じ本棚にそろいます。';
  }else if(and){
    s='ホーム画面にeBookoneのアイコンを置きます。';
    li('右上の ⋮ (メニュー)を押します。');
    li('ホーム画面に追加 または アプリをインストール を選びます。');
    li('インストール(追加)を押します。');
    n='メニューに 開く や アプリで開く があるときは、もう置いてあります。';
  }else if(mac&&saf){
    s='Mac の Safari で、Dock に置きます。';
    li('上のメニューの ファイル を開きます。');
    li('Dock に追加 を選び、追加 を押します。');
  }else if(ff){
    s='Firefox はアプリとして置く機能がありません。';
    li('Chrome か Edge でこのページを開いて、もう一度アイコンを押すと置けます。');
    li('Firefox のまま使うなら、アドレス欄の左の鍵のマークを、デスクトップへドラッグすると、開くためのショートカットができます。');
  }else if(edge){
    s='Edge で、デスクトップ・スタートメニューに置きます。';
    li('右上の … (メニュー)を押します。');
    li('アプリ → このサイトをアプリとしてインストール を選びます。');
    li('インストール を押します。');
    n='メニューに eBookone を開く があるときは、もう置いてあります。';
  }else{
    s='Chrome で、デスクトップ・スタートメニューに置きます。';
    li('右上の ⋮ (メニュー)を押します。');
    li('キャスト、保存、共有 → ページをアプリとしてインストール(またはショートカットを作成)を選びます。');
    li('インストール を押します。');
    n='アドレス欄の右にインストールのマークが出ていれば、そこからも置けます。メニューに eBookone を開く があるときは、もう置いてあります。';
  }
  $('#insd_s').textContent=s;
  $('#insd_n').textContent=n;$('#insd_n').hidden=!n;
  $('#insd').showModal();
}
$('#instBtn').onclick=instApp;
$('#insd_x').onclick=function(){$('#insd').close()};
// 置き終わったら、ボタンを押したときの確認画面はもう出さない
window.addEventListener('appinstalled',function(){window.__bip=null});
// ヘッダー:下へスクロールすると、スクロールした分だけ上に隠れ、上へスクロールすると、その分だけ出てくる(スクロールと同じ動き。途中で止まったり、あとからすべったりしない)。
// 検索〜タブ(#stick)は、いつもヘッダーの下の端に付けて止める(CSS の --hdrt:ヘッダーの位置、--hdr:ヘッダーの下の端)。ヘッダーのメニューを開いている間は隠さない
(function(){
  var H=document.querySelector('.apb'),SK=$('#stick'),last=Math.max(0,window.scrollY),off=0;
  function hh(){return H.getBoundingClientRect().height}
  function apply(){
    // 高さは小数まで使う(offsetHeight は整数に丸めるので、ヘッダーが 55.8px のときに 0.2px のすき間ができ、本棚が細い線のように見えていた)
    var h=hh();if(off<-h)off=-h;
    // 値は、使うヘッダーと検索〜タブにだけ置く(<html> に置くと、スクロールのたびに本棚のすべての本の見た目を
    // 計算し直すことになり、本が多いと画面が止まって、がくっと動いていた)
    H.style.setProperty('--hdrt',off+'px');
    SK.style.setProperty('--hdr',(h+off)+'px');
    H.classList.toggle('hid',off<=-h)
  }
  window.addEventListener('scroll',function(){
    var y=Math.max(0,window.scrollY),d=y-last;last=y;
    if(y<=0)off=0;
    else if(!(d>0&&H.querySelector('.menu:not([hidden])')))off=Math.min(0,Math.max(-hh(),off-d));
    apply()
  },{passive:true});
  // キーボードでヘッダーに移ったときは出す
  H.addEventListener('focusin',function(){off=0;apply()});
  window.addEventListener('resize',apply);
  apply()
})();
// 調べる用(アドレスの後ろに ?dbg を付けて開いたときだけ):画面の大きさ・スクロールの位置・ヘッダーとタブの位置を左下に出す。
// iPad の Chrome(縦)で、スクロールするとタブが上のバーの下に隠れる件を、実機の数字で調べるため
if(/[?&]dbg\b/.test(location.search))(function(){
  var b=document.createElement('pre'),A=document.querySelector('.apb');
  b.style.cssText='position:fixed;left:4px;bottom:4px;z-index:9999;margin:0;padding:6px 8px;max-width:92vw;background:rgba(0,0,0,.82);color:#fff;font:11px/1.4 ui-monospace,monospace;border-radius:6px;pointer-events:none;white-space:pre-wrap;word-break:break-all';
  document.body.appendChild(b);
  function r(x){return Math.round(x*10)/10}
  function u(){
    var v=window.visualViewport,H=A.getBoundingClientRect(),S=$('#stick').getBoundingClientRect(),T=$('#stick').querySelector('.tabrow');T=T&&T.getBoundingClientRect();
    b.textContent=['inner '+innerWidth+'x'+innerHeight+'  client '+document.documentElement.clientWidth+'x'+document.documentElement.clientHeight,
      'screen '+screen.width+'x'+screen.height+'  '+(matchMedia('(orientation: portrait)').matches?'portrait':'landscape')+(matchMedia('(display-mode: standalone)').matches?' standalone':''),
      'vv top '+(v?r(v.offsetTop)+' page '+r(v.pageTop)+' h '+r(v.height)+' scale '+r(v.scale):'-'),
      'scrollY '+r(scrollY)+'  safe '+getComputedStyle(A).paddingTop,
      'head '+r(H.top)+'..'+r(H.bottom)+'  stick '+r(S.top)+'  tab '+(T?r(T.top)+'..'+r(T.bottom):'-'),
      navigator.userAgent.replace(/^Mozilla\/5\.0 /,'')].join('\n')
  }
  addEventListener('scroll',u,{passive:true});addEventListener('resize',u);
  if(window.visualViewport){visualViewport.addEventListener('resize',u);visualViewport.addEventListener('scroll',u)}
  u()
})();
