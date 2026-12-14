<script setup lang="ts">
interface SteamGame {
  name: string;
  appId: string;
  url: string;
  image: string;
  hoursOnRecord?: string;
  hours2Wk?: string;
}

interface SteamProfile {
  steamId: string;
  profileUrl: string;
  nickname: string;
  avatar: string;
  onlineState: 'online' | 'in-game' | 'offline' | string;
  stateMessage: string;
  inGameName?: string;
  level: number | null;
  memberSince: string;
  hoursPlayed2Wk: string;
  counts: {
    badges: number | null;
    games: number | null;
    screenshots: number | null;
    friends: number | null;
  };
  recentGames: SteamGame[];
}

const STEAM_ID = '76561198970922610';
const PROFILE_URL = `https://steamcommunity.com/profiles/${STEAM_ID}`;

const runtimeConfig = useRuntimeConfig();
const workerBase = (runtimeConfig.public.STEAM_CARD_URL as string) || 'https://steam.lzyszds.cn';

const loading = ref(true);
const profile = ref<SteamProfile | null>(null);

const statusMeta = computed(() => {
  const state = profile.value?.onlineState;
  if (state === 'in-game') {
    return {
      label: profile.value?.inGameName ? `正在玩 ${profile.value.inGameName}` : '游戏中',
      ringClass: 'ring-[#90ba3c]',
      dotClass: 'bg-[#90ba3c]',
      textClass: 'text-[#a3e635]',
      pulse: true,
    };
  }
  if (state === 'online') {
    return {
      label: '在线',
      ringClass: 'ring-[#57cbde]',
      dotClass: 'bg-[#57cbde]',
      textClass: 'text-[#67e8f9]',
      pulse: true,
    };
  }
  return {
    label: '离线',
    ringClass: 'ring-slate-400/50',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-300',
    pulse: false,
  };
});

const backdropImage = computed(() => profile.value?.recentGames?.[0]?.image || '');

const openProfile = () => {
  window.open(profile.value?.profileUrl || PROFILE_URL, '_blank', 'noopener,noreferrer');
};

onMounted(async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${workerBase}/?id=${STEAM_ID}`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return;
    const json = await res.json();
    if (json?.code === 200 && json?.data) {
      profile.value = json.data;
    }
  } catch {
    // 静默降级为简洁卡片，不影响首页展示
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section
    class="steam-card relative overflow-hidden rounded-2xl mt-3 shadow-sm border border-slate-700/60 bg-gradient-to-br from-[#1b2838] via-[#17212e] to-[#111827] text-white cursor-pointer select-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-sky-400/50"
    title="点击访问 Steam 个人主页"
    @click="openProfile"
  >
    <!-- 背景封面柔光 -->
    <div
      v-if="backdropImage"
      class="absolute inset-0 bg-cover bg-center opacity-20 blur-[2px] scale-105 pointer-events-none"
      :style="{ backgroundImage: `url(${backdropImage})` }"
    />
    <div
      class="absolute inset-0 bg-gradient-to-t from-[#0f172a]/95 via-[#17212e]/80 to-[#1b2838]/75 pointer-events-none"
    />

    <!-- 加载骨架屏 -->
    <div v-if="loading" class="relative p-4 animate-pulse space-y-3">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-slate-700/80 shrink-0" />
        <div class="flex-1 space-y-2">
          <div class="h-4 w-24 rounded bg-slate-700/80" />
          <div class="h-3 w-16 rounded bg-slate-700/60" />
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <div class="h-8 rounded-lg bg-slate-700/50" />
        <div class="h-8 rounded-lg bg-slate-700/50" />
        <div class="h-8 rounded-lg bg-slate-700/50" />
      </div>
    </div>

    <!-- 正常数据视图 -->
    <div v-else-if="profile" class="relative p-4 space-y-3">
      <!-- 顶部：头像 + 昵称 + 等级 + Steam 标志 -->
      <div class="flex items-center gap-3">
        <div class="relative shrink-0">
          <img
            v-if="profile.avatar"
            :src="profile.avatar"
            :alt="profile.nickname"
            class="w-12 h-12 rounded-xl object-cover ring-2"
            :class="statusMeta.ringClass"
          />
          <span
            class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#17212e]"
            :class="[statusMeta.dotClass, statusMeta.pulse ? 'animate-pulse' : '']"
          />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span class="font-semibold text-sm truncate">{{ profile.nickname }}</span>
            <span
              v-if="profile.level !== null"
              class="px-1.5 py-0.5 text-[10px] font-mono rounded-md bg-white/10 border border-white/15 text-sky-200 shrink-0"
            >
              Lv.{{ profile.level }}
            </span>
          </div>
          <p class="text-xs truncate mt-0.5" :class="statusMeta.textClass">
            {{ statusMeta.label }}
          </p>
        </div>

        <!-- Steam 图标 -->
        <svg
          class="w-6 h-6 text-white/70 shrink-0"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z"
          />
        </svg>
      </div>

      <!-- 数据统计条 -->
      <div
        v-if="
          profile.counts.games !== null ||
          profile.counts.badges !== null ||
          profile.counts.screenshots !== null
        "
        class="grid grid-cols-3 gap-1.5 text-center"
      >
        <div class="rounded-lg bg-white/5 border border-white/10 py-1.5 px-1">
          <div class="text-xs font-semibold font-mono text-white">
            {{ profile.counts.games ?? '-' }}
          </div>
          <div class="text-[10px] text-slate-300/80">游戏</div>
        </div>
        <div class="rounded-lg bg-white/5 border border-white/10 py-1.5 px-1">
          <div class="text-xs font-semibold font-mono text-white">
            {{ profile.counts.badges ?? '-' }}
          </div>
          <div class="text-[10px] text-slate-300/80">徽章</div>
        </div>
        <div class="rounded-lg bg-white/5 border border-white/10 py-1.5 px-1">
          <div class="text-xs font-semibold font-mono text-white">
            {{ profile.counts.screenshots ?? profile.counts.friends ?? '-' }}
          </div>
          <div class="text-[10px] text-slate-300/80">
            {{ profile.counts.screenshots !== null ? '截图' : '好友' }}
          </div>
        </div>
      </div>

      <!-- 最近游玩 -->
      <div v-if="profile.recentGames.length" class="space-y-1.5">
        <div class="text-[10px] uppercase tracking-wider text-slate-400">最近游玩</div>
        <a
          v-for="game in profile.recentGames"
          :key="game.appId || game.name"
          :href="game.url || PROFILE_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-center gap-2 p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 transition-colors"
          @click.stop
        >
          <img
            v-if="game.image"
            :src="game.image"
            :alt="game.name"
            class="w-12 h-5 rounded object-cover shrink-0 bg-slate-800"
            loading="lazy"
          />
          <span class="text-xs text-slate-100 truncate flex-1">{{ game.name }}</span>
          <span
            v-if="game.hoursOnRecord"
            class="text-[10px] font-mono text-sky-300/90 shrink-0"
          >
            {{ game.hoursOnRecord }}h
          </span>
        </a>
      </div>
    </div>

    <!-- 降级视图（Worker 尚未部署或请求超时时） -->
    <div v-else class="relative p-4 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-sm font-semibold">Steam · lzyszds</div>
        <div class="text-xs text-slate-300 mt-0.5">点击查看 Steam 个人主页</div>
      </div>
      <svg class="w-7 h-7 text-white/75 shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path
          d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"
        />
      </svg>
    </div>
  </section>
</template>
