import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CheckCircle2, ClipboardList, Copy, Crown, Eye, Gem, Heart, Home,
  Instagram, MessageCircle, Music2, RotateCw, Send, ShoppingBag,
  Sparkles, Store, Trophy, UserPlus, XCircle, Youtube, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import {
  addHistory, loadLocalState, saveLocalState, type LocalGameState,
} from "@/lib/local-engine";
import { RewardsHub, type RewardTab } from "./rewards-hub";

export type Screen = "play" | "wheel" | "rewards" | "store";

const WHEEL_PRIZES = [
  { label: "+0.10 Stars", stars: 0.1, xp: 0 },
  { label: "+50 XP", stars: 0, xp: 50 },
  { label: "+0.25 Stars", stars: 0.25, xp: 0 },
  { label: "+100 XP", stars: 0, xp: 100 },
  { label: "+0.50 Stars", stars: 0.5, xp: 0 },
  { label: "+200 XP", stars: 0, xp: 200 },
];

type PlatformKey = "instagram" | "tiktok" | "youtube" | "telegram";
type ServiceKey = "follower" | "like" | "view" | "comment";

interface SmmPackage {
  id: string;
  amount: string;
  unit: string;
  bonus?: string;
  price: number;
}

interface ManualOrder {
  id: string;
  platform: PlatformKey;
  packageTitle: string;
  target: string;
  price: number;
  status: "pending" | "approved" | "cancelled";
  createdAt: string;
}

const ORDERS_KEY = "gamelevel_manual_orders_v1";

const PLATFORMS: { key: PlatformKey; name: string }[] = [
  { key: "instagram", name: "Instagram" },
  { key: "tiktok", name: "TikTok" },
  { key: "youtube", name: "YouTube" },
  { key: "telegram", name: "Telegram" },
];

const SERVICES: { key: ServiceKey; label: string }[] = [
  { key: "follower", label: "Takipçi" },
  { key: "like", label: "Beğeni" },
  { key: "view", label: "İzlenme" },
  { key: "comment", label: "Yorum" },
];

const PACKAGES: Record<ServiceKey, SmmPackage[]> = {
  follower: [
    { id: "f100", amount: "100", unit: "Takipçi", price: 50 },
    { id: "f250", amount: "250", unit: "Takipçi", price: 75 },
    { id: "f500", amount: "500", unit: "Takipçi", price: 150 },
    { id: "f750", amount: "750", unit: "Takipçi", bonus: "+75 Hediye", price: 225 },
    { id: "f1k", amount: "1k", unit: "Takipçi", bonus: "+100 Hediye", price: 300 },
    { id: "f2.5k", amount: "2.5k", unit: "Takipçi", bonus: "+250 Hediye", price: 750 },
    { id: "f5k", amount: "5k", unit: "Takipçi", bonus: "+500 Hediye", price: 1500 },
    { id: "f7.5k", amount: "7.5k", unit: "Takipçi", bonus: "+750 Hediye", price: 2250 },
    { id: "f10k", amount: "10k", unit: "Takipçi", bonus: "+1k Hediye", price: 3000 },
    { id: "f15k", amount: "15k", unit: "Takipçi", bonus: "+1.5k Hediye", price: 4500 },
  ],
  like: [
    { id: "l100", amount: "100", unit: "Beğeni", price: 25 },
    { id: "l250", amount: "250", unit: "Beğeni", price: 50 },
    { id: "l500", amount: "500", unit: "Beğeni", bonus: "+50 Hediye", price: 90 },
    { id: "l1k", amount: "1k", unit: "Beğeni", bonus: "+100 Hediye", price: 160 },
    { id: "l2.5k", amount: "2.5k", unit: "Beğeni", bonus: "+250 Hediye", price: 350 },
    { id: "l5k", amount: "5k", unit: "Beğeni", bonus: "+500 Hediye", price: 650 },
  ],
  view: [
    { id: "v500", amount: "500", unit: "İzlenme", price: 20 },
    { id: "v1k", amount: "1k", unit: "İzlenme", price: 35 },
    { id: "v2.5k", amount: "2.5k", unit: "İzlenme", bonus: "+250 Hediye", price: 75 },
    { id: "v5k", amount: "5k", unit: "İzlenme", bonus: "+500 Hediye", price: 140 },
    { id: "v10k", amount: "10k", unit: "İzlenme", bonus: "+1k Hediye", price: 250 },
    { id: "v25k", amount: "25k", unit: "İzlenme", bonus: "+2.5k Hediye", price: 550 },
  ],
  comment: [
    { id: "c10", amount: "10", unit: "Yorum", price: 40 },
    { id: "c25", amount: "25", unit: "Yorum", price: 90 },
    { id: "c50", amount: "50", unit: "Yorum", bonus: "+5 Hediye", price: 170 },
    { id: "c100", amount: "100", unit: "Yorum", bonus: "+10 Hediye", price: 320 },
  ],
};

function loadOrders(): ManualOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ORDERS_KEY);
    return raw ? (JSON.parse(raw) as ManualOrder[]) : [];
  } catch {
    return [];
  }
}

function saveOrders(list: ManualOrder[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ORDERS_KEY, JSON.stringify(list));
}
export function GameApp({
  screen, rewardTab = "referrals",
}: {
  screen: Screen;
  rewardTab?: RewardTab;
}) {
  const [s, setS] = useState<LocalGameState>(() => loadLocalState());
  const [spinning, setSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState("");
  const [particles, setParticles] = useState<{ id: number; drift: number; value: number }[]>([]);
  const [storeTab, setStoreTab] = useState<"smm" | "orders" | "boosts">("smm");
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformKey>("instagram");
  const [selectedService, setSelectedService] = useState<ServiceKey>("follower");
  const [selectedPkg, setSelectedPkg] = useState<SmmPackage | null>(null);
  const [targetLink, setTargetLink] = useState("");
  const [orders, setOrders] = useState<ManualOrder[]>(() => loadOrders());
  const wheelRef = useRef<HTMLDivElement>(null);
  const rotation = useRef(0);
  const crystal = useRef<HTMLButtonElement>(null);
  const particleId = useRef(0);

  const refresh = () => { setS(loadLocalState()); };

  useEffect(() => {
    const wa = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void } } }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    setS(loadLocalState());
    setOrders(loadOrders());
  }, []);

  const mult = s.permanentBoost ? 3 : s.vip || s.boosted ? 2 : 1;

  function tap() {
    const next = loadLocalState();
    next.xp += mult;
    if (next.xp % 100 === 0) next.balance = Number((next.balance + 0.01).toFixed(2));
    saveLocalState(next);
    setS(next);
    crystal.current?.animate([{ transform: "scale(1)" }, { transform: "scale(.93)" }, { transform: "scale(1)" }], { duration: 180 });
    const id = ++particleId.current;
    const drift = Math.round(Math.random() * 80 - 40);
    setParticles((items) => [...items.slice(-6), { id, drift, value: mult }]);
    window.setTimeout(() => { setParticles((items) => items.filter((item) => item.id !== id)); }, 800);
  }

  function spin() {
    if (spinning) return;
    const current = loadLocalState();
    if (!current.freeSpin && current.paidSpins <= 0) { toast.error("No spins left! Get more in Store."); return; }
    setSpinning(true);
    setWheelResult("");
    const index = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const prize = WHEEL_PRIZES[index];
    const target = 360 - (index * 60 + 30);
    const nextDeg = rotation.current + 1440 + ((target - (rotation.current % 360) + 360) % 360);
    rotation.current = nextDeg;
    if (wheelRef.current) {
      wheelRef.current.style.transition = "transform 3s cubic-bezier(0.2, 0.8, 0.2, 1)";
      wheelRef.current.style.transform = `rotate(${nextDeg}deg)`;
    }
    window.setTimeout(() => {
      const updated = loadLocalState();
      if (updated.freeSpin) updated.freeSpin = false;
      else if (updated.paidSpins > 0) updated.paidSpins -= 1;
      if (prize.stars > 0) { updated.balance = Number((updated.balance + prize.stars).toFixed(2)); addHistory(updated, `Wheel: ${prize.label}`, prize.stars); }
      if (prize.xp > 0) updated.xp += prize.xp;
      saveLocalState(updated);
      setS(updated);
      setWheelResult(prize.label);
      setSpinning(false);
      toast.success(`You won ${prize.label}!`);
    }, 3100);
  }

  function buyItem(type: "vip" | "boost" | "spin", cost: number) {
    const current = loadLocalState();
    if (current.balance < cost) { toast.error(`Need ${cost} Stars!`); return; }
    current.balance = Number((current.balance - cost).toFixed(2));
    if (type === "vip") { current.vip = true; addHistory(current, "Activated VIP (2x)", -cost); toast.success("VIP 2x activated!"); }
    else if (type === "boost") { current.permanentBoost = true; addHistory(current, "Activated Permanent 3x", -cost); toast.success("Permanent 3x activated!"); }
    else { current.paidSpins += 1; addHistory(current, "Bought +1 Wheel Spin", -cost); toast.success("+1 Wheel Spin added!"); }
    saveLocalState(current);
    setS(current);
  }

  function handleSmmOrder() {
    if (!selectedPkg) return;
    if (!targetLink.trim()) { toast.error("Lütfen kullanıcı adı veya gönderi linki girin!"); return; }
    const current = loadLocalState();
    if (current.balance < selectedPkg.price) { toast.error(`Yetersiz bakiye! ${selectedPkg.price} Stars gerekiyor.`); return; }
    current.balance = Number((current.balance - selectedPkg.price).toFixed(2));
    const pkgTitle = `${selectedPkg.amount} ${selectedPkg.unit}${selectedPkg.bonus ? ` (${selectedPkg.bonus})` : ""}`;
    addHistory(current, `${selectedPlatform.toUpperCase()} ${pkgTitle}`, -selectedPkg.price);
    saveLocalState(current);
    setS(current);
    const newOrder: ManualOrder = {
      id: `ORD-${Date.now().toString().slice(-6)}`,
      platform: selectedPlatform,
      packageTitle: pkgTitle,
      target: targetLink.trim(),
      price: selectedPkg.price,
      status: "pending",
      createdAt: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
    };
    const nextOrders = [newOrder, ...orders];
    saveOrders(nextOrders);
    setOrders(nextOrders);
    toast.success("Sipariş alındı! Kontrol sekmesine eklendi.");
    setSelectedPkg(null);
    setTargetLink("");
    setStoreTab("orders");
  }

  function handleManualApprove(orderId: string) {
    const nextOrders = orders.map((o) => (o.id === orderId ? { ...o, status: "approved" as const } : o));
    saveOrders(nextOrders);
    setOrders(nextOrders);
    toast.success("Sipariş onaylandı!");
  }

  function handleManualCancel(order: ManualOrder) {
    if (order.status !== "pending") return;
    const nextOrders = orders.map((o) => (o.id === order.id ? { ...o, status: "cancelled" as const } : o));
    saveOrders(nextOrders);
    setOrders(nextOrders);
    const current = loadLocalState();
    current.balance = Number((current.balance + order.price).toFixed(2));
    addHistory(current, `İade: ${order.packageTitle}`, order.price);
    saveLocalState(current);
    setS(current);
    toast.info(`Sipariş iptal edildi, ${order.price} Stars iade edildi.`);
  }
  const levelProgress = s.xp % 1000;
  const totalSpins = (s.freeSpin ? 1 : 0) + s.paidSpins;

  return (
    <div className="min-h-screen bg-[#090d16] text-white">
      <Toaster position="top-center" />
      <div className="mx-auto max-w-md px-4 pt-4">
        <header className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400"><Gem className="h-5 w-5" /></div>
            <div>
              <div className="font-bold leading-tight">GameLevel</div>
              <div className="text-xs font-semibold text-amber-400">{s.balance.toFixed(2)} Stars</div>
            </div>
          </div>
          <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">Lvl {s.level} · {s.xp} XP</div>
        </header>

        {screen === "play" && (
          <div className="space-y-5 pb-24">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">⚡ SEASON 01 · NEON ARENA</div>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Tap. Charge. Level up.</h1>
              <p className="mt-1 text-sm text-slate-400">Build your streak and grow your Stars balance.</p>
            </div>
            <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-transparent p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-amber-400"><Crown className="h-4 w-4" /> Weekly VIP Pool</div>
                <span className="text-xs text-slate-400">Active</span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-white">{s.balance.toFixed(2)} Stars</div>
              <div className="mt-1 text-xs text-slate-400">Tap multiplier: <span className="font-semibold text-cyan-400">{mult}x XP</span></div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold"><span>Level {s.level}</span><span className="text-slate-400">{levelProgress} / 1,000 XP</span></div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500" style={{ width: `${(levelProgress / 1000) * 100}%` }} /></div>
            </div>
            <div className="relative flex justify-center py-6">
              <button ref={crystal} onClick={tap} className="relative flex h-44 w-44 items-center justify-center rounded-full border-2 border-cyan-400/40 bg-gradient-to-b from-cyan-500/20 to-slate-900 shadow-[0_0_50px_rgba(34,211,238,0.2)] active:scale-95">
                <Gem className="h-20 w-20 text-cyan-400" />
              </button>
              {particles.map((p) => (
                <span key={p.id} style={{ transform: `translateX(${p.drift}px)` }} className="pointer-events-none absolute top-4 animate-bounce text-lg font-extrabold text-cyan-300">+{p.value} XP</span>
              ))}
            </div>
          </div>
        )}

        {screen === "wheel" && (
          <div className="space-y-6 pb-24 text-center">
            <div><h2 className="text-2xl font-extrabold">Lucky Wheel</h2><p className="mt-1 text-xs text-slate-400">Spins available: {totalSpins} Spins</p></div>
            <div className="relative mx-auto flex h-56 w-56 items-center justify-center">
              <div className="absolute -top-2 z-10 h-0 w-0 border-x-8 border-t-12 border-x-transparent border-t-amber-400" />
              <div ref={wheelRef} className="flex h-52 w-52 items-center justify-center rounded-full border-4 border-amber-400/50 bg-gradient-to-tr from-cyan-500/20 via-purple-500/20 to-amber-500/20">
                <Sparkles className="h-12 w-12 text-amber-400" />
              </div>
            </div>
            {wheelResult && <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 py-2 text-sm font-bold text-amber-300">Last Prize: {wheelResult}</div>}
            <Button onClick={spin} disabled={spinning} className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-6 text-base font-bold text-slate-950">
              <RotateCw className={`mr-2 h-5 w-5 ${spinning ? "animate-spin" : ""}`} />{spinning ? "Spinning..." : "Spin Now"}
            </Button>
          </div>
        )}

        {screen === "rewards" && <RewardsHub state={s} refresh={refresh} initialTab={rewardTab} />}
        {screen === "store" && (
          <div className="space-y-4 pb-28">
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/5 p-1.5">
              <button onClick={() => setStoreTab("smm")} className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold ${storeTab === "smm" ? "bg-amber-400 text-slate-950" : "text-slate-400"}`}>
                <ShoppingBag className="h-3.5 w-3.5" /> Paketler
              </button>
              <button onClick={() => setStoreTab("orders")} className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold ${storeTab === "orders" ? "bg-emerald-400 text-slate-950" : "text-slate-400"}`}>
                <ClipboardList className="h-3.5 w-3.5" /> Kontrol ({orders.filter((o) => o.status === "pending").length})
              </button>
              <button onClick={() => setStoreTab("boosts")} className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold ${storeTab === "boosts" ? "bg-cyan-400 text-slate-950" : "text-slate-400"}`}>
                <Zap className="h-3.5 w-3.5" /> Boost
              </button>
            </div>

            {storeTab === "smm" && (
              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-2">
                  {PLATFORMS.map((p) => (
                    <button key={p.key} onClick={() => setSelectedPlatform(p.key)} className={`flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-xs font-bold ${selectedPlatform === p.key ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-white/10 bg-white/5 text-slate-400"}`}>
                      {p.key === "instagram" && <Instagram className="h-5 w-5 text-pink-400" />}
                      {p.key === "tiktok" && <Music2 className="h-5 w-5 text-cyan-400" />}
                      {p.key === "youtube" && <Youtube className="h-5 w-5 text-red-400" />}
                      {p.key === "telegram" && <Send className="h-5 w-5 text-sky-400" />}
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {SERVICES.map((srv) => (
                    <button key={srv.key} onClick={() => setSelectedService(srv.key)} className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${selectedService === srv.key ? "bg-amber-400 text-slate-950" : "border border-white/10 bg-white/5 text-slate-300"}`}>
                      {srv.key === "follower" && <UserPlus className="h-3.5 w-3.5" />}
                      {srv.key === "like" && <Heart className="h-3.5 w-3.5" />}
                      {srv.key === "view" && <Eye className="h-3.5 w-3.5" />}
                      {srv.key === "comment" && <MessageCircle className="h-3.5 w-3.5" />}
                      {srv.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  {PACKAGES[selectedService].map((pkg) => (
                    <button key={pkg.id} onClick={() => setSelectedPkg(pkg)} className="relative flex flex-col items-start justify-between rounded-2xl border border-white/10 bg-white/5 p-4 text-left hover:border-amber-400/50 active:scale-95">
                      {pkg.bonus && (
                        <span className="absolute -top-2.5 right-2.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                          {pkg.bonus}
                        </span>
                      )}
                      <div>
                        <div className="text-xl font-extrabold text-white">{pkg.amount}</div>
                        <div className="text-xs text-slate-400">{pkg.unit}</div>
                      </div>
                      <div className="mt-3 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-amber-400">{pkg.price} Stars</div>
                    </button>
                  ))}
                </div>

                {selectedPkg && (
                  <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 sm:items-center">
                    <div className="w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-[#111827] p-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold uppercase text-amber-400">{selectedPlatform.toUpperCase()} SİPARİŞİ</div>
                          <div className="text-lg font-extrabold">{selectedPkg.amount} {selectedPkg.unit}</div>
                        </div>
                        <div className="rounded-xl bg-amber-400/15 px-3 py-1.5 text-sm font-extrabold text-amber-400">{selectedPkg.price} Stars</div>
                      </div>
                      <input type="text" value={targetLink} onChange={(e) => setTargetLink(e.target.value)} placeholder="@kullaniciadi veya link..." className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-3 text-sm text-white" />
                      <div className="flex gap-2">
                        <Button onClick={() => { setSelectedPkg(null); setTargetLink(""); }} variant="outline" className="w-1/3 rounded-xl border-white/15 bg-transparent text-slate-300">İptal</Button>
                        <Button onClick={handleSmmOrder} className="w-2/3 rounded-xl bg-amber-400 font-extrabold text-slate-950">Sipariş Ver</Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {storeTab === "orders" && (
              <div className="space-y-3">
                {orders.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-xs text-slate-400">Henüz manuel onay bekleyen sipariş yok.</div>
                ) : (
                  orders.map((ord) => (
                    <div key={ord.id} className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-amber-400">{ord.platform} · {ord.id}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ord.status === "pending" ? "bg-amber-400/20 text-amber-300" : ord.status === "approved" ? "bg-emerald-400/20 text-emerald-300" : "bg-red-400/20 text-red-300"}`}>
                          {ord.status === "pending" ? "Onay Bekliyor" : ord.status === "approved" ? "Tamamlandı" : "İptal Edildi"}
                        </span>
                      </div>
                      <div className="text-sm font-bold">{ord.packageTitle} — {ord.price} Stars</div>
                      <div className="flex items-center justify-between rounded-xl bg-black/30 px-3 py-2 text-xs">
                        <span className="truncate text-slate-300">{ord.target}</span>
                        <button onClick={() => { navigator.clipboard?.writeText(ord.target); toast.success("Kopyalandı!"); }} className="ml-2 text-cyan-400"><Copy className="h-4 w-4" /></button>
                      </div>
                      {ord.status === "pending" && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Button onClick={() => handleManualApprove(ord.id)} className="bg-emerald-400 text-xs font-bold text-slate-950"><CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Onayla</Button>
                          <Button onClick={() => handleManualCancel(ord)} variant="outline" className="border-red-400/30 bg-red-500/10 text-xs font-bold text-red-300"><XCircle className="mr-1 h-3.5 w-3.5" /> İptal & İade</Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {storeTab === "boosts" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div><div className="font-bold">+1 Wheel Spin</div><div className="text-xs text-slate-400">Win up to 0.50 Stars</div></div>
                  <Button onClick={() => buyItem("spin", 0.2)} className="rounded-xl bg-amber-400 font-bold text-slate-950">0.20 Stars</Button>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div><div className="font-bold">VIP 2x Multiplier</div><div className="text-xs text-slate-400">2x XP on every tap</div></div>
                  <Button onClick={() => buyItem("vip", 2)} disabled={s.vip} className="rounded-xl bg-amber-400 font-bold text-slate-950">{s.vip ? "Active" : "2.00 Stars"}</Button>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div><div className="font-bold">Permanent 3x Boost</div><div className="text-xs text-slate-400">Maximum tap XP</div></div>
                  <Button onClick={() => buyItem("boost", 5)} disabled={s.permanentBoost} className="rounded-xl bg-amber-400 font-bold text-slate-950">{s.permanentBoost ? "Active" : "5.00 Stars"}</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#090d16]/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4 py-2 text-xs font-medium">
          <Link to="/" className={`flex flex-col items-center gap-1 py-1 ${screen === "play" ? "text-cyan-400" : "text-slate-400"}`}><Home className="h-5 w-5" />Home</Link>
          <Link to="/wheel" className={`flex flex-col items-center gap-1 py-1 ${screen === "wheel" ? "text-cyan-400" : "text-slate-400"}`}><RotateCw className="h-5 w-5" />Wheel</Link>
          <Link to="/rewards" search={{ tab: "referrals" }} className={`flex flex-col items-center gap-1 py-1 ${screen === "rewards" ? "text-cyan-400" : "text-slate-400"}`}><Trophy className="h-5 w-5" />Rewards</Link>
          <Link to="/store" className={`flex flex-col items-center gap-1 py-1 ${screen === "store" ? "text-cyan-400" : "text-slate-400"}`}><Store className="h-5 w-5" />Store</Link>
        </div>
      </nav>
    </div>
  );
}
