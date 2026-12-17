// 不具合の報告・要望のページ(feedback.html)から送られた内容を、GitHub の issue にする。
// Cloudflare Pages の Functions で動く(/api/feedback に POST されたとき)。GitHub Pages では動かない。
// 使う前に、Cloudflare の ebookone の 設定 → 変数とシークレット に、次の2つを入れる:
//   GITHUB_TOKEN  … 送り先のリポジトリに issue を作れる GitHub のトークン(種類はシークレット)
//   FEEDBACK_REPO … 送り先のリポジトリ(例: madebysoeta/ebookone-feedback)
// トークンは、このファイルにも GitHub にも書かない。

const KINDS = {
  bug: { tag: '不具合', label: 'bug', what: '何が起きたか', how: 'どうすると起きるか' },
  idea: { tag: '要望', label: 'enhancement', what: 'ほしい機能', how: 'あるとうれしい理由・使い方' },
};

export async function onRequestPost({ request, env }) {
  // ほかのサイトのページからは送らせない
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply(403, 'origin');
  if (+(request.headers.get('Content-Length') || 0) > 20000) return reply(413, 'too-large');
  if (!env.GITHUB_TOKEN || !env.FEEDBACK_REPO) return reply(503, 'not-configured');

  let d;
  try { d = await request.json(); } catch (e) { return reply(400, 'bad-json'); }
  const k = d && Object.hasOwn(KINDS, d.kind) ? KINDS[d.kind] : null;
  const what = text(d && d.what, 2000), how = text(d && d.how, 2000), dev = text(d && d.env, 200);
  if (!k || !what) return reply(400, 'empty');
  // ロボット対策:人には見えない欄に入力がある、または開いてすぐ送られたものは、送れたことにして捨てる
  if (String(d.homepage || '').trim() || !(d.ms >= 2000)) return reply(200);

  const first = what.split('\n')[0];
  const title = '[' + k.tag + '] ' + (first.length > 50 ? first.slice(0, 50) + '…' : first);
  const body = [
    '### ' + k.what, what,
    '### ' + k.how, how || '(なし)',
    ...(d.kind === 'bug' ? ['### 端末・ブラウザ', dev || '(送られていません)'] : []),
    '---', 'eBookone の 不具合の報告・要望 のページから送られました。',
  ].join('\n\n');

  let r = await issue(env, { title, body, labels: [k.label] });
  // ラベルが使えないときは、ラベルなしで作り直す
  if (r.status === 422) r = await issue(env, { title, body });
  if (!r.ok) {
    console.log('GitHub', r.status, (await r.text()).slice(0, 300));
    return reply(502, 'github');
  }
  return reply(200);
}

function issue(env, data) {
  return fetch('https://api.github.com/repos/' + env.FEEDBACK_REPO + '/issues', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.GITHUB_TOKEN,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ebookone-feedback',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
}

// 送られた文を整える:改行をそろえ、長すぎる分を切り、@名前 で GitHub のほかの人に通知が行かないようにする
function text(v, max) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, max)
    .replace(/@(?=[A-Za-z0-9])/g, '@​');
}

function reply(status, error) {
  return new Response(JSON.stringify(error ? { ok: false, error } : { ok: true }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
