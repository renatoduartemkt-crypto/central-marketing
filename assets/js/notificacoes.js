/*
 * Notificações (sininho no topo de todas as páginas).
 * Junta, para quem está logado:
 *  - tarefas e subtarefas vencidas e a vencer (próximos 3 dias), em que a pessoa é responsável;
 *  - as tarefas rápidas da "Minha agenda diária" (só as da própria pessoa) atrasadas e a vencer;
 *  - para administradores: tudo o que está atrasado com o resto da equipe (tarefas, subtarefas e ações de campanha);
 *  - ações das Campanhas integradas vencidas e a vencer, em que a pessoa é responsável;
 *  - comentários novos de outras pessoas nas tarefas em que ela está envolvida (responsável, criou ou tem subtarefa);
 *  - aprovações: para administradores, o que está aguardando aprovação; para quem pediu, o que foi aprovado ou recusado.
 * Janela "Demandas em atraso": aparece na primeira página aberta do dia e de novo na primeira depois das 16h (por pessoa,
 * guardado neste navegador), só se houver tarefa ou subtarefa da pessoa vencida ou vencendo hoje. Projetos primeiro.
 * "Lido" fica guardado neste navegador (horário da última vez que a pessoa abriu o sininho).
 * Carregado pelo layout.js depois que o menu é montado: Notificacoes.iniciar(usuario, elementoDoBotao).
 */
(function(){
  const TZ = "America/Campo_Grande", DIAS_AVISO = 3, DIAS_HIST = 14, MAX = 8;
  const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const difDias = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  const fd = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "";
  const fdt = s => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }); };
  const url = h => window.Nav ? Nav.url(h) : h;
  const curto = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  function el(tag, attrs, ...kids){
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }

  let me = null, btn = null, painel = null, users = [], dadosOk = false;
  const D = { tarefas: [], agenda_rotinas: [], aprov: [] };
  const KV = () => "central-mkt:notif-visto:" + (me && me.email || "");
  const visto = () => { try { return localStorage.getItem(KV()) || ""; } catch (_) { return ""; } };
  const marcarVisto = () => { try { localStorage.setItem(KV(), new Date().toISOString()); } catch (_) {} };
  const nome = e => { const u = users.find(x => x.email === e); return u ? (u.nome || u.email) : (e || "alguém"); };
  const admin = () => window.Auth && Auth.isAdmin && Auth.isAdmin();

  // texto do prazo: "venceu há 2 dias", "vence hoje", "vence amanhã", "vence em 3 dias"
  function prazo(d){
    const n = difDias(hoje(), d);
    if (n < 0) return n === -1 ? "atrasada desde ontem" : `atrasada há ${-n} dias`;
    return n === 0 ? "vence hoje" : n === 1 ? "vence amanhã" : `vence em ${n} dias`;
  }

  /* ---------- monta a lista ---------- */
  function lista(){
    const h = hoje(), lim = somaDias(h, DIAS_AVISO), desde = new Date(Date.now() - DIAS_HIST * 864e5).toISOString(), v = visto(), eu = me.email;
    const prazos = [], coments = [], aprov = [], equipe = [];
    const quem = L => (L || []).filter(Boolean).map(nome).join(", ");
    // atrasado com outra pessoa: só os administradores veem (para cobrar)
    const addEquipe = (data, titulo, sub, resp, href) => { if (!admin() || !data || data >= h) return; equipe.push({ tipo: "vencida", data, titulo, sub: [resp ? resp : "sem responsável", sub, prazo(data)].filter(Boolean).join(" · "), href }); };
    const addPrazo = (data, titulo, sub, href) => { if (!data || data > lim) return; prazos.push({ tipo: data < h ? "vencida" : "avencer", data, titulo, sub: [sub, prazo(data)].filter(Boolean).join(" · "), href }); };

    // tarefas
    D.tarefas.forEach(t => {
      if (t.fase === "realizado") return;
      const href = url("tarefas.html?t=" + encodeURIComponent(t.id));
      const R = t.responsaveis || [];
      // tarefas que vêm de Campanhas e projetos levam o nome do projeto
      const rot = t.projeto ? (t.projeto.tipo === "campanha" ? "Campanha " : "Projeto ") + curto(t.projeto.nome || "", 40) : "Tarefa";
      if (R.includes(eu) && t.entrega) addPrazo(t.entrega, t.titulo || "Tarefa", rot, href);
      const outros = R.filter(e => e !== eu);
      if (t.entrega && !R.includes(eu)) addEquipe(t.entrega, t.titulo || "Tarefa", rot, quem(outros), href);
      // para o dono da Central: datas de tarefas de projeto mudadas pela equipe, com o motivo
      if (t.projeto && window.Central && Central.ehDono && Central.ehDono(me)) (t.historico || []).forEach(h => {
        if (!h.motivo || h.por === eu || !h.em || h.em < desde) return;
        coments.push({ tipo: "comentario", em: h.em, novo: !v || h.em > v, titulo: `${nome(h.por)} mudou a entrega de “${curto(t.titulo || "Tarefa", 50)}” para ${String(h.para || "").split("-").reverse().slice(0, 2).join("/")}`, sub: "Motivo: " + curto(h.motivo, 90), href });
      });
      (t.subtarefas || []).forEach(s => { if (s.feito || !s.data) return;
        if (s.resp === eu) addPrazo(s.data, s.texto || "Subtarefa", "Subtarefa de " + curto(t.titulo || "tarefa", 40), href);
        else addEquipe(s.data, s.texto || "Subtarefa", "Subtarefa de " + curto(t.titulo || "tarefa", 40), s.resp ? nome(s.resp) : "", href); });
      const envolvido = (t.responsaveis || []).includes(eu) || t.criadoPor === eu || (t.subtarefas || []).some(s => s.resp === eu);
      if (envolvido) (t.comentarios || []).forEach(c => {
        if (c.autor === eu || !c.em || c.em < desde) return;
        coments.push({ tipo: "comentario", em: c.em, novo: !v || c.em > v, titulo: `${nome(c.autor)} comentou em “${curto(t.titulo || "Tarefa", 50)}”`, sub: curto(c.texto, 90), href });
      });
    });
    // tarefas rápidas da agenda (o servidor só entrega o registro da própria pessoa)
    D.agenda_rotinas.filter(r => r.id === (window.Auth && Auth.docId ? Auth.docId(eu) : eu) || r.dono === eu).forEach(r => (r.itens || []).forEach(i => {
      if (i.tipo === "diaria" || i.feito) return;
      addPrazo(i.dia || h, i.texto || "Tarefa rápida", "Tarefa rápida da agenda", url("agenda.html"));
    }));
    // aprovações
    D.aprov.forEach(i => {
      const desc = curto([i.descricao, i.fornecedor, i.refNome].filter(Boolean).join(" · ") || "Lançamento", 80);
      const valor = (+i.valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      if (i.status === "pendente" && admin()) aprov.push({ tipo: "pendente", valor: +i.valor || 0, em: i.raw && (i.raw.criadoEm || i.raw.atualizadoEm) || "", novo: true, titulo: "Aguardando sua aprovação: " + valor, sub: desc, href: url("aprovacoes.html") });
      else if ((i.status === "aprovado" || i.status === "recusado" || i.status === "alteracao") && i.solicitadoPor === eu && i.aprovadoPor !== eu && i.aprovadoEm && i.aprovadoEm >= desde)
        aprov.push({ tipo: i.status, em: i.aprovadoEm, novo: !v || i.aprovadoEm > v, titulo: `${i.status === "aprovado" ? "Aprovado" : i.status === "alteracao" ? "Alteração pedida" : "Recusado"} por ${nome(i.aprovadoPor)}: ${valor}`, sub: desc + (i.status !== "aprovado" && i.motivoRecusa ? ` · ${i.status === "alteracao" ? "mudar" : "motivo"}: ${curto(i.motivoRecusa, 60)}` : ""),
          href: url(i.src === "producao" ? "producao.html" : i.src === "eventos" || i.src === "aditivo" ? "eventos.html" : "metas.html") });
    });
    prazos.sort((a, b) => a.data.localeCompare(b.data));
    coments.sort((a, b) => b.em.localeCompare(a.em));
    aprov.sort((a, b) => (a.tipo === "pendente" ? 0 : 1) - (b.tipo === "pendente" ? 0 : 1) || String(b.em).localeCompare(String(a.em)));
    equipe.sort((a, b) => a.data.localeCompare(b.data));
    // o que já foi visto (comentários e decisões) fica separado, recolhido no fim, e não entra no número do sininho
    const ativo = x => x.novo || x.tipo === "pendente";
    const vistos = coments.concat(aprov).filter(x => !ativo(x)).sort((a, b) => String(b.em).localeCompare(String(a.em)));
    return { vencidas: prazos.filter(x => x.tipo === "vencida"), avencer: prazos.filter(x => x.tipo === "avencer"), coments: coments.filter(ativo), aprov: aprov.filter(ativo), equipe, vistos };
  }
  // o número no sininho = a soma das seções da lista (o que foi visto fica fora das duas contas)
  const conta = L => L.vencidas.length + L.avencer.length + L.coments.length + L.aprov.length + L.equipe.length;

  /* ---------- desenho ---------- */
  function atualizaBotao(){
    if (!btn) return; const L = lista(), n = conta(L);
    // o Painel ("Minhas pendências") usa a mesma lista do sininho: os números são sempre iguais
    try { document.dispatchEvent(new CustomEvent("notificacoes:lista", { detail: Object.assign({ hoje: hoje(), total: n, pronto: dadosOk }, L) })); } catch (_) {}
    const b = btn.querySelector(".nt-n"); b.textContent = n > 99 ? "99+" : String(n); b.hidden = !n;
    btn.classList.toggle("tem", n > 0); btn.classList.toggle("urg", L.vencidas.length > 0);
    btn.setAttribute("aria-label", n ? `Notificações: ${n} pendente${n === 1 ? "" : "s"}` : "Notificações: nada pendente");
    if (painel && !painel.hidden) desenha();
  }
  function desenha(){
    const L = lista(); painel.textContent = "";
    const resumo = [[L.vencidas.length, "atrasada", "atrasadas", "v"], [L.avencer.length, "a vencer", "a vencer", "a"], [L.coments.length, "comentário novo", "comentários novos", "c"], [L.aprov.length, "aprovação", "aprovações", "p"], [L.equipe.length, "atrasada da equipe", "atrasadas da equipe", "e"]]
      .filter(r => r[0]).map(([n, s, p, k]) => el("span", { class: "nt-chip k-" + k }, `${n} ${n === 1 ? s : p}`));
    painel.append(el("div", { class: "nt-hd" }, el("b", null, "Notificações"),
      el("button", { type: "button", class: "nt-x", "aria-label": "Fechar", onclick: fechar }, "×")),
      el("div", { class: "nt-res" }, resumo.length ? resumo : el("span", { class: "nt-ok" }, "Tudo em dia. Nenhuma pendência.")));
    const item = x => el("a", { class: "nt-it t-" + x.tipo + (x.novo ? " novo" : ""), href: x.href, target: Store.modo() === "gas" ? "_top" : null },
      el("i", { "aria-hidden": "true" }), el("span", { class: "nt-tx" }, el("b", null, x.titulo), el("small", null, x.sub, x.em ? (x.sub ? " · " : "") + fdt(x.em) : "")));
    const secao = (tit, arr, mais) => { if (!arr.length) return;
      painel.append(el("div", { class: "nt-sec" }, el("h4", null, tit, el("span", null, arr.length)), ...arr.slice(0, MAX).map(item),
        arr.length > MAX && mais ? el("a", { class: "nt-mais", href: url(mais), target: Store.modo() === "gas" ? "_top" : null }, `Ver todas (${arr.length})`) : null)); };
    secao("Atrasadas", L.vencidas, null);
    if (L.vencidas.length) painel.append(el("a", { class: "nt-mais", href: url("agenda.html?f=atrasadas"), target: Store.modo() === "gas" ? "_top" : null }, "Ver todas as minhas atrasadas ›"));
    secao(`A vencer (próximos ${DIAS_AVISO} dias)`, L.avencer, "tarefas.html");
    secao("Comentários", L.coments, "tarefas.html");
    secao("Aprovações", L.aprov, admin() ? "aprovacoes.html" : null);
    secao("Atrasadas da equipe", L.equipe, "tarefas.html");
    if (L.vistos.length) painel.append(el("details", { class: "nt-sec nt-vistos" },
      el("summary", null, `Já vistos (${L.vistos.length})`), ...L.vistos.slice(0, MAX).map(item)));
  }
  // no computador o painel abre ao lado do menu; no celular, logo abaixo da barra do topo
  function posiciona(){
    const r = btn.getBoundingClientRect(), W = Math.min(390, innerWidth - 20);
    painel.style.position = "fixed"; painel.style.width = W + "px"; painel.style.maxHeight = Math.min(innerHeight * 0.76, 640) + "px"; painel.style.overflowY = "auto";
    if (innerWidth > 900 && r.right + 12 + W <= innerWidth) { painel.style.left = (r.right + 12) + "px"; painel.style.top = Math.max(10, r.top) + "px"; painel.style.right = ""; }
    else { painel.style.left = ""; painel.style.right = "10px"; painel.style.top = (r.bottom + 8) + "px"; }
  }
  function abrir(){ desenha(); posiciona(); painel.hidden = false; btn.setAttribute("aria-expanded", "true"); marcarVisto(); }
  function fechar(){ if (!painel || painel.hidden) return; painel.hidden = true; btn.setAttribute("aria-expanded", "false"); atualizaBotao(); }

  /* ---------- dados ---------- */
  /* ---------- janela de demandas em atraso (manhã e depois das 16h) ---------- */
  const KJ = () => "central-mkt:janela-atraso:" + (me && me.email || "");
  const turno = () => { const h = +new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date()); return hoje() + (h >= 16 ? "-tarde" : "-manha"); };
  let janelaFeita = false;
  function demandasAtraso(){
    const h = hoje(), eu = me.email, L = [];
    D.tarefas.forEach(t => {
      if (t.fase === "realizado") return;
      const href = url("tarefas.html?t=" + encodeURIComponent(t.id)), pj = t.projeto ? (t.projeto.tipo === "campanha" ? "Campanha " : "Projeto ") + curto(t.projeto.nome || "", 40) : "";
      if ((t.responsaveis || []).includes(eu) && t.entrega && t.entrega <= h) L.push({ data: t.entrega, titulo: t.titulo || "Tarefa", pj, href });
      (t.subtarefas || []).forEach(x => { if (!x.feito && x.resp === eu && x.data && x.data <= h) L.push({ data: x.data, titulo: x.texto || "Subtarefa", pj: "Subtarefa de " + curto(t.titulo || "tarefa", 40), href, sub: true }); });
    });
    return L.sort((a, b) => (!!b.pj && !b.sub) - (!!a.pj && !a.sub) || a.data.localeCompare(b.data));
  }
  function janelaAtraso(){
    if (janelaFeita || !me) return; janelaFeita = true;
    let ultimo = ""; try { ultimo = localStorage.getItem(KJ()) || ""; } catch (_) {}
    const tn = turno(); if (ultimo === tn) return;
    const L = demandasAtraso(); if (!L.length) return;
    try { localStorage.setItem(KJ(), tn); } catch (_) {}
    mostrarJanela(L);
  }
  /* Cartão flutuante no canto inferior direito (no celular, rodapé de ponta a ponta): não escurece a página nem trava o uso.
     Cabeçalho em laranja/vermelho com sino animado, contadores grandes e botão X para fechar (também fecha com Esc). */
  function mostrarJanela(L){
    const velha = document.getElementById("nt-jan"); if (velha) velha.remove();
    if (!document.getElementById("nt-jcss")) { const st = document.createElement("style"); st.id = "nt-jcss";
      st.textContent =
        // width com !important: a regra do menu lateral (body.has-side > :not(#app-nav) { width:100% }) pega tudo que fica direto no body
        ".nt-jan{position:fixed;left:auto;right:20px;bottom:20px;z-index:60;width:min(410px,calc(100vw - 32px))!important;max-height:calc(100vh - 40px);display:flex;flex-direction:column;" +
          "background:var(--surface);color:var(--fg);border:2px solid var(--accent);border-radius:16px;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.35);" +
          "animation:ntEntra .45s cubic-bezier(.2,.9,.3,1.2),ntBrilho 1.6s ease-out .5s 3}" +
        ".nt-jh{position:relative;background:var(--grad);color:#fff;padding:14px 48px 14px 16px;display:flex;gap:12px;align-items:center}" +
        ".nt-jsino{flex:none;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);display:grid;place-items:center;animation:ntSino 1.2s ease-in-out .5s 3;transform-origin:50% 10%}" +
        ".nt-jh h2{margin:0;font-size:18px;line-height:1.2;color:#fff}.nt-jh p{margin:2px 0 0;font-size:13px;color:rgba(255,255,255,.92)}" +
        ".nt-jx{position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.18);color:#fff;font-size:20px;line-height:1;cursor:pointer;display:grid;place-items:center}" +
        ".nt-jx:hover{background:rgba(0,0,0,.32)}.nt-jx:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
        ".nt-jn{display:flex;gap:8px;padding:12px 14px 4px}.nt-jn div{flex:1;border-radius:10px;padding:8px 10px;display:flex;align-items:baseline;gap:6px}" +
        ".nt-jn b{font-size:24px;line-height:1}.nt-jn span{font-size:12.5px;font-weight:700}" +
        ".nt-jn .a{background:var(--bad-bg);color:var(--bad)}.nt-jn .h{background:var(--warn-bg);color:var(--warn)}" +
        ".nt-jl{display:flex;flex-direction:column;gap:6px;padding:8px 14px;overflow:auto}" +
        ".nt-jl a{display:flex;gap:10px;align-items:flex-start;text-decoration:none;color:var(--fg);border:1px solid var(--line);border-left:4px solid var(--bad);border-radius:10px;padding:8px 10px}" +
        ".nt-jl a.hj{border-left-color:var(--warn)}.nt-jl a:hover{border-color:var(--muted)}" +
        ".nt-jl b{font-size:14px;display:block;overflow-wrap:anywhere}.nt-jl small{font-size:12px;color:var(--muted)}" +
        ".nt-jd{flex:none;font-size:11.5px;font-weight:800;border-radius:6px;padding:3px 7px;background:var(--bad-bg);color:var(--bad);white-space:nowrap}.nt-jd.hj{background:var(--warn-bg);color:var(--warn)}" +
        ".nt-jpj{display:inline-block;font-size:11px;font-weight:700;border-radius:999px;padding:1px 7px;background:var(--info-bg);color:var(--info);margin-top:3px}" +
        ".nt-jmais{margin:0;padding:0 14px;font-size:12.5px;color:var(--muted)}" +
        ".nt-jf{padding:10px 14px 14px}.nt-jf a{display:block;text-align:center;background:var(--btn-primary);color:#fff;border-radius:10px;padding:11px 14px;font-weight:700;font-size:14.5px;text-decoration:none}" +
        ".nt-jf a:hover{background:var(--btn-primary-h)}" +
        "@keyframes ntEntra{from{opacity:0;transform:translateY(40px) scale(.96)}to{opacity:1;transform:none}}" +
        "@keyframes ntBrilho{0%{box-shadow:0 18px 48px rgba(0,0,0,.35),0 0 0 0 rgba(240,79,44,.55)}100%{box-shadow:0 18px 48px rgba(0,0,0,.35),0 0 0 16px rgba(240,79,44,0)}}" +
        "@keyframes ntSino{0%,100%{transform:rotate(0)}15%{transform:rotate(16deg)}30%{transform:rotate(-14deg)}45%{transform:rotate(10deg)}60%{transform:rotate(-6deg)}75%{transform:rotate(3deg)}}" +
        "@media (max-width:560px){.nt-jan{left:12px;right:12px;bottom:12px;width:auto!important;max-height:75vh}}" +
        "@media (prefers-reduced-motion:reduce){.nt-jan,.nt-jsino{animation:none}}" +
        "@media print{.nt-jan{display:none}}";
      document.head.append(st); }
    const h = hoje(), atr = L.filter(x => x.data < h).length, hj = L.length - atr;
    const fechar = () => { box.remove(); document.removeEventListener("keydown", esc); }, esc = e => { if (e.key === "Escape") fechar(); };
    const sino = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    sino.setAttribute("viewBox", "0 0 24 24"); sino.setAttribute("width", "22"); sino.setAttribute("height", "22"); sino.setAttribute("aria-hidden", "true");
    sino.innerHTML = '<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>';
    const box = el("section", { id: "nt-jan", class: "nt-jan", role: "dialog", "aria-modal": "false", "aria-labelledby": "nt-jt", "aria-live": "assertive" },
      el("div", { class: "nt-jh" },
        el("span", { class: "nt-jsino" }, sino),
        el("div", null, el("h2", { id: "nt-jt" }, atr ? "Você tem tarefas atrasadas" : "Tarefas que vencem hoje"),
          el("p", null, "As de projetos e campanhas vêm primeiro.")),
        el("button", { type: "button", class: "nt-jx", "aria-label": "Fechar aviso de tarefas", title: "Fechar", onclick: fechar }, "×")),
      el("div", { class: "nt-jn" },
        atr ? el("div", { class: "a" }, el("b", null, String(atr)), el("span", null, atr > 1 ? "atrasadas" : "atrasada")) : null,
        hj ? el("div", { class: "h" }, el("b", null, String(hj)), el("span", null, hj > 1 ? "vencem hoje" : "vence hoje")) : null),
      el("div", { class: "nt-jl" }, ...L.slice(0, 12).map(x => el("a", { href: x.href, class: x.data < h ? "" : "hj" },
        el("span", { class: "nt-jd" + (x.data < h ? "" : " hj") }, x.data < h ? prazo(x.data).replace("atrasada ", "") : "hoje"),
        el("span", null, el("b", null, curto(x.titulo, 110)), x.pj ? el("span", { class: x.sub ? "" : "nt-jpj" }, x.sub ? el("small", null, x.pj) : x.pj) : null)))),
      L.length > 12 ? el("p", { class: "nt-jmais" }, `E mais ${L.length - 12}. Veja todas em Tarefas.`) : null,
      el("div", { class: "nt-jf" }, el("a", { href: url("tarefas.html") }, "Ver em Tarefas")));
    document.body.append(box); document.addEventListener("keydown", esc);
  }
  // a janela também abre se a pessoa deixar a página aberta e passar das 16h
  setInterval(() => { if (me && D.tarefas.length) { janelaFeita = false; janelaAtraso(); } }, 10 * 60 * 1000);

  function assinar(nomeCol, fn){ try { Store.collection(nomeCol).onSnapshot(sn => { fn(sn.docs.map(d => Object.assign({ id: d.id }, d.data()))); atualizaBotao(); }, () => {}); } catch (_) {} }

  function iniciar(user, botao){
    if (!user || !botao || me) return;
    me = user; btn = botao;
    painel = el("div", { class: "nt-painel", id: "nt-painel", role: "dialog", "aria-label": "Notificações", hidden: true });
    document.body.append(painel);
    btn.setAttribute("aria-controls", "nt-painel"); btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", e => { e.stopPropagation(); painel.hidden ? abrir() : fechar(); });
    document.addEventListener("click", e => { if (!painel.hidden && !painel.contains(e.target) && !btn.contains(e.target)) fechar(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") fechar(); });
    // espera a página carregar o que é dela antes de pedir os dados do sininho
    setTimeout(() => {
      assinar("usuarios", L => users = L.map(u => Object.assign({ email: u.email || u.id }, u)));
      let jt = null;
      assinar("tarefas", L => { D.tarefas = L; dadosOk = true; if (!jt) jt = setTimeout(janelaAtraso, 2500); });
      assinar("agenda_rotinas", L => D.agenda_rotinas = L);
      if (window.Custos && Custos.watch) Custos.watch(st => { D.aprov = Custos.pendencias(st.raw); atualizaBotao(); }, ["custos", "eventos", "producao"]);
    }, 1200);
    // a data muda à meia-noite e o "vence hoje" precisa acompanhar
    setInterval(atualizaBotao, 5 * 60 * 1000);
    atualizaBotao();
  }
  // lista atual (para quem chega depois do primeiro aviso)
  const atual = () => me && btn ? Object.assign({ hoje: hoje(), total: conta(lista()), pronto: dadosOk }, lista()) : null;
  window.Notificacoes = { iniciar, atual };
})();
