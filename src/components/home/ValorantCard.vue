<script setup lang="ts">
interface ValorantMatch {
  matchId: string;
  heroName: string;
  heroIcon: string;
  mapName: string;
  modeName: string;
  resultTitle: string;
  won: boolean | null;
  score: string;
  kda: string;
  acs: string;
  time: string;
}

interface ValorantCard {
  roleId: string;
  roleName: string;
  tierName: string;
  tierIcon: string;
  competitiveTier: number;
  rr: number | null;
  kda: string;
  winRate: string;
  headshotRate: string;
  acs: string;
  playTime: string;
  seasonName: string;
  recentMatches: ValorantMatch[];
  updatedAt: string;
  stale?: boolean;
}

const runtimeConfig = useRuntimeConfig();
const baseUrl = (runtimeConfig.public.BASE_URL as string) || 'https://api.lzyszds.cn';

const loading = ref(true);
const card = ref<ValorantCard | null>(null);

const thirdStat = computed(() => {
  if (card.value?.headshotRate && card.value.headshotRate !== '-') {
    return { value: card.value.headshotRate, label: '爆头率' };
  }
  return { value: card.value?.acs || '-', label: '场均评分' };
});

onMounted(async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${baseUrl}/api/valorant/card`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return;
    const json = await res.json();
    if (json?.code === 200 && json?.data) {
      card.value = json.data;
    }
  } catch {
    // 静默降级
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section
    class="val-card relative overflow-hidden rounded-2xl mt-3 shadow-sm border border-[#ff4655]/30 bg-gradient-to-br from-[#1a1f2b] via-[#131922] to-[#0f1923] text-white select-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-[#ff4655]/65"
  >
    <!-- 顶部无畏契约红饰条 -->
    <div
      class="h-0.5 w-full bg-gradient-to-r from-[#ff4655] via-[#ff6b78] to-transparent pointer-events-none"
    />

    <!-- 右上角装饰暗纹 -->
    <div
      class="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-[#ff4655]/10 blur-2xl pointer-events-none"
    />

    <!-- 加载骨架屏 -->
    <div v-if="loading" class="relative p-4 animate-pulse space-y-3">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-xl bg-slate-700/70 shrink-0" />
        <div class="flex-1 space-y-2">
          <div class="h-4 w-28 rounded bg-slate-700/70" />
          <div class="h-3 w-20 rounded bg-slate-700/50" />
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <div class="h-8 rounded-lg bg-slate-700/40" />
        <div class="h-8 rounded-lg bg-slate-700/40" />
        <div class="h-8 rounded-lg bg-slate-700/40" />
      </div>
    </div>

    <!-- 正常数据视图 -->
    <div v-else-if="card" class="relative p-4 space-y-3">
      <!-- 顶部：段位图标 + 角色名 + 段位 -->
      <div class="flex items-center gap-3">
        <div
          class="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden"
        >
          <img
            v-if="card.tierIcon"
            :src="card.tierIcon"
            :alt="card.tierName"
            class="w-10 h-10 object-contain"
          />
          <svg
            v-else
            class="w-7 h-7 text-[#ff4655]"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M2.2 4.5v6.4l7.6 9.6h4.9L2.2 4.5zm19.6 0L14.5 14h4.9l2.4-3.1V4.5z"
            />
          </svg>
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span class="font-semibold text-sm truncate" :title="card.roleName">
              {{ card.roleName }}
            </span>
            <span
              class="px-1.5 py-0.5 text-[10px] rounded bg-[#ff4655]/20 border border-[#ff4655]/40 text-[#ff8a94] shrink-0"
            >
              国服
            </span>
          </div>
          <div class="flex items-center gap-2 mt-0.5">
            <span class="text-xs font-medium text-amber-300 truncate">
              {{ card.tierName }}
            </span>
            <span
              v-if="card.rr !== null"
              class="text-[11px] font-mono text-slate-300/90"
            >
              {{ card.rr }} RR
            </span>
          </div>
        </div>

        <!-- Valorant 图标 -->
        <svg
          class="w-5 h-5 text-[#ff4655]/85 shrink-0"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M2.2 4.5v6.4l7.6 9.6h4.9L2.2 4.5zm19.6 0L14.5 14h4.9l2.4-3.1V4.5z" />
        </svg>
      </div>

      <!-- 赛季数据条 -->
      <div
        v-if="card.kda !== '-' || card.winRate !== '-' || thirdStat.value !== '-'"
        class="grid grid-cols-3 gap-1.5 text-center"
      >
        <div class="rounded-lg bg-white/5 border border-white/10 py-1.5 px-1">
          <div class="text-xs font-semibold font-mono text-white">{{ card.kda }}</div>
          <div class="text-[10px] text-slate-300/80">KDA</div>
        </div>
        <div class="rounded-lg bg-white/5 border border-white/10 py-1.5 px-1">
          <div class="text-xs font-semibold font-mono text-white">{{ card.winRate }}</div>
          <div class="text-[10px] text-slate-300/80">胜率</div>
        </div>
        <div class="rounded-lg bg-white/5 border border-white/10 py-1.5 px-1">
          <div class="text-xs font-semibold font-mono text-white">{{ thirdStat.value }}</div>
          <div class="text-[10px] text-slate-300/80">{{ thirdStat.label }}</div>
        </div>
      </div>

      <!-- 最近战绩 -->
      <div v-if="card.recentMatches.length" class="space-y-1.5">
        <div class="text-[10px] uppercase tracking-wider text-slate-400">最近战绩</div>
        <div
          v-for="m in card.recentMatches"
          :key="m.matchId || m.time"
          class="flex items-center gap-2 p-1.5 rounded-lg bg-white/5 border border-white/5"
        >
          <img
            v-if="m.heroIcon"
            :src="m.heroIcon"
            :alt="m.heroName"
            class="w-7 h-7 rounded-md object-cover shrink-0 bg-slate-800"
            loading="lazy"
          />
          <div class="min-w-0 flex-1">
            <div class="text-xs text-slate-100 truncate">
              {{ m.mapName || m.modeName }}
              <span v-if="m.heroName" class="text-[10px] text-slate-400 ml-1">{{ m.heroName }}</span>
            </div>
            <div class="text-[10px] font-mono text-slate-400">
              {{ m.kda }}<span v-if="m.score" class="ml-1.5">{{ m.score }}</span>
            </div>
          </div>
          <span
            class="px-1.5 py-0.5 text-[10px] rounded font-medium shrink-0"
            :class="
              m.won === true
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : m.won === false
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'bg-slate-500/20 text-slate-300 border border-slate-500/30'
            "
          >
            {{ m.won === true ? '胜' : m.won === false ? '负' : m.resultTitle || '平' }}
          </span>
        </div>
      </div>
    </div>

    <!-- 未授权降级视图 -->
    <div v-else class="relative p-4 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-sm font-semibold flex items-center gap-1.5">
          无畏契约
          <span class="px-1.5 py-0.5 text-[10px] rounded bg-[#ff4655]/20 text-[#ff8a94]">国服</span>
        </div>
        <div class="text-xs text-slate-400 mt-0.5">等待掌瓦扫码同步段位</div>
      </div>
      <svg class="w-6 h-6 text-[#ff4655]/80 shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2.2 4.5v6.4l7.6 9.6h4.9L2.2 4.5zm19.6 0L14.5 14h4.9l2.4-3.1V4.5z" />
      </svg>
    </div>
  </section>
</template>
