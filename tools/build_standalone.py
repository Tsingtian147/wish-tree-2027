#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把原版分享页（static/）打包成一个单文件静态页 standalone/standalone.html。

背景：给「只能部署静态页面 / 单 HTML」的部署用。之前手写过一个简化版，外观和原版差太多；
现在改成**直接复用原版页面的全部资源**——原版 HTML + share.css + ornaments.js + scene.js +
three-tree.js + share.js + three.min.js + 两款字体（转 base64 内嵌）——所以外观、2D/3D、
字体、动画与原版分享页完全一致。

在原有页面之外只加两样东西（都在生成文件里）：
  1. 顶部配置：TREE_API_BASE（后端存储服务基础地址，需用户提供）、TREE_TOKEN（专属 token）
  2. 一个很小的 fetch 适配层：把原版 share.js 里的 /api/session、/api/wishes、/api/wish
     映射到托管存储服务的 /api/state、/api/wish（带 X-Tree-Token / X-Tree-Client 头），
     并做本地缓存，避免原版的 25 秒轮询把 token 的限流额度（每分钟 1 次 / 每小时 5 次）刷爆。

用法：
    python tools/build_standalone.py

改过原版页面（static/ 下的 html/css/js/字体）之后重新跑一次即可。
"""
from __future__ import annotations

import base64
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "static"
OUT = ROOT / "standalone" / "standalone.html"

CONFIG_AND_ADAPTER = r"""/* ============================================================
 * 部署配置（由部署方的 AI 按 README 的「给 AI 助手看的部署指引」填写）
 *
 * TREE_API_BASE：后端存储服务的基础地址 —— 必须由用户提供，不要自己猜地址
 * TREE_TOKEN   ：用户向作者申请的专属 token —— 直接写进网页代码即可；
 *                这个 token 只能交给部署页面的 AI，严禁发给其他任何人
 * ============================================================ */
var TREE_API_BASE = "";
var TREE_TOKEN = "";
(function () {
  'use strict';
  var API = String(TREE_API_BASE || '').replace(/\/+$/, '');
  var TOKEN = String(TREE_TOKEN || '').trim();

  // 没填配置：给个显眼的提示，不破坏原版页面结构
  if (!API || !TOKEN) {
    window.addEventListener('DOMContentLoaded', function () {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:9999;background:#1b2440;color:#fff4da;border:1px solid #f0b35a;border-radius:12px;padding:10px 16px;font:14px/1.6 sans-serif;max-width:92vw;text-align:center;';
      d.textContent = '这个页面还没填写部署配置（TREE_API_BASE / TREE_TOKEN），请让部署的 AI 按 README 的指引填写。';
      document.body.appendChild(d);
    });
    return;
  }

  // 浏览器本地 client_id：同一个浏览器 = 同一个人（可修改自己挂的祝福）
  function getCid() {
    try {
      var v = localStorage.getItem('wt_client_id');
      if (v && /^[A-Za-z0-9_-]{8,64}$/.test(v)) return v;
    } catch (e) {}
    var buf = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    var id = 'cid_' + Array.prototype.map.call(buf, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    try { localStorage.setItem('wt_client_id', id); } catch (e) {}
    return id;
  }
  var CID = getCid();

  var CACHE_KEY = 'wt_state_' + TOKEN;
  var cache = null, lastAt = 0, minSec = 60, blockedUntil = 0;
  try {
    var raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && o.ok && o.state && o.state.ok) {
        cache = o.state; lastAt = o.at || 0;
        minSec = (cache.rate_limit && cache.rate_limit.per_minute_seconds) || 60;
      }
    }
  } catch (e) {}

  function saveCache(st) {
    cache = st; lastAt = Date.now();
    if (st && st.rate_limit && st.rate_limit.per_minute_seconds) minSec = st.rate_limit.per_minute_seconds;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: lastAt, state: st })); } catch (e) {}
  }
  function normState(st) {
    if (!st) return st;
    if (!st.me) st.me = { has_wish: false, wish_id: null, ornament: null, slot: null, draft: null };
    if (st.me.invite_unlocked === undefined) st.me.invite_unlocked = false;
    if (!st.extra_ornaments) st.extra_ornaments = [];
    return st;
  }
  function jsonRes(obj, status) {
    return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  function errFrom(status, data) {
    var msg = (data && data.message) || '请求没有成功，请稍后再试';
    var e = new Error(msg);
    e.code = (data && data.error) || ('HTTP_' + status);
    e.status = status;
    return e;
  }

  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (!origFetch) return;

  // 原版 share.js 的接口 → 托管存储服务接口
  window.fetch = function (input, init) {
    var url = (typeof input === 'string') ? input : (input && input.url) || '';
    init = init || {};
    var method = String(init.method || 'GET').toUpperCase();
    var m = url.match(/^\/api\/(session|wishes|wish)(\?.*)?$/);
    if (!m) return origFetch(input, init);

    var headers = { 'Accept': 'application/json', 'X-Tree-Token': TOKEN, 'X-Tree-Client': CID };
    if (m[1] === 'wish') {
      // POST（新挂）/ PATCH（修改）都映射到 POST /api/wish：同一个 client_id 视为修改
      headers['Content-Type'] = 'application/json';
      return origFetch(API + '/api/wish', { method: 'POST', headers: headers, body: init.body, cache: 'no-store' })
        .then(function (res) {
          return res.json().catch(function () { return null; }).then(function (data) {
            if (res.ok && data && data.ok) {
              if (data.state) { normState(data.state); saveCache(data.state); }
              return jsonRes(data, 200);
            }
            throw errFrom(res.status, data);
          });
        });
    }

    // GET /api/session 或 /api/wishes → GET {API}/api/state
    // 限流是每 token 每分钟 1 次：冷却期内直接用本地缓存，不消耗额度
    if (cache && Date.now() - lastAt < minSec * 1000) return Promise.resolve(jsonRes(cache, 200));
    if (Date.now() < blockedUntil && cache) return Promise.resolve(jsonRes(cache, 200));
    return origFetch(API + '/api/state', { headers: headers, cache: 'no-store' }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (res.ok && data && data.ok) { normState(data); saveCache(data); return jsonRes(data, 200); }
        if (res.status === 429) {
          var ra = (data && data.retry_after) || 60;
          blockedUntil = Date.now() + ra * 1000;
          if (cache) return jsonRes(cache, 200);   // 有缓存就静默用缓存，不打扰页面
          throw errFrom(429, data);
        }
        throw errFrom(res.status, data);
      });
    });
  };
})();"""


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def data_uri_font(name: str) -> str:
    raw = (STATIC / "fonts" / f"{name}.woff2").read_bytes()
    return "data:font/woff2;base64," + base64.b64encode(raw).decode("ascii")


def main() -> None:
    html = read(STATIC / "index.html")
    css = read(STATIC / "css" / "share.css")
    js = {
        "ornaments": read(STATIC / "js" / "ornaments.js"),
        "scene": read(STATIC / "js" / "scene.js"),
        "three": read(STATIC / "vendor" / "three.min.js"),
        "three_tree": read(STATIC / "js" / "three-tree.js"),
        "share": read(STATIC / "js" / "share.js"),
    }
    favicon = (STATIC / "favicon.svg").read_bytes()
    favicon_uri = "data:image/svg+xml;base64," + base64.b64encode(favicon).decode("ascii")

    # 1) CSS：字体地址 → base64 内嵌
    for name in ("xiaowei", "wenkai"):
        css = re.sub(
            r'url\("?/static/fonts/%s\.woff2[^")]*"?\)' % name,
            'url("%s")' % data_uri_font(name),
            css,
        )
    leftover = re.findall(r"/static/[A-Za-z0-9_./-]+", css)
    if leftover:
        raise SystemExit(f"CSS 里还有没内联的 /static 引用：{sorted(set(leftover))}")

    # 2) 单文件版禁用原版的定时轮询（省 API 额度；适配层已用缓存兜底）
    old_poll = "    S.pollTimer = window.setInterval(pollState, 25000);"
    if old_poll in js["share"]:
        js["share"] = js["share"].replace(old_poll, "    S.pollTimer = 0; /* 单文件版：不自动轮询（限流：每 token 每分钟 1 次） */", 1)
    old_vis = "      if (!document.hidden) pollState();"
    if old_vis in js["share"]:
        js["share"] = js["share"].replace(old_vis, "      /* 单文件版：切回页面不自动轮询 */", 1)

    # 3) HTML 头部：去掉字体 preload（已内嵌）；favicon → data URI；CSS → <style>
    html = re.sub(r'\s*<link rel="preload"[^>]*fonts/[^>]*>\s*', "\n", html)
    html = html.replace(
        '<link rel="icon" href="/static/favicon.svg" type="image/svg+xml">',
        '<link rel="icon" href="%s" type="image/svg+xml">' % favicon_uri,
    )
    html = html.replace(
        '<link rel="stylesheet" href="/static/css/share.css?v=3">',
        "<style>\n%s\n</style>" % css,
    )

    # 4) 配置 + 适配层：插在 <title> 之后（文件靠前位置，方便 AI 找到配置区）
    m = re.search(r"<title>.*?</title>\s*", html)
    if not m:
        raise SystemExit("index.html 里找不到 <title>，无法插入配置区")
    adapter = "<script>\n%s\n</script>\n" % CONFIG_AND_ADAPTER
    html = html[:m.end()] + adapter + html[m.end():]

    # 5) 四个外链脚本 → 内联（three.min.js 放在 three-tree.js 之前：THREE 已在全局，3D 直接可用）
    block = (
        '  <script src="/static/js/ornaments.js?v=3"></script>\n'
        '  <script src="/static/js/scene.js?v=3"></script>\n'
        '  <script src="/static/js/three-tree.js?v=3"></script>\n'
        '  <script src="/static/js/share.js?v=3"></script>'
    )
    if block not in html:
        raise SystemExit("index.html 里的脚本引用块和预期不一致，请检查 static/index.html")
    new_block = (
        "  <script>\n%s\n  </script>\n" % js["ornaments"]
        + "  <script>\n%s\n  </script>\n" % js["scene"]
        + "  <script>\n%s\n  </script>\n" % js["three"]
        + "  <script>\n%s\n  </script>\n" % js["three_tree"]
        + "  <script>\n%s\n  </script>" % js["share"]
    )
    html = html.replace(block, new_block)

    # 6) 自检：不能有没内联的 /static 引用（href/src 层面）
    leftover = re.findall(r'(?:href|src)="/static/[^"]*"', html)
    if leftover:
        raise SystemExit(f"生成的 HTML 里还有外链静态资源：{leftover[:5]}")

    header = (
        "<!-- 单文件静态版（由 tools/build_standalone.py 自动生成，请勿手改）。\n"
        "     内容 = 原版分享页 static/ 的 HTML/CSS/JS/字体/Three.js 全部内联 + 顶部部署配置 + 托管存储 API 适配层。\n"
        "     改原版页面后重新运行：python tools/build_standalone.py -->\n"
    )
    if html.startswith("<!DOCTYPE html>"):
        html = html.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n" + header, 1)
    else:
        html = header + html

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8", newline="\n")
    print(f"已生成 {OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
