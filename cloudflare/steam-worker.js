const DEFAULT_STEAM_ID = '76561198970922610';
const ALLOWED_IMAGE_HOSTS = new Set([
  'avatars.fastly.steamstatic.com',
  'shared.fastly.steamstatic.com',
  'avatars.akamai.steamstatic.com',
  'shared.akamai.steamstatic.com',
  'cdn.cloudflare.steamstatic.com',
  'steamcdn-a.akamaihd.net',
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function extractXmlTag(xml, tag) {
  const re = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i');
  const m = xml.match(re);
  return m ? m[1].trim() : '';
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseXmlProfile(xml) {
  const steamId = extractXmlTag(xml, 'steamID64');
  const nickname = decodeHtmlEntities(extractXmlTag(xml, 'steamID'));
  const onlineState = extractXmlTag(xml, 'onlineState') || 'offline';
  const stateMessage = decodeHtmlEntities(
    extractXmlTag(xml, 'stateMessage').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  );
  const avatar = extractXmlTag(xml, 'avatarFull') || extractXmlTag(xml, 'avatarMedium');
  const memberSince = extractXmlTag(xml, 'memberSince');
  const hoursPlayed2Wk = extractXmlTag(xml, 'hoursPlayed2Wk') || '0.0';

  let inGameName = '';
  const inGameBlock = xml.match(/<inGameInfo>([\s\S]*?)<\/inGameInfo>/i);
  if (inGameBlock) {
    inGameName = decodeHtmlEntities(extractXmlTag(inGameBlock[1], 'gameName'));
  }

  const mostPlayedGames = [];
  const gameMatches = xml.matchAll(/<mostPlayedGame>([\s\S]*?)<\/mostPlayedGame>/gi);
  for (const match of gameMatches) {
    const block = match[1];
    const name = decodeHtmlEntities(extractXmlTag(block, 'gameName'));
    const url = extractXmlTag(block, 'gameLink');
    const appIdMatch = url.match(/\/app\/(\d+)/);
    const appId = appIdMatch ? appIdMatch[1] : extractXmlTag(block, 'statsName');
    const image =
      extractXmlTag(block, 'gameLogo') ||
      extractXmlTag(block, 'gameIcon') ||
      (appId ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/capsule_184x69.jpg` : '');
    const hours2Wk = extractXmlTag(block, 'hoursPlayed') || '0';
    const hoursOnRecord = extractXmlTag(block, 'hoursOnRecord') || '0';
    if (name) {
      mostPlayedGames.push({ name, appId, url, image, hours2Wk, hoursOnRecord });
    }
  }

  return {
    steamId,
    nickname,
    onlineState,
    stateMessage,
    inGameName,
    avatar,
    memberSince,
    hoursPlayed2Wk,
    mostPlayedGames,
  };
}

function parseHtmlExtras(html) {
  const levelMatch = html.match(/persona_level[\s\S]*?friendPlayerLevelNum">(\d+)</i);
  const level = levelMatch ? Number(levelMatch[1]) : null;

  const extractCount = (pathSegment) => {
    const re = new RegExp(
      `href="[^"]*/${pathSegment}[^"]*"[\\s\\S]{0,400}?profile_count_link_total">\\s*([\\d,]+)\\s*<`,
      'i'
    );
    const m = html.match(re);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  };

  const counts = {
    badges: extractCount('badges'),
    games: extractCount('games'),
    screenshots: extractCount('screenshots'),
    friends: extractCount('friends'),
  };

  const recentGames = [];
  const recentBlocks = html.matchAll(
    /<div class="recent_game">([\s\S]*?)<div class="game_info_stats/gi
  );
  for (const match of recentBlocks) {
    const block = match[1];
    const appMatch = block.match(/steamcommunity\.com\/app\/(\d+)/i);
    const nameMatch = block.match(/<div class="game_name"><a[^>]*>([\s\S]*?)<\/a>/i);
    const imgMatch = block.match(/<img class="game_capsule"[^>]*src="([^"]+)"/i);
    const hoursMatch = block.match(/game_info_details">\s*([\d.,]+)\s*(?:hrs|小时)/i);

    const appId = appMatch ? appMatch[1] : '';
    const name = nameMatch ? decodeHtmlEntities(nameMatch[1].trim()) : '';
    const image =
      (imgMatch ? imgMatch[1] : '') ||
      (appId ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/capsule_184x69.jpg` : '');
    const hoursOnRecord = hoursMatch ? hoursMatch[1].replace(/,/g, '') : '';

    if (name) {
      recentGames.push({
        name,
        appId,
        url: appId ? `https://steamcommunity.com/app/${appId}` : '',
        image,
        hoursOnRecord,
      });
    }
  }

  return { level, counts, recentGames };
}

function toProxyImg(origin, rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    if (ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      return `${origin}/img?url=${encodeURIComponent(rawUrl)}`;
    }
  } catch {
    return rawUrl;
  }
  return rawUrl;
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const reqUrl = new URL(request.url);

    // 图片反代：/img?url=https://avatars.fastly.steamstatic.com/...
    if (reqUrl.pathname === '/img') {
      const target = reqUrl.searchParams.get('url');
      if (!target) {
        return new Response('Missing url', { status: 400, headers: CORS_HEADERS });
      }
      try {
        const parsed = new URL(target);
        if (!ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
          return new Response('Host not allowed', { status: 403, headers: CORS_HEADERS });
        }
        const imgRes = await fetch(target, {
          cf: { cacheTtl: 86400, cacheEverything: true },
        });
        const headers = new Headers(imgRes.headers);
        headers.set('Access-Control-Allow-Origin', '*');
        headers.set('Cache-Control', 'public, max-age=86400');
        return new Response(imgRes.body, { status: imgRes.status, headers });
      } catch {
        return new Response('Invalid url', { status: 400, headers: CORS_HEADERS });
      }
    }

    const steamId = (reqUrl.searchParams.get('id') || DEFAULT_STEAM_ID).replace(/\D/g, '');
    if (!steamId || steamId.length < 15) {
      return new Response(JSON.stringify({ code: 400, msg: 'Invalid steamId' }), {
        status: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    try {
      const fetchHeaders = {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      };

      const [xmlRes, htmlRes] = await Promise.all([
        fetch(`https://steamcommunity.com/profiles/${steamId}/?xml=1`, {
          headers: fetchHeaders,
          cf: { cacheTtl: 300, cacheEverything: true },
        }),
        fetch(`https://steamcommunity.com/profiles/${steamId}/`, {
          headers: fetchHeaders,
          cf: { cacheTtl: 300, cacheEverything: true },
        }),
      ]);

      if (!xmlRes.ok) {
        return new Response(
          JSON.stringify({ code: 502, msg: `Steam XML HTTP ${xmlRes.status}` }),
          {
            status: 502,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
          }
        );
      }

      const [xmlText, htmlText] = await Promise.all([
        xmlRes.text(),
        htmlRes.ok ? htmlRes.text() : Promise.resolve(''),
      ]);

      const xmlData = parseXmlProfile(xmlText);
      const htmlData = htmlText ? parseHtmlExtras(htmlText) : { level: null, counts: {}, recentGames: [] };

      const origin = reqUrl.origin;
      const mergedGames = (htmlData.recentGames.length ? htmlData.recentGames : xmlData.mostPlayedGames)
        .slice(0, 3)
        .map((g) => ({
          ...g,
          image: toProxyImg(origin, g.image),
        }));

      const payload = {
        code: 200,
        data: {
          steamId: xmlData.steamId || steamId,
          profileUrl: `https://steamcommunity.com/profiles/${steamId}`,
          nickname: xmlData.nickname || 'Steam Player',
          avatar: toProxyImg(origin, xmlData.avatar),
          onlineState: xmlData.onlineState,
          stateMessage: xmlData.stateMessage,
          inGameName: xmlData.inGameName,
          level: htmlData.level,
          memberSince: xmlData.memberSince,
          hoursPlayed2Wk: xmlData.hoursPlayed2Wk,
          counts: htmlData.counts,
          recentGames: mergedGames,
          updatedAt: new Date().toISOString(),
        },
      };

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ code: 500, msg: err?.message || 'Failed to fetch Steam profile' }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
        }
      );
    }
  },
};
