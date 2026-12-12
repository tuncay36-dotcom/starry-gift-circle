          {s.campaigns.map((task) => {
            const done = s.completedCampaignIds.includes(task.id);
            const left = timers[task.id] || 0;
            const ready = readyToClaim[task.id];
            return (
              <div key={task.id} className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                    <PlatformIcon platform={task.platform} />
                  </div>
                  <div>
                    <div className="font-bold">{task.title}</div>
                    <div className="text-xs text-amber-400">+{task.reward.toFixed(2)} Stars · {task.completedClicks}/{task.targetClicks} done</div>
                  </div>
                </div>
                {done ? (
                  <Button disabled className="w-full bg-white/10 text-slate-400"><Check className="mr-1.5 h-4 w-4" /> Completed</Button>
                ) : ready ? (
                  <Button onClick={() => handleClaimSmmTask(task)} className="w-full bg-emerald-400 font-bold text-slate-950">Claim +{task.reward.toFixed(2)} Stars</Button>
                ) : left > 0 ? (
                  <Button disabled className="w-full bg-white/10 text-cyan-300"><Clock3 className="mr-1.5 h-4 w-4 animate-spin" /> Wait {left}s...</Button>
                ) : (
                  <Button onClick={() => handleStartSmmTask(task)} variant="outline" className="w-full border-white/15 bg-white/5 text-white"><ExternalLink className="mr-1.5 h-4 w-4" /> Follow / Open</Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "withdraw" && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Available Balance</span>
            <span className="font-bold text-amber-400">{s.balance.toFixed(2)} Stars</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["usdt_ton", "usdt_trc20", "telegram_stars"] as const).map((m) => (
              <button key={m} onClick={() => setMethod(m)} className={`rounded-xl border py-2 text-xs font-bold ${method === m ? "border-cyan-400 bg-cyan-400/15 text-cyan-300" : "border-white/10 text-slate-400"}`}>
                {m === "usdt_ton" ? "USDT (TON)" : m === "usdt_trc20" ? "USDT (TRC20)" : "TG Stars"}
              </button>
            ))}
          </div>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white" />
          <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Wallet Address or @username" className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white" />
          <Button onClick={handleWithdraw} className="w-full bg-amber-400 font-bold text-slate-950">Request Withdrawal</Button>
        </div>
      )}
    </div>
  );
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
