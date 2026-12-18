#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
新年祝福树 · Wish Tree
======================
一个只用 Python 标准库 + SQLite 的小型祝福树服务：朋友挑一个挂件，写下想对你说的话。

- 分享页：/            （IPv4 / IPv6 / 本机 127.0.0.1 均可访问）
- 后台：  /admin       （仅局域网 IPv4 可访问；127.0.0.1 与 IPv6 一律拒绝）
- 端口：  14121（可用 WISH_PORT 覆盖）

环境变量：
  WISH_PORT          监听端口，默认 14121
  WISH_HOST          监听地址，默认 ::（双栈，同时接收 IPv4 与 IPv6）
  WISH_DATA_DIR      数据目录，默认 ./data
  WISH_REVEAL_AT     解封时间，默认 2027-01-01T00:00:00+08:00
  ADMIN_PASSWORD     后台密码；不设置时首次启动会随机生成并写入 data/admin_password.txt
  PUBLIC_BASE_URL    对外分享基址（如 http://[240e:xxxx::1]:14121），后台也可修改
  WISH_ADMIN_ACCESS  后台访问范围：默认 lan（仅局域网 IPv4）；设为 any 时任意来源 IP
                     都能打开 /admin，但**仍然必须输入后台口令**（云上部署用）

仅依赖 Python 3.10+ 标准库。
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import html
import ipaddress
import json
import mimetypes
import os
import re
import secrets
import socket
import socketserver
import sqlite3
import sys
import threading
import time
import traceback
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit, urlparse

# ---------------------------------------------------------------------------
# 基础配置
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = (BASE_DIR / "static").resolve()
PRIVATE_DIR = (BASE_DIR / "private").resolve()
DATA_DIR = Path(os.environ.get("WISH_DATA_DIR", str(BASE_DIR / "data"))).resolve()
DB_PATH = DATA_DIR / "wish_tree.db"
SECRET_PATH = DATA_DIR / "secret.key"
ADMIN_PATH = DATA_DIR / "admin.json"
ADMIN_PASSWORD_FILE = DATA_DIR / "admin_password.txt"

PORT = int(os.environ.get("WISH_PORT", "14121"))
HOST = os.environ.get("WISH_HOST", "::").strip() or "::"
TZ_CN = timezone(timedelta(hours=8))
DEFAULT_REVEAL = "2027-01-01T00:00:00+08:00"

CAPACITY = 44
PUBLIC_ORNAMENTS = [
    "hotpot", "lantern", "dumpling", "firework", "koi",
    "kumquat", "redpacket", "tangyuan", "candied_haw", "star",
]
INVITE_ORNAMENTS = ["lion", "osmanthus"]
ALL_ORNAMENTS = set(PUBLIC_ORNAMENTS) | set(INVITE_ORNAMENTS)

NICKNAME_MAX = 16
MESSAGE_MAX = 160
INVITE_LABEL_MAX = 24

# 44 个树位，按“先填哪里”排列：先让祝福均匀分布在树冠上。
# 槽位编号与前端 scene.js 中的 SLOTS 一一对应。
SLOT_FILL_ORDER = [
    13, 27, 5, 39, 0, 21, 16, 6, 34, 25, 10, 3,
    37, 30, 18, 41, 14, 8, 32, 2, 28, 43, 23, 9,
    40, 20, 1, 7, 15, 24, 35, 12, 31, 26, 42, 17,
    4, 29, 33, 19, 36, 22, 38, 11,
]
assert len(SLOT_FILL_ORDER) == CAPACITY and len(set(SLOT_FILL_ORDER)) == CAPACITY
assert sorted(SLOT_FILL_ORDER) == list(range(CAPACITY))

LAN_V4_NETWORKS = [
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),
]

ADMIN_SESSION_TTL = 12 * 3600
COOKIE_UID = "wish_uid"
COOKIE_ADMIN = "wish_admin"
UID_COOKIE_MAX_AGE = 180 * 86400

INVITE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
CODE_RE = re.compile(r"^[A-Za-z0-9]{4,24}$")

CSP_HTML = (
    "default-src 'self'; "
    "img-src 'self' data: blob:; "
    "style-src 'self' 'unsafe-inline'; "
    "script-src 'self'; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "media-src 'self' blob:; "
    "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)


# ---------------------------------------------------------------------------
# 小工具
# ---------------------------------------------------------------------------
def log(msg: str) -> None:
    now = datetime.now().strftime("%H:%M:%S")
    print(f"[{now}] {msg}", flush=True)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def utc_iso(dt: datetime | None = None) -> str:
    dt = dt or utcnow()
    return dt.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def iso_to_ms(value: str) -> int:
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except Exception:
        return 0


def parse_reveal(value: str | None) -> datetime:
    raw = (value or "").strip() or DEFAULT_REVEAL
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError as exc:
        raise SystemExit(f"WISH_REVEAL_AT 格式不正确：{raw!r}（示例：2027-01-01T00:00:00+08:00）") from exc
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=TZ_CN)
    return dt.astimezone(timezone.utc)


REVEAL_AT = parse_reveal(os.environ.get("WISH_REVEAL_AT"))

# 后台访问范围：默认 lan（仅局域网 IPv4，家用默认）；any = 任意来源 IP 都能访问 /admin，
# 但无论哪种模式，后台都必须先通过口令登录（这个开关只放开 IP，不放开鉴权）。
ADMIN_ACCESS_ANY = (os.environ.get("WISH_ADMIN_ACCESS") or "").strip().lower() in (
    "any", "all", "public", "open", "1", "true",
)


def clean_text(value: object, max_len: int, *, multiline: bool = False) -> str:
    if not isinstance(value, str):
        return ""
    # 去掉控制字符
    if multiline:
        value = value.replace("\r\n", "\n").replace("\r", "\n")
        value = "".join(ch for ch in value if ch == "\n" or ch == "\t" or ord(ch) >= 32)
        value = re.sub(r"[ \t]+\n", "\n", value)
        value = re.sub(r"\n{3,}", "\n\n", value)
    else:
        value = "".join(" " if (ch == "\n" or ch == "\t" or ord(ch) < 32) else ch for ch in value)
        value = re.sub(r"\s{2,}", " ", value)
    return value.strip()[:max_len]


def client_ip(handler: "WishHandler") -> ipaddress._BaseAddress:
    peer = str(handler.client_address[0]).split("%")[0]
    ip = ipaddress.ip_address(peer)
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return ip


def is_lan_ipv4(ip: ipaddress._BaseAddress) -> bool:
    """后台访问控制：只允许私有网段的 IPv4；127.0.0.0/8 与所有 IPv6 一律拒绝。"""
    if isinstance(ip, ipaddress.IPv4Address):
        if ip.is_loopback or ip.is_unspecified or ip.is_multicast:
            return False
        return any(ip in net for net in LAN_V4_NETWORKS)
    return False


def detect_lan_ipv4s() -> list[str]:
    found: set[str] = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                found.add(ip)
        finally:
            s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and not ip.startswith("169.254."):
                found.add(ip)
    except OSError:
        pass

    def sort_key(value: str):
        return (0 if value.startswith("192.168.") else 1, value)

    return sorted(found, key=sort_key)


# ---------------------------------------------------------------------------
# 密钥、加密、后台口令
# ---------------------------------------------------------------------------
DATA_DIR.mkdir(parents=True, exist_ok=True)


def _load_or_create_master_key() -> bytes:
    if SECRET_PATH.exists():
        raw = SECRET_PATH.read_text(encoding="utf-8").strip()
        try:
            key = bytes.fromhex(raw)
            if len(key) >= 32:
                return key
        except ValueError:
            pass
        raise SystemExit(f"密钥文件损坏：{SECRET_PATH}。请恢复备份，或删除它后重新开始（旧祝福将无法解密）。")
    key = secrets.token_bytes(32)
    SECRET_PATH.write_text(key.hex() + "\n", encoding="utf-8")
    try:
        os.chmod(SECRET_PATH, 0o600)
    except OSError:
        pass
    return key


MASTER_KEY = _load_or_create_master_key()
ENC_KEY = hmac.new(MASTER_KEY, b"wish-tree/enc/v1", hashlib.sha256).digest()
MAC_KEY = hmac.new(MASTER_KEY, b"wish-tree/mac/v1", hashlib.sha256).digest()


def _keystream(nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        out.extend(hmac.new(ENC_KEY, nonce + counter.to_bytes(4, "big"), hashlib.sha256).digest())
        counter += 1
    return bytes(out[:length])


def encrypt_payload(obj: dict) -> str:
    """HMAC-SHA256 计数器流加密 + Encrypt-then-MAC，密文与认证标签一起存库。"""
    plain = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    nonce = secrets.token_bytes(16)
    stream = _keystream(nonce, len(plain))
    cipher = bytes(a ^ b for a, b in zip(plain, stream))
    tag = hmac.new(MAC_KEY, b"v1" + nonce + cipher, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(nonce + tag + cipher).decode("ascii")


def decrypt_payload(token: str) -> dict:
    raw = base64.urlsafe_b64decode(token.encode("ascii"))
    if len(raw) < 16 + 32:
        raise ValueError("payload too short")
    nonce, tag, cipher = raw[:16], raw[16:48], raw[48:]
    expected = hmac.new(MAC_KEY, b"v1" + nonce + cipher, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise ValueError("payload authentication failed")
    stream = _keystream(nonce, len(cipher))
    plain = bytes(a ^ b for a, b in zip(cipher, stream))
    data = json.loads(plain.decode("utf-8"))
    if not isinstance(data, dict):
        raise ValueError("payload malformed")
    return data


def sign_value(purpose: str, value: str) -> str:
    sig = hmac.new(MASTER_KEY, f"{purpose}:{value}".encode("utf-8"), hashlib.sha256).hexdigest()[:40]
    return f"{value}.{sig}"


def verify_signed(purpose: str, token: str | None) -> str | None:
    if not token or "." not in token:
        return None
    value, sig = token.rsplit(".", 1)
    expected = hmac.new(MASTER_KEY, f"{purpose}:{value}".encode("utf-8"), hashlib.sha256).hexdigest()[:40]
    if not hmac.compare_digest(sig, expected):
        return None
    return value


def hash_password(password: str, salt: bytes, iterations: int = 260_000) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations).hex()


ADMIN_ITERATIONS = 260_000
ADMIN_SALT = b""
ADMIN_HASH = ""
ADMIN_FP = ""
ADMIN_GENERATED_PASSWORD: str | None = None


def _save_admin_record(password: str) -> None:
    global ADMIN_SALT, ADMIN_HASH, ADMIN_FP
    salt = secrets.token_bytes(16)
    digest = hash_password(password, salt, ADMIN_ITERATIONS)
    record = {
        "algorithm": "pbkdf2_sha256",
        "iterations": ADMIN_ITERATIONS,
        "salt": salt.hex(),
        "hash": digest,
        "updated_at": utc_iso(),
    }
    tmp = ADMIN_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(ADMIN_PATH)
    ADMIN_SALT, ADMIN_HASH, ADMIN_FP = salt, digest, digest[:12]


def init_admin() -> None:
    global ADMIN_SALT, ADMIN_HASH, ADMIN_FP, ADMIN_GENERATED_PASSWORD
    env_password = os.environ.get("ADMIN_PASSWORD")
    if env_password:
        if len(env_password) < 6:
            raise SystemExit("ADMIN_PASSWORD 至少需要 6 位。")
        _save_admin_record(env_password)
        return
    if ADMIN_PATH.exists():
        try:
            record = json.loads(ADMIN_PATH.read_text(encoding="utf-8"))
            salt = bytes.fromhex(record["salt"])
            digest = str(record["hash"])
            iterations = int(record.get("iterations", ADMIN_ITERATIONS))
            # 用同样的参数重算一次，确保文件没坏
            check = hashlib.pbkdf2_hmac("sha256", b"__probe__", salt, iterations).hex()
            if len(check) != len(digest):
                raise ValueError("bad record")
            ADMIN_SALT, ADMIN_HASH, ADMIN_FP = salt, digest, digest[:12]
            return
        except Exception:
            log("后台口令文件损坏，将重新生成一个后台口令。")
    alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    password = "".join(secrets.choice(alphabet) for _ in range(12))
    _save_admin_record(password)
    ADMIN_PASSWORD_FILE.write_text(password + "\n", encoding="utf-8")
    ADMIN_GENERATED_PASSWORD = password


def verify_admin_password(password: str) -> bool:
    if not password or not ADMIN_HASH:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), ADMIN_SALT, ADMIN_ITERATIONS).hex()
    return hmac.compare_digest(digest, ADMIN_HASH)


init_admin()


# ---------------------------------------------------------------------------
# 数据库
# ---------------------------------------------------------------------------
def db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=20, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=20000")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db() -> None:
    conn = db()
    try:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA synchronous=NORMAL")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS accounts (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL,
                invite_code TEXT,
                invite_bound_at TEXT,
                ip_hash TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_accounts_invite ON accounts(invite_code);

            CREATE TABLE IF NOT EXISTS invites (
                code TEXT PRIMARY KEY,
                label TEXT NOT NULL DEFAULT '',
                max_uses INTEGER NOT NULL DEFAULT 2,
                active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS wishes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                account_id TEXT NOT NULL UNIQUE,
                ornament TEXT NOT NULL,
                slot INTEGER NOT NULL UNIQUE,
                invite_code TEXT,
                invite_label TEXT,
                created_at TEXT NOT NULL,
                payload TEXT NOT NULL,
                updated_at TEXT,
                edit_count INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_wishes_invite ON wishes(invite_code);

            CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        # 兼容旧库：为已经存在的 wishes 表补上“修改”相关列
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(wishes)").fetchall()}
        if "updated_at" not in cols:
            conn.execute("ALTER TABLE wishes ADD COLUMN updated_at TEXT")
        if "edit_count" not in cols:
            conn.execute("ALTER TABLE wishes ADD COLUMN edit_count INTEGER NOT NULL DEFAULT 0")
    finally:
        conn.close()


init_db()


def get_meta(conn: sqlite3.Connection, key: str, default: str = "") -> str:
    row = conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return row["value"] if row else default


def set_meta(conn: sqlite3.Connection, key: str, value: str) -> None:
    conn.execute(
        "INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (key, value),
    )


def effective_share_base(conn: sqlite3.Connection) -> str:
    stored = get_meta(conn, "share_base", "").strip()
    if stored:
        return stored
    return (os.environ.get("PUBLIC_BASE_URL") or "").strip().rstrip("/")


# ---------------------------------------------------------------------------
# 限流
# ---------------------------------------------------------------------------
class SlidingLimiter:
    def __init__(self) -> None:
        self._events: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float, window: float) -> list[float]:
        arr = [t for t in self._events.get(key, []) if now - t < window]
        self._events[key] = arr
        return arr

    def is_limited(self, key: str, limit: int, window: float) -> bool:
        now = time.time()
        with self._lock:
            arr = self._prune(key, now, window)
            return len(arr) >= limit

    def record(self, key: str) -> None:
        now = time.time()
        with self._lock:
            self._events.setdefault(key, []).append(now)
            if len(self._events) > 4000:
                # 清理过期键，避免内存无限增长
                cutoff = now - 86400
                self._events = {k: [t for t in v if t > cutoff] for k, v in self._events.items() if any(t > cutoff for t in v)}

    def reset(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)


WISH_LIMITER = SlidingLimiter()
EDIT_LIMITER = SlidingLimiter()
LOGIN_LIMITER = SlidingLimiter()


# ---------------------------------------------------------------------------
# 业务辅助
# ---------------------------------------------------------------------------
class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def make_cookie(name: str, value: str, max_age: int, samesite: str = "Lax") -> str:
    return f"{name}={value}; Path=/; Max-Age={max_age}; HttpOnly; SameSite={samesite}"


def _wish_public_item(row: sqlite3.Row, account_id: str | None, revealed: bool) -> dict:
    item = {
        "id": row["id"],
        "ornament": row["ornament"],
        "slot": row["slot"],
        "created_at": row["created_at"],
        "created_at_ms": iso_to_ms(row["created_at"]),
        "edited": bool(row["updated_at"]),
        "updated_at": row["updated_at"],
        "updated_at_ms": iso_to_ms(row["updated_at"]) if row["updated_at"] else None,
        "mine": bool(account_id and row["account_id"] == account_id),
    }
    if revealed:
        try:
            data = decrypt_payload(row["payload"])
            item["nickname"] = str(data.get("nickname") or "")
            item["message"] = str(data.get("message") or "")
        except Exception:
            log(f"祝福 #{row['id']} 解密失败，已跳过内容。")
            item["nickname"] = ""
            item["message"] = "（这条祝福暂时无法解密）"
            item["decrypt_error"] = True
    return item


def build_public_state(conn: sqlite3.Connection, account: sqlite3.Row | None) -> dict:
    now = utcnow()
    revealed = now >= REVEAL_AT
    rows = conn.execute(
        "SELECT id, account_id, ornament, slot, created_at, updated_at, edit_count, payload FROM wishes ORDER BY id ASC"
    ).fetchall()
    wishes = [_wish_public_item(r, account["id"] if account else None, revealed) for r in rows]
    mine = next((w for w in wishes if w["mine"]), None)
    # 只把“自己写的那条”明文交还给本人，用于解封前修改；其他访客和后台都拿不到
    draft = None
    if account is not None and not revealed:
        my_row = next((r for r in rows if r["account_id"] == account["id"]), None)
        if my_row is not None:
            try:
                d = decrypt_payload(my_row["payload"])
                draft = {
                    "id": my_row["id"],
                    "ornament": my_row["ornament"],
                    "slot": my_row["slot"],
                    "nickname": str(d.get("nickname") or ""),
                    "message": str(d.get("message") or ""),
                    "edited": bool(my_row["updated_at"]),
                    "edit_count": int(my_row["edit_count"] or 0),
                    "updated_at_ms": iso_to_ms(my_row["updated_at"]) if my_row["updated_at"] else None,
                }
            except Exception:
                log(f"祝福 #{my_row['id']} 解密失败，无法回填给本人修改。")
    extra = list(INVITE_ORNAMENTS) if account is not None and account["invite_code"] else []
    return {
        "ok": True,
        "server_now_ms": int(now.timestamp() * 1000),
        "reveal_at": REVEAL_AT.astimezone(TZ_CN).isoformat(),
        "reveal_at_ms": int(REVEAL_AT.timestamp() * 1000),
        "revealed": revealed,
        "submissions_open": not revealed,
        "capacity": CAPACITY,
        "used": len(wishes),
        "wishes": wishes,
        "me": {
            "has_wish": mine is not None,
            "wish_id": mine["id"] if mine else None,
            "ornament": mine["ornament"] if mine else None,
            "slot": mine["slot"] if mine else None,
            "invite_unlocked": bool(account is not None and account["invite_code"]),
            "draft": draft,
        },
        "extra_ornaments": extra,
        "nickname_max": NICKNAME_MAX,
        "message_max": MESSAGE_MAX,
    }


def build_admin_overview(conn: sqlite3.Connection, admin_ip: str) -> dict:
    now = utcnow()
    revealed = now >= REVEAL_AT
    invite_rows = conn.execute(
        """
        SELECT i.code, i.label, i.max_uses, i.active, i.created_at,
               (SELECT COUNT(*) FROM accounts a WHERE a.invite_code = i.code) AS used,
               (SELECT COUNT(*) FROM wishes w WHERE w.invite_code = i.code) AS wish_count
        FROM invites i
        ORDER BY i.created_at DESC, i.rowid DESC
        """
    ).fetchall()
    invites = []
    invite_labels = {}
    for r in invite_rows:
        invite_labels[r["code"]] = r["label"]
        invites.append({
            "code": r["code"],
            "label": r["label"],
            "max_uses": r["max_uses"],
            "active": bool(r["active"]),
            "created_at": r["created_at"],
            "used": r["used"],
            "wish_count": r["wish_count"],
        })

    rows = conn.execute(
        """
        SELECT id, account_id, ornament, slot, invite_code, invite_label, created_at, updated_at, edit_count, payload
        FROM wishes ORDER BY id DESC
        """
    ).fetchall()
    wishes = []
    for r in rows:
        item = {
            "id": r["id"],
            "ornament": r["ornament"],
            "slot": r["slot"],
            "created_at": r["created_at"],
            "created_at_ms": iso_to_ms(r["created_at"]),
            "edited": bool(r["updated_at"]),
            "updated_at": r["updated_at"],
            "updated_at_ms": iso_to_ms(r["updated_at"]) if r["updated_at"] else None,
            "edit_count": int(r["edit_count"] or 0),
            "source": "invite" if r["invite_code"] else "normal",
            "invite_code": r["invite_code"],
            "invite_label": r["invite_label"] or (invite_labels.get(r["invite_code"]) if r["invite_code"] else "") or "",
            "account_ref": hashlib.sha256((ADMIN_FP + ":" + r["account_id"]).encode("utf-8")).hexdigest()[:6],
            "sealed": not revealed,
        }
        if revealed:
            try:
                data = decrypt_payload(r["payload"])
                item["nickname"] = str(data.get("nickname") or "")
                item["message"] = str(data.get("message") or "")
                item["sealed"] = False
            except Exception:
                item["nickname"] = ""
                item["message"] = "（解密失败：密钥可能已更换）"
                item["decrypt_error"] = True
        wishes.append(item)

    bound_accounts = conn.execute("SELECT COUNT(*) AS c FROM accounts WHERE invite_code IS NOT NULL").fetchone()["c"]
    accounts_total = conn.execute("SELECT COUNT(*) AS c FROM accounts").fetchone()["c"]
    invite_wishes = sum(1 for w in wishes if w["source"] == "invite")
    active_invites = sum(1 for i in invites if i["active"])
    return {
        "ok": True,
        "server_now_ms": int(now.timestamp() * 1000),
        "reveal_at": REVEAL_AT.astimezone(TZ_CN).isoformat(),
        "reveal_at_ms": int(REVEAL_AT.timestamp() * 1000),
        "revealed": revealed,
        "submissions_open": not revealed,
        "capacity": CAPACITY,
        "share_base": effective_share_base(conn),
        "admin_ip": admin_ip,
        "stats": {
            "total_wishes": len(wishes),
            "capacity": CAPACITY,
            "free_slots": max(0, CAPACITY - len(wishes)),
            "invite_links": len(invites),
            "active_invites": active_invites,
            "bound_accounts": bound_accounts,
            "accounts_total": accounts_total,
            "invite_wishes": invite_wishes,
            "regular_wishes": len(wishes) - invite_wishes,
        },
        "wishes": wishes,
        "invites": invites,
    }


def _generate_invite_code(conn: sqlite3.Connection) -> str:
    for _ in range(30):
        code = "".join(secrets.choice(INVITE_ALPHABET) for _ in range(8))
        if not conn.execute("SELECT 1 FROM invites WHERE code=?", (code,)).fetchone():
            return code
    raise ApiError(500, "CODE_GEN_FAILED", "生成专属链接失败，请重试")


def _try_bind_invite(conn: sqlite3.Connection, account: sqlite3.Row, raw_code: str) -> bool:
    code = (raw_code or "").strip()
    if not code or len(code) > 24 or not CODE_RE.match(code):
        return False
    conn.execute("BEGIN IMMEDIATE")
    try:
        fresh = conn.execute("SELECT * FROM accounts WHERE id=?", (account["id"],)).fetchone()
        if fresh is None or fresh["invite_code"]:
            conn.execute("COMMIT")
            return False
        inv = conn.execute("SELECT * FROM invites WHERE code=? AND active=1", (code,)).fetchone()
        if inv is None:
            conn.execute("COMMIT")
            return False
        used = conn.execute("SELECT COUNT(*) AS c FROM accounts WHERE invite_code=?", (code,)).fetchone()["c"]
        if inv["max_uses"] > 0 and used >= inv["max_uses"]:
            conn.execute("COMMIT")
            return False
        conn.execute(
            "UPDATE accounts SET invite_code=?, invite_bound_at=? WHERE id=?",
            (code, utc_iso(), account["id"]),
        )
        # 如果这位朋友先前用常规链接挂过祝福、后来又打开了专属链接，把来源补记上
        conn.execute(
            "UPDATE wishes SET invite_code=?, invite_label=? WHERE account_id=? AND invite_code IS NULL",
            (code, inv["label"], account["id"]),
        )
        conn.execute("COMMIT")
        return True
    except Exception:
        conn.execute("ROLLBACK")
        raise


# ---------------------------------------------------------------------------
# HTTP Handler
# ---------------------------------------------------------------------------
class WishHandler(BaseHTTPRequestHandler):
    server_version = "WishTree/1.0"
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def setup(self) -> None:
        super().setup()
        self._pending_cookies: list[str] = []

    # ---- 日志（不打印查询串，避免把专属 code 写进日志） ----
    def log_message(self, fmt: str, *args) -> None:  # noqa: A003
        pass

    def log_request(self, code="-", size="-") -> None:
        try:
            ip = client_ip(self)
        except Exception:
            ip = "?"
        path = urlparse(getattr(self, "path", "")).path
        log(f"{ip} {getattr(self, 'command', '?')} {path} -> {code}")

    # ---- 响应 ----
    def _send_bytes(self, status: int, body: bytes, content_type: str, *, cache: str = "no-store",
                    extra_headers: dict[str, str] | None = None, csp: str | None = None) -> None:
        try:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", cache)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Frame-Options", "DENY")
            if csp:
                self.send_header("Content-Security-Policy", csp)
            for c in self._pending_cookies:
                self.send_header("Set-Cookie", c)
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self.end_headers()
            if getattr(self, "command", "") != "HEAD":
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def _send_json(self, status: int, payload: dict, *, cache: str = "no-store") -> None:
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self._send_bytes(status, body, "application/json; charset=utf-8", cache=cache)

    def _send_html(self, status: int, markup: str, *, csp: str = CSP_HTML, cache: str = "no-store") -> None:
        self._send_bytes(status, markup.encode("utf-8"), "text/html; charset=utf-8", csp=csp, cache=cache)

    def _read_json(self, max_bytes: int = 32 * 1024) -> dict:
        raw_len = self.headers.get("Content-Length")
        if raw_len is None:
            raise ApiError(411, "LENGTH_REQUIRED", "缺少请求长度")
        try:
            length = int(raw_len)
        except ValueError:
            raise ApiError(400, "BAD_REQUEST", "请求格式不正确")
        if length < 0 or length > max_bytes:
            raise ApiError(413, "TOO_LARGE", "提交的内容太长了")
        raw = self.rfile.read(length) if length else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            raise ApiError(400, "BAD_JSON", "请求格式不正确")
        if not isinstance(data, dict):
            raise ApiError(400, "BAD_JSON", "请求格式不正确")
        return data

    def _cookie(self, name: str) -> str | None:
        raw = self.headers.get("Cookie")
        if not raw:
            return None
        # 自己解析，避免 SimpleCookie 对异常 Cookie 过于敏感
        for part in raw.split(";"):
            if "=" not in part:
                continue
            k, v = part.split("=", 1)
            if k.strip() == name:
                return v.strip()
        return None

    # ---- 入口 ----
    def do_GET(self) -> None:  # noqa: N802
        self._dispatch("GET")

    def do_HEAD(self) -> None:  # noqa: N802
        self._dispatch("GET")

    def do_POST(self) -> None:  # noqa: N802
        self._dispatch("POST")

    def do_PATCH(self) -> None:  # noqa: N802
        self._dispatch("PATCH")

    def do_DELETE(self) -> None:  # noqa: N802
        self._dispatch("DELETE")

    def _dispatch(self, method: str) -> None:
        self._pending_cookies = []
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query, keep_blank_values=True)
        try:
            if method == "GET":
                self._route_get(path, query)
            elif method == "POST":
                self._route_post(path, query)
            elif method == "PATCH":
                self._route_patch(path, query)
            elif method == "DELETE":
                self._route_delete(path, query)
            else:
                raise ApiError(405, "METHOD_NOT_ALLOWED", "不支持的请求方式")
        except ApiError as exc:
            self._send_json(exc.status, {"ok": False, "error": exc.code, "message": exc.message})
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except Exception:
            log("请求处理出现未捕获异常：\n" + traceback.format_exc())
            try:
                self._send_json(500, {"ok": False, "error": "SERVER_ERROR", "message": "服务器开小差了，请稍后再试"})
            except Exception:
                pass

    # ---- 账号 ----
    def _current_account(self, conn: sqlite3.Connection, *, create: bool = False, touch: bool = False) -> sqlite3.Row | None:
        token = self._cookie(COOKIE_UID)
        uid = verify_signed("uid", token) if token else None
        account = None
        if uid:
            account = conn.execute("SELECT * FROM accounts WHERE id=?", (uid,)).fetchone()
        if account is None and create:
            uid = secrets.token_hex(12)
            now_s = utc_iso()
            ip_digest = hashlib.sha256((MASTER_KEY.hex() + ":" + str(client_ip(self))).encode("utf-8")).hexdigest()[:24]
            conn.execute(
                "INSERT INTO accounts(id, created_at, last_seen_at, ip_hash) VALUES(?,?,?,?)",
                (uid, now_s, now_s, ip_digest),
            )
            account = conn.execute("SELECT * FROM accounts WHERE id=?", (uid,)).fetchone()
            self._pending_cookies.append(make_cookie(COOKIE_UID, sign_value("uid", uid), UID_COOKIE_MAX_AGE, "Lax"))
        elif account is not None and touch:
            try:
                last = datetime.fromisoformat(str(account["last_seen_at"]).replace("Z", "+00:00"))
                if (utcnow() - last).total_seconds() > 1800:
                    conn.execute("UPDATE accounts SET last_seen_at=? WHERE id=?", (utc_iso(), account["id"]))
            except Exception:
                pass
        return account

    # ---- 后台鉴权 ----
    def _require_admin_ip(self) -> ipaddress._BaseAddress:
        ip = client_ip(self)
        if ADMIN_ACCESS_ANY:
            return ip
        if not is_lan_ipv4(ip):
            raise ApiError(403, "ADMIN_FORBIDDEN", "后台仅限局域网 IPv4 访问")
        return ip

    def _admin_session_valid(self) -> bool:
        token = self._cookie(COOKIE_ADMIN)
        val = verify_signed("admin", token)
        if not val:
            return False
        parts = val.split(".")
        if len(parts) != 3:
            return False
        ts_s, _nonce, fp = parts
        try:
            ts = int(ts_s)
        except ValueError:
            return False
        now_s = time.time()
        if ts > now_s + 120 or now_s - ts > ADMIN_SESSION_TTL:
            return False
        return hmac.compare_digest(fp, ADMIN_FP)

    def _require_admin(self) -> ipaddress._BaseAddress:
        ip = self._require_admin_ip()
        if not self._admin_session_valid():
            raise ApiError(401, "ADMIN_UNAUTHORIZED", "请先登录后台")
        return ip

    # ---- 路由：GET ----
    def _route_get(self, path: str, query: dict) -> None:
        if path in ("/", "/index.html", "/share"):
            self._serve_file(STATIC_DIR / "index.html", "text/html; charset=utf-8", cache="no-store", csp=CSP_HTML)
            return
        if path == "/healthz":
            self._send_json(200, {"ok": True, "time": utc_iso(), "revealed": utcnow() >= REVEAL_AT})
            return
        if path == "/robots.txt":
            self._send_bytes(200, b"User-agent: *\nDisallow: /\n", "text/plain; charset=utf-8", cache="public, max-age=3600")
            return
        if path == "/favicon.ico":
            self._serve_file(STATIC_DIR / "favicon.svg", "image/svg+xml", cache="public, max-age=86400")
            return
        if path.startswith("/static/"):
            self._serve_static(path[len("/static/"):])
            return
        if path in ("/admin", "/admin/"):
            ip = client_ip(self)
            if not ADMIN_ACCESS_ANY and not is_lan_ipv4(ip):
                self._send_html(403, build_forbidden_page(ip), csp="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'")
                return
            self._serve_file(PRIVATE_DIR / "admin.html", "text/html; charset=utf-8", cache="no-store", csp=CSP_HTML)
            return
        if path == "/api/session":
            self._api_session(query)
            return
        if path == "/api/wishes":
            self._api_wishes()
            return
        if path == "/api/admin/overview":
            ip = self._require_admin()
            conn = db()
            try:
                self._send_json(200, build_admin_overview(conn, str(ip)))
            finally:
                conn.close()
            return
        if path.startswith("/api/admin/"):
            self._require_admin_ip()
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        if path.startswith("/api/"):
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        self._send_html(404, build_simple_page("找不到这一页", "这棵祝福树上没有你要找的页面。", "/"), csp="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'")

    def _serve_static(self, rel: str) -> None:
        rel = rel.split("?", 1)[0]
        try:
            target = (STATIC_DIR / rel).resolve()
        except Exception:
            raise ApiError(404, "NOT_FOUND", "文件不存在")
        if not target.is_relative_to(STATIC_DIR) or not target.is_file():
            raise ApiError(404, "NOT_FOUND", "文件不存在")
        # 防止通过静态目录访问后台页面文件
        if target.name in ("admin.html",) or target.name.startswith("."):
            raise ApiError(404, "NOT_FOUND", "文件不存在")
        ctype = guess_mime(target)
        suffix = target.suffix.lower()
        if suffix in (".woff2", ".woff", ".ttf") or target.parent == STATIC_DIR / "vendor":
            cache = "public, max-age=604800"
        else:
            cache = "no-cache"
        self._serve_file(target, ctype, cache=cache)

    def _serve_file(self, target: Path, content_type: str, *, cache: str, csp: str | None = None) -> None:
        try:
            data = target.read_bytes()
        except OSError:
            raise ApiError(404, "NOT_FOUND", "文件不存在")
        self._send_bytes(200, data, content_type, cache=cache, csp=csp)

    def _api_session(self, query: dict) -> None:
        code = (query.get("from") or [""])[0]
        conn = db()
        try:
            account = self._current_account(conn, create=True, touch=True)
            if code and account is not None and not account["invite_code"]:
                if _try_bind_invite(conn, account, code):
                    account = conn.execute("SELECT * FROM accounts WHERE id=?", (account["id"],)).fetchone()
            self._send_json(200, build_public_state(conn, account))
        finally:
            conn.close()

    def _api_wishes(self) -> None:
        conn = db()
        try:
            account = self._current_account(conn, create=False, touch=False)
            self._send_json(200, build_public_state(conn, account))
        finally:
            conn.close()

    # ---- 路由：POST ----
    def _route_post(self, path: str, query: dict) -> None:
        if path == "/api/wish":
            self._api_submit_wish()
            return
        if path == "/api/admin/login":
            self._api_admin_login()
            return
        if path == "/api/admin/logout":
            self._require_admin_ip()
            self._pending_cookies.append(make_cookie(COOKIE_ADMIN, "", 0, "Strict"))
            self._send_json(200, {"ok": True})
            return
        if path == "/api/admin/invites":
            self._api_admin_create_invite()
            return
        if path == "/api/admin/settings":
            self._api_admin_settings()
            return
        if path.startswith("/api/admin/"):
            self._require_admin_ip()
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        if path.startswith("/api/"):
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        raise ApiError(405, "METHOD_NOT_ALLOWED", "不支持的请求方式")

    def _api_submit_wish(self) -> None:
        ip = client_ip(self)
        if WISH_LIMITER.is_limited(f"wish:{ip}", 20, 600):
            raise ApiError(429, "RATE_LIMITED", "挂得太快啦，休息几分钟再试吧")
        data = self._read_json()
        conn = db()
        try:
            account = self._current_account(conn, create=False, touch=False)
            if account is None:
                raise ApiError(401, "NEED_SESSION", "登录状态丢失了，请刷新页面后再试")
            if utcnow() >= REVEAL_AT:
                raise ApiError(403, "SUBMISSIONS_CLOSED", "祝福树已经解封啦，不再接收新的祝福")
            ornament = str(data.get("ornament") or "").strip()
            nickname = clean_text(data.get("nickname"), NICKNAME_MAX)
            message = clean_text(data.get("message"), MESSAGE_MAX + 1, multiline=True)
            if ornament not in ALL_ORNAMENTS:
                raise ApiError(400, "INVALID_ORNAMENT", "请选择一个喜欢的挂件")
            if ornament in INVITE_ORNAMENTS and not account["invite_code"]:
                raise ApiError(400, "INVALID_ORNAMENT", "这个挂件现在还不能选哦")
            if not message:
                raise ApiError(400, "EMPTY_MESSAGE", "还没有写祝福呢")
            if len(message) > MESSAGE_MAX:
                raise ApiError(400, "MESSAGE_TOO_LONG", f"祝福最多写 {MESSAGE_MAX} 个字")
            if len(nickname) > NICKNAME_MAX:
                raise ApiError(400, "NICKNAME_TOO_LONG", f"称呼最多 {NICKNAME_MAX} 个字")
            payload = encrypt_payload({"nickname": nickname, "message": message, "v": 1})
            now_s = utc_iso()

            conn.execute("BEGIN IMMEDIATE")
            try:
                existing = conn.execute("SELECT id FROM wishes WHERE account_id=?", (account["id"],)).fetchone()
                if existing is not None:
                    conn.execute("ROLLBACK")
                    raise ApiError(409, "ALREADY_SUBMITTED", "你已经挂过一条祝福啦，把机会留给其他朋友吧")
                used_slots = {r["slot"] for r in conn.execute("SELECT slot FROM wishes").fetchall()}
                free_slots = [s for s in SLOT_FILL_ORDER if s not in used_slots]
                if not free_slots:
                    conn.execute("ROLLBACK")
                    raise ApiError(409, "TREE_FULL", "祝福树已经挂满啦，谢谢你的心意")
                slot = free_slots[0]
                invite_code = account["invite_code"]
                invite_label = ""
                if invite_code:
                    inv = conn.execute("SELECT label FROM invites WHERE code=?", (invite_code,)).fetchone()
                    invite_label = inv["label"] if inv else ""
                cur = conn.execute(
                    "INSERT INTO wishes(account_id, ornament, slot, invite_code, invite_label, created_at, payload) VALUES(?,?,?,?,?,?,?)",
                    (account["id"], ornament, slot, invite_code, invite_label, now_s, payload),
                )
                wish_id = cur.lastrowid
                conn.execute("COMMIT")
            except ApiError:
                raise
            except sqlite3.IntegrityError:
                conn.execute("ROLLBACK")
                raise ApiError(409, "ALREADY_SUBMITTED", "你已经挂过一条祝福啦")
            except Exception:
                conn.execute("ROLLBACK")
                raise

            WISH_LIMITER.record(f"wish:{ip}")
            state = build_public_state(conn, account)
            wish = next((w for w in state["wishes"] if w["id"] == wish_id), None)
            self._send_json(200, {"ok": True, "wish": wish, "state": state})
        finally:
            conn.close()

    def _api_edit_wish(self) -> None:
        ip = client_ip(self)
        if EDIT_LIMITER.is_limited(f"edit:{ip}", 30, 600):
            raise ApiError(429, "RATE_LIMITED", "改得太频繁啦，休息几分钟再改吧")
        data = self._read_json()
        conn = db()
        try:
            account = self._current_account(conn, create=False, touch=False)
            if account is None:
                raise ApiError(401, "NEED_SESSION", "登录状态丢失了，请刷新页面后再试")
            if utcnow() >= REVEAL_AT:
                raise ApiError(403, "SUBMISSIONS_CLOSED", "祝福树已经解封啦，不能再修改了")
            ornament = str(data.get("ornament") or "").strip()
            nickname = clean_text(data.get("nickname"), NICKNAME_MAX)
            message = clean_text(data.get("message"), MESSAGE_MAX + 1, multiline=True)
            if ornament not in ALL_ORNAMENTS:
                raise ApiError(400, "INVALID_ORNAMENT", "请选择一个喜欢的挂件")
            if ornament in INVITE_ORNAMENTS and not account["invite_code"]:
                raise ApiError(400, "INVALID_ORNAMENT", "这个挂件现在还不能选哦")
            if not message:
                raise ApiError(400, "EMPTY_MESSAGE", "还没有写祝福呢")
            if len(message) > MESSAGE_MAX:
                raise ApiError(400, "MESSAGE_TOO_LONG", f"祝福最多写 {MESSAGE_MAX} 个字")
            if len(nickname) > NICKNAME_MAX:
                raise ApiError(400, "NICKNAME_TOO_LONG", f"称呼最多 {NICKNAME_MAX} 个字")
            payload = encrypt_payload({"nickname": nickname, "message": message, "v": 1})
            now_s = utc_iso()
            conn.execute("BEGIN IMMEDIATE")
            try:
                existing = conn.execute("SELECT id FROM wishes WHERE account_id=?", (account["id"],)).fetchone()
                if existing is None:
                    conn.execute("ROLLBACK")
                    raise ApiError(404, "NO_WISH", "你还没有挂过祝福，先挂一条吧")
                conn.execute(
                    "UPDATE wishes SET ornament=?, payload=?, updated_at=?, edit_count=edit_count+1 WHERE id=?",
                    (ornament, payload, now_s, existing["id"]),
                )
                wish_id = existing["id"]
                conn.execute("COMMIT")
            except ApiError:
                raise
            except Exception:
                conn.execute("ROLLBACK")
                raise
            EDIT_LIMITER.record(f"edit:{ip}")
            state = build_public_state(conn, account)
            wish = next((w for w in state["wishes"] if w["id"] == wish_id), None)
            self._send_json(200, {"ok": True, "wish": wish, "state": state})
        finally:
            conn.close()

    def _api_admin_login(self) -> None:
        ip = self._require_admin_ip()
        key = f"login:{ip}"
        if LOGIN_LIMITER.is_limited(key, 8, 600):
            raise ApiError(429, "LOGIN_RATE_LIMITED", "尝试次数太多啦，请 10 分钟后再试")
        data = self._read_json()
        password = data.get("password")
        if not isinstance(password, str) or not verify_admin_password(password):
            LOGIN_LIMITER.record(key)
            raise ApiError(401, "BAD_PASSWORD", "口令不对，再想想？")
        LOGIN_LIMITER.reset(key)
        ts = int(time.time())
        val = f"{ts}.{secrets.token_hex(6)}.{ADMIN_FP}"
        self._pending_cookies.append(make_cookie(COOKIE_ADMIN, sign_value("admin", val), ADMIN_SESSION_TTL, "Strict"))
        self._send_json(200, {"ok": True})

    def _api_admin_create_invite(self) -> None:
        self._require_admin()
        data = self._read_json()
        label = clean_text(data.get("label"), INVITE_LABEL_MAX)
        if not label:
            raise ApiError(400, "LABEL_REQUIRED", "给这条专属链接起个备注吧（只有后台能看到）")
        try:
            max_uses = int(data.get("max_uses", 2))
        except (TypeError, ValueError):
            max_uses = 2
        if max_uses < 0 or max_uses > 99:
            raise ApiError(400, "BAD_MAX_USES", "使用上限需要在 0～99 之间（0 表示不限）")
        conn = db()
        try:
            code = _generate_invite_code(conn)
            now_s = utc_iso()
            conn.execute(
                "INSERT INTO invites(code, label, max_uses, active, created_at) VALUES(?,?,?,1,?)",
                (code, label, max_uses, now_s),
            )
            invite = {
                "code": code, "label": label, "max_uses": max_uses, "active": True,
                "created_at": now_s, "used": 0, "wish_count": 0,
            }
            self._send_json(200, {"ok": True, "invite": invite})
        finally:
            conn.close()

    def _api_admin_settings(self) -> None:
        self._require_admin()
        data = self._read_json()
        raw = data.get("share_base")
        if not isinstance(raw, str):
            raise ApiError(400, "BAD_SHARE_BASE", "分享基址格式不正确")
        raw = raw.strip().rstrip("/")
        if raw:
            if len(raw) > 200:
                raise ApiError(400, "BAD_SHARE_BASE", "分享基址太长了")
            parts = urlsplit(raw)
            if parts.scheme not in ("http", "https") or not parts.netloc or parts.query or parts.fragment:
                raise ApiError(400, "BAD_SHARE_BASE", "请填写形如 http://[IPv6地址]:14121 或 https://example.com 的地址")
            raw = f"{parts.scheme}://{parts.netloc}{parts.path.rstrip('/')}"
        conn = db()
        try:
            set_meta(conn, "share_base", raw)
            self._send_json(200, {"ok": True, "share_base": raw})
        finally:
            conn.close()

    # ---- 路由：PATCH / DELETE ----
    def _route_patch(self, path: str, query: dict) -> None:
        if path == "/api/wish":
            self._api_edit_wish()
            return
        m = re.fullmatch(r"/api/admin/invites/([A-Za-z0-9]{4,24})", path)
        if m:
            self._require_admin()
            self._api_admin_patch_invite(m.group(1))
            return
        if path.startswith("/api/admin/"):
            self._require_admin_ip()
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        raise ApiError(404, "NOT_FOUND", "接口不存在")

    def _route_delete(self, path: str, query: dict) -> None:
        m = re.fullmatch(r"/api/admin/invites/([A-Za-z0-9]{4,24})", path)
        if m:
            self._require_admin()
            self._api_admin_delete_invite(m.group(1))
            return
        if path.startswith("/api/admin/"):
            self._require_admin_ip()
            raise ApiError(404, "NOT_FOUND", "接口不存在")
        raise ApiError(404, "NOT_FOUND", "接口不存在")

    def _api_admin_patch_invite(self, code: str) -> None:
        data = self._read_json()
        conn = db()
        try:
            inv = conn.execute("SELECT * FROM invites WHERE code=?", (code,)).fetchone()
            if inv is None:
                raise ApiError(404, "INVITE_NOT_FOUND", "这条专属链接不存在")
            label = inv["label"]
            max_uses = inv["max_uses"]
            active = inv["active"]
            if "label" in data:
                label = clean_text(data.get("label"), INVITE_LABEL_MAX)
                if not label:
                    raise ApiError(400, "LABEL_REQUIRED", "备注不能为空")
            if "max_uses" in data:
                try:
                    max_uses = int(data.get("max_uses"))
                except (TypeError, ValueError):
                    raise ApiError(400, "BAD_MAX_USES", "使用上限不正确")
                if max_uses < 0 or max_uses > 99:
                    raise ApiError(400, "BAD_MAX_USES", "使用上限需要在 0～99 之间（0 表示不限）")
            if "active" in data:
                active = 1 if bool(data.get("active")) else 0
            conn.execute(
                "UPDATE invites SET label=?, max_uses=?, active=? WHERE code=?",
                (label, max_uses, active, code),
            )
            used = conn.execute("SELECT COUNT(*) AS c FROM accounts WHERE invite_code=?", (code,)).fetchone()["c"]
            wish_count = conn.execute("SELECT COUNT(*) AS c FROM wishes WHERE invite_code=?", (code,)).fetchone()["c"]
            self._send_json(200, {"ok": True, "invite": {
                "code": code, "label": label, "max_uses": max_uses, "active": bool(active),
                "created_at": inv["created_at"], "used": used, "wish_count": wish_count,
            }})
        finally:
            conn.close()

    def _api_admin_delete_invite(self, code: str) -> None:
        conn = db()
        try:
            inv = conn.execute("SELECT * FROM invites WHERE code=?", (code,)).fetchone()
            if inv is None:
                raise ApiError(404, "INVITE_NOT_FOUND", "这条专属链接不存在")
            used = conn.execute("SELECT COUNT(*) AS c FROM accounts WHERE invite_code=?", (code,)).fetchone()["c"]
            wish_count = conn.execute("SELECT COUNT(*) AS c FROM wishes WHERE invite_code=?", (code,)).fetchone()["c"]
            if used > 0 or wish_count > 0:
                raise ApiError(409, "INVITE_IN_USE", "已经有好友打开过这条链接了，不能删除，只能停用")
            conn.execute("DELETE FROM invites WHERE code=?", (code,))
            self._send_json(200, {"ok": True})
        finally:
            conn.close()


# ---------------------------------------------------------------------------
# 静态页面 & 错误页
# ---------------------------------------------------------------------------
MIME_OVERRIDES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
    ".txt": "text/plain; charset=utf-8",
}


def guess_mime(path: Path) -> str:
    return MIME_OVERRIDES.get(path.suffix.lower()) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"


def _page_shell(title: str, body: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<style>
  :root {{ color-scheme: dark; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    font-family: "LXGW WenKai", "KaiTi", "STKaiti", "Songti SC", serif;
    background: radial-gradient(1200px 700px at 70% 0%, #2b3a7a 0%, #14224a 45%, #081226 100%); color: #fff7e8; }}
  .card {{ width: min(560px, 100%); background: #fff6e6; color: #1c2a4a; border-radius: 28px; padding: 34px 30px 30px;
    box-shadow: 0 10px 0 rgba(6, 14, 34, .45), 0 30px 80px rgba(0, 0, 0, .45); position: relative; }}
  .stamp {{ width: 68px; height: 68px; border-radius: 50%; background: #e64a3f; color: #ffe6ad; display: grid; place-items: center;
    font-size: 30px; margin-bottom: 18px; box-shadow: 0 4px 0 #a92a25; }}
  h1 {{ margin: 0 0 12px; font-size: 28px; letter-spacing: 1px; color: #16264a; }}
  p {{ margin: 8px 0; line-height: 1.8; font-size: 15px; color: #3c4a68; }}
  code {{ background: #f2e2c4; padding: 2px 8px; border-radius: 8px; font-family: ui-monospace, Consolas, monospace; font-size: 13px; color: #8a2c24; }}
  .tip {{ margin-top: 18px; padding: 14px 16px; border-radius: 16px; background: #fdf0d6; border: 1.5px dashed #e3bd7a; }}
  a.btn {{ display: inline-block; margin-top: 20px; background: #1c2a4a; color: #ffe6ad; text-decoration: none; padding: 12px 22px;
    border-radius: 999px; font-weight: 700; letter-spacing: 1px; }}
  .ip {{ color: #a2402f; font-weight: 700; }}
</style>
</head>
<body>
<main class="card">
  <div class="stamp">✦</div>
  {body}
</main>
</body>
</html>"""


def build_forbidden_page(ip: ipaddress._BaseAddress) -> str:
    lan_ips = detect_lan_ipv4s()
    examples = "".join(
        f'<p>· 局域网后台：<code>http://{html.escape(ipv4)}:{PORT}/admin</code></p>' for ipv4 in lan_ips[:3]
    ) or f'<p>· 请把地址里的主机名换成本机的局域网 IPv4（形如 <code>http://192.168.x.x:{PORT}/admin</code>）</p>'
    if ip.is_loopback:
        why = "你正在通过本机回环地址访问后台，而 <code>127.0.0.1</code> / <code>::1</code> 被明确禁止进入后台。"
    elif isinstance(ip, ipaddress.IPv6Address):
        why = "你正在通过 IPv6 地址访问后台，而后台只对局域网 IPv4 开放。"
    else:
        why = "你当前的来源地址不在局域网 IPv4 网段内，后台已拒绝访问。"
    body = f"""
  <h1>这里是祝福树的后台</h1>
  <p>当前来源：<span class="ip">{html.escape(str(ip))}</span></p>
  <p>{why}</p>
  <div class="tip">
    <p><strong>想进后台，请改用局域网 IPv4 地址：</strong></p>
    {examples}
    <p style="font-size:13px;color:#7a6a55">分享页不受影响，任何人都可以通过 IPv4 / IPv6 打开 <code>/</code> 挂祝福。</p>
  </div>
  <a class="btn" href="/">去祝福树看看 →</a>
"""
    return _page_shell("后台仅限局域网 IPv4 访问 · 新年祝福树", body)


def build_simple_page(title: str, message: str, back_href: str) -> str:
    body = f"""
  <h1>{html.escape(title)}</h1>
  <p>{html.escape(message)}</p>
  <a class="btn" href="{html.escape(back_href)}">回到祝福树 →</a>
"""
    return _page_shell(title + " · 新年祝福树", body)


# ---------------------------------------------------------------------------
# 双栈服务器
# ---------------------------------------------------------------------------
class IPv6DualStackServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    address_family = socket.AF_INET6
    request_queue_size = 128

    def server_bind(self) -> None:
        try:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        except OSError:
            pass
        socketserver.TCPServer.server_bind(self)
        self.server_name = "wish-tree"
        self.server_port = self.server_address[1]


class IPv4Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    address_family = socket.AF_INET
    request_queue_size = 128

    def server_bind(self) -> None:
        socketserver.TCPServer.server_bind(self)
        self.server_name = "wish-tree"
        self.server_port = self.server_address[1]


def make_server() -> ThreadingHTTPServer:
    if HOST in ("::", "[::]", "::0"):
        try:
            return IPv6DualStackServer(("::", PORT), WishHandler)
        except OSError as exc:
            log(f"IPv6 双栈监听失败（{exc}），退回到仅 IPv4 0.0.0.0:{PORT}。")
            return IPv4Server(("0.0.0.0", PORT), WishHandler)
    if HOST in ("0.0.0.0", "*"):
        return IPv4Server(("0.0.0.0", PORT), WishHandler)
    # 明确指定了某个地址
    try:
        ip = ipaddress.ip_address(HOST.strip("[]"))
    except ValueError:
        raise SystemExit(f"WISH_HOST 不是合法的监听地址：{HOST!r}")
    if ip.version == 6:
        class _V6Only(IPv6DualStackServer):
            def server_bind(self) -> None:
                try:
                    self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
                except OSError:
                    pass
                socketserver.TCPServer.server_bind(self)
                self.server_name = "wish-tree"
                self.server_port = self.server_address[1]
        return _V6Only((HOST.strip("[]"), PORT), WishHandler)
    return IPv4Server((HOST, PORT), WishHandler)


def print_banner() -> None:
    lan_ips = detect_lan_ipv4s()
    line = "─" * 62
    print("\n" + line)
    print("  ✦ 新年祝福树已启动 · Wish Tree")
    print(line)
    print(f"  监听地址 : {HOST}:{PORT}（IPv4 / IPv6 双栈）")
    print(f"  解封时间 : {REVEAL_AT.astimezone(TZ_CN).strftime('%Y-%m-%d %H:%M:%S %z')}")
    print(f"  数据目录 : {DATA_DIR}")
    print("  分享页   :")
    print(f"    · 本机测试   http://127.0.0.1:{PORT}/")
    for ip in lan_ips[:3]:
        print(f"    · 局域网     http://{ip}:{PORT}/")
    print(f"    · IPv6       http://[::1]:{PORT}/  （公网 IPv6 换成你的地址）")
    print("  后台（仅局域网 IPv4 可访问，127.0.0.1 被禁止）：")
    for ip in lan_ips[:3]:
        print(f"    · 后台       http://{ip}:{PORT}/admin")
    if ADMIN_GENERATED_PASSWORD:
        print("  后台口令 : 首次启动已随机生成：")
        print(f"    → {ADMIN_GENERATED_PASSWORD}")
        print(f"    → 同时保存在 {ADMIN_PASSWORD_FILE}")
        print("    （登录后请妥善保管；也可以用环境变量 ADMIN_PASSWORD 重新指定）")
    else:
        print("  后台口令 : 使用已有配置 / ADMIN_PASSWORD 环境变量")
    print(line + "\n", flush=True)


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
            sys.stderr.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    server = make_server()
    print_banner()
    try:
        server.serve_forever(poll_interval=0.4)
    except KeyboardInterrupt:
        print("\n正在关闭祝福树……")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
