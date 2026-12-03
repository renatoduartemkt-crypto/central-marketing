/*
 * Cabeçalho e menu comuns a todas as páginas.
 * Uso em cada página:  Central.boot("emails", user => { ...inicia a página... });
 */
(function(){
  const CFG = window.APP_CONFIG || {};
  // menu lateral agrupado (V2). "g" é o grupo; páginas sem grupo ficam no topo.
  const PAGES = [
    { k: "painel",   href: "index.html",    n: "Painel" },
    { k: "agenda",   href: "agenda.html",   n: "Minha agenda diária" },
    { k: "tarefas",  href: "tarefas.html",  n: "Tarefas",          g: "Operação" },
    { k: "producao", href: "producao.html", n: "Produção",         g: "Operação" },
    { k: "redes",    href: "redes.html",    n: "Redes sociais",    g: "Operação" },
    { k: "emails",   href: "emails.html",   n: "E-mail marketing", g: "Operação" },
    { k: "trafego",  href: "trafego.html",  n: "Tráfego pago",     g: "Operação" },
    { k: "whatsapp", href: "whatsapp.html", n: "WhatsApp · disparos", g: "Operação" },
    { k: "eventos",  href: "eventos.html",  n: "Eventos",          g: "Eventos e trade" },
    { k: "brindes",  href: "brindes.html",  n: "Brindes",          g: "Eventos e trade" },
    { k: "planejamento", href: "planejamento.html", n: "Planejamento 2027", g: "Planejamento" },
    { k: "metas",    href: "metas.html",    n: "Metas e custos",   g: "Planejamento" },
    { k: "campanhas", href: "campanhas.html", n: "Campanhas e projetos", g: "Planejamento" },
    { k: "aprovacoes", href: "aprovacoes.html", n: "Aprovações",   g: "Gestão", admin: true },
    { k: "pdl",      href: "pdl.html",      n: "PDL",              g: "Gestão" },
    { k: "senhas",   href: "senhas.html",   n: "Senhas e acessos", g: "Gestão" },
    { k: "usuarios", href: "usuarios.html", n: "Usuários",         g: "Gestão" }
  ];
  // aparência: "claro", "escuro" ou "auto" (segue o celular/computador). Fica guardada neste navegador.
  // As cores escuras já estão no base.css e nas páginas, em :root[data-theme="dark"]; aqui só se escolhe qual vale.
  const TEMA_K = "central-mkt:tema";
  const lerTema = () => { try { return localStorage.getItem(TEMA_K) || "auto"; } catch (_) { return "auto"; } };
  function aplicarTema(t){
    const r = document.documentElement;
    if (t === "claro") r.setAttribute("data-theme", "light"); else if (t === "escuro") r.setAttribute("data-theme", "dark"); else r.removeAttribute("data-theme");
  }
  aplicarTema(lerTema());
  // outra aba trocou a aparência
  window.addEventListener("storage", ev => { if (ev.key === TEMA_K) { aplicarTema(lerTema()); document.querySelectorAll(".tema button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.t === lerTema()))); } });

  // páginas "dono": só aparecem para o dono da Central (primeiro e-mail de administradores no config.js)
  const ehDono = u => !!u && String(u.email || "").toLowerCase() === String((CFG.administradores || [])[0] || "").toLowerCase();
  const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();
  // avatar: foto de perfil, ou as iniciais do nome quando não há foto
  function avatar(u, tam){
    u = u || {}; const e = document.createElement("span"); e.className = "av"; e.setAttribute("aria-hidden", "true");
    if (tam) { e.style.width = e.style.height = tam + "px"; e.style.fontSize = Math.round(tam * .36) + "px"; }
    if (u.foto && /^data:image\//.test(u.foto)) { const i = document.createElement("img"); i.src = u.foto; i.alt = ""; e.append(i); e.classList.add("foto"); }
    else e.textContent = initials(u.nome || u.email);
    return e;
  }
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function mount(active, user){
    const host = document.getElementById("app-nav");
    if (!host) return;
    document.body.classList.add("has-side");
    host.className = "appbar";
    host.innerHTML = "";
    const inner = mk("div", "side-in");
    const M = window.MARCA || {};

    // topo: marca + botão do menu (só aparece no celular)
    const top = mk("div", "side-top");
    const brand = mk("a", "brand"); brand.href = window.Nav ? Nav.url("index.html") : "index.html"; if (Store.modo() === "gas") brand.target = "_top";
    brand.setAttribute("aria-label", (CFG.nomeSite || "Central de Marketing") + ": ir para o Painel");
    if (M.grupoNeg) { const img = mk("img", "logo"); img.src = M.grupoNeg; img.alt = "Grupo Lopes"; brand.append(img); }
    else brand.append(mk("span", "mark"));
    brand.append(mk("small", null, CFG.nomeSite || "Central de Marketing"));
    const tog = mk("button", "side-toggle"); tog.type = "button"; tog.setAttribute("aria-expanded", "false"); tog.setAttribute("aria-controls", "side-body");
    tog.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menu</span>';
    tog.onclick = () => { const open = !host.classList.contains("open"); host.classList.toggle("open", open); tog.setAttribute("aria-expanded", String(open)); };
    // sininho de notificações: no topo, à direita (no celular, ao lado do botão Menu)
    const sino = mk("button", "nt-bell"); sino.type = "button"; sino.title = "Notificações";
    sino.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="nt-lb" aria-hidden="true">Avisos</span><span class="nt-n" hidden></span>';
    if (!user) sino.hidden = true;
    top.append(brand, sino, tog);

    // páginas por grupo
    const body = mk("div", "side-body"); body.id = "side-body";
    const nav = mk("nav", "appnav"); nav.setAttribute("aria-label", "Páginas");
    const grupos = [], ABK = "central-mkt:menu-abertos";
    let abertos = []; try { abertos = JSON.parse(localStorage.getItem(ABK) || "[]"); } catch (_) {}
    const visiveis = PAGES.filter(p => (!p.admin || (window.Auth && Auth.isAdmin())) && (!p.dono || ehDono(user)));
    const grupoAtual = (visiveis.find(p => p.k === active) || {}).g || "";
    visiveis.forEach(p => {
      let g = grupos.find(x => x.n === (p.g || ""));
      if (!g) {
        if (!p.g) g = { n: "", el: mk("div", "nav-grp") };
        else {
          // grupo com título vira <details>: clicar no título abre e fecha; a escolha fica guardada neste navegador
          const d = mk("details", "nav-grp"); d.open = p.g === grupoAtual || abertos.includes(p.g);
          d.append(mk("summary", "nav-t", p.g));
          d.addEventListener("toggle", () => { if (p.g === grupoAtual) return;
            abertos = abertos.filter(x => x !== p.g); if (d.open) abertos.push(p.g); try { localStorage.setItem(ABK, JSON.stringify(abertos)); } catch (_) {} });
          g = { n: p.g, el: d };
        }
        grupos.push(g);
      }
      const a = mk("a", null, p.n); a.href = window.Nav ? Nav.url(p.href) : p.href; if (Store.modo() === "gas") a.target = "_top";
      if (p.k === active) a.setAttribute("aria-current", "page");
      g.el.append(a);
    });
    grupos.forEach(g => nav.append(g.el));
    body.append(nav);

    // escolha de aparência (claro / escuro / automático)
    const temaBox = mk("div", "tema-box");
    const tema = mk("div", "tema"); tema.setAttribute("role", "group"); tema.setAttribute("aria-label", "Aparência do site");
    [["claro", "Claro"], ["escuro", "Escuro"], ["auto", "Auto"]].forEach(([k, n]) => {
      const b = mk("button", null, n); b.type = "button"; b.dataset.t = k; b.setAttribute("aria-pressed", String(lerTema() === k));
      if (k === "auto") b.title = "Segue a configuração do seu celular ou computador";
      b.onclick = () => {
        try { localStorage.setItem(TEMA_K, k); } catch (_) {}
        aplicarTema(k);
        tema.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      };
      tema.append(b);
    });
    temaBox.append(mk("span", "tema-t", "Aparência"), tema);
    body.append(temaBox);

    // quem está usando (rodapé do menu)
    if (user) {
      const who = mk("div", "who");
      who.innerHTML = '<span class="wt"><b></b><small></small></span><button type="button" class="sair">Sair</button>';
      who.prepend(avatar(user, 36));
      who.querySelector("b").textContent = user.nome || user.email;
      who.querySelector("small").textContent = user.cargo || "";
      who.querySelector(".sair").onclick = () => Auth.logout();
      body.append(who);
    }
    body.append(mk("small", "side-foot", (CFG.empresa || "Grupo Lopes") + " · uso interno"));
    inner.append(top, body); host.append(inner);
    // atalho de teclado: "Pular para o conteúdo" (primeiro item da página; aparece ao apertar Tab)
    if (!document.querySelector(".skip")) {
      const alvo = document.querySelector("main, .wrap") || host.nextElementSibling;
      if (alvo) { if (!alvo.id) alvo.id = "conteudo"; if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
        const sk = mk("a", "skip", "Pular para o conteúdo"); sk.href = "#" + alvo.id; document.body.prepend(sk); }
    }
    // o menu lateral rola até a página atual (em telas baixas ela ficava escondida lá embaixo)
    const cur = nav.querySelector('[aria-current="page"]');
    if (cur) requestAnimationFrame(() => { if (host.scrollHeight <= host.clientHeight) return;
      const d = cur.getBoundingClientRect().top - host.getBoundingClientRect().top - host.clientHeight / 2 + cur.offsetHeight / 2; if (d > 0) host.scrollTop += d; });
    if (Store.modo() === "local") {
      const b = mk("div", "modo-local");
      b.textContent = "Modo de teste: os dados ficam salvos só neste navegador. Para uso da equipe, a TI precisa ativar o modo servidor (docs/LEIA-ME-TI.md).";
      document.body.insertBefore(b, host.nextSibling);
    }
  }

  async function boot(active, start){
    let user = await Auth.ready();
    if (!user || (Auth.precisaTrocarSenha && Auth.precisaTrocarSenha())) {
      if (Store.modo() !== "gas") { Auth.goLogin(); return; }
      user = await Auth.loginInline();
    }
    mount(active, user);
    try { start(user); } catch (e) { console.error(e); }
    iniciarNotificacoes(user);
  }
  // carrega custos.js (aprovações) e notificacoes.js só quando a página ainda não tem; depois liga o sininho
  function carregaScript(src){ return new Promise(ok => { const s = document.createElement("script"); s.src = src; s.charset = "utf-8"; s.onload = s.onerror = () => ok(); document.head.append(s); }); }
  async function iniciarNotificacoes(user){
    const b = document.querySelector(".nt-bell"); if (!b || !user) return;
    const base = ((document.querySelector('script[src*="layout.js"]') || {}).getAttribute ? document.querySelector('script[src*="layout.js"]').getAttribute("src") : "assets/js/layout.js").replace(/layout\.js.*$/, "");
    try {
      if (!window.Custos) await carregaScript(base + "custos.js?v=20261203c");
      if (!window.Notificacoes) await carregaScript(base + "notificacoes.js?v=20261203c");
      if (window.Notificacoes) Notificacoes.iniciar(user, b);
    } catch (e) { console.warn("Notificações indisponíveis", e); }
  }

  /* ícone da aba: favicon.svg / favicon.ico / apple-touch-icon.png na raiz do site, ligados no <head> de cada página */

  /* Dinheiro no padrão brasileiro: todo campo com a classe "money" ou "cx-money" aceita 21000, 21.000,00 ou 21000,5
     e, ao sair do campo, mostra 21.000,00. Quem grava lê o valor com Central.lerDinheiro(). */
  function lerDinheiro(s){
    if (s == null) return 0; s = String(s).replace(/[R$\s\u00a0]/g, ""); if (!s) return 0;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = parseFloat(s); return isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }
  const mostraDinheiro = v => v == null || v === "" ? "" : (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  document.addEventListener("focusout", e => {
    const t = e.target;
    if (!t || t.tagName !== "INPUT" || t.readOnly || !(t.classList.contains("money") || t.classList.contains("cx-money"))) return;
    if (t.value.trim() === "") return;
    t.value = mostraDinheiro(lerDinheiro(t.value));
  });

  // a Opta saiu da Central: registros só da Opta ficam guardados na planilha, mas não aparecem no site
  const ehOpta = k => k === "opta" || k === "Opta Suprimentos";
  function semOpta(x){
    if (!x) return true;
    if (ehOpta(x.empresa) || x.site === "opta") return false;
    if (Array.isArray(x.perfis) && x.perfis.length && x.perfis.every(ehOpta)) return false;
    if (Array.isArray(x.empresas) && x.empresas.length && x.empresas.every(ehOpta)) return false;
    return true;
  }
  function limpaOpta(x){
    if (Array.isArray(x.perfis)) x.perfis = x.perfis.filter(k => !ehOpta(k));
    if (Array.isArray(x.empresas)) x.empresas = x.empresas.filter(k => !ehOpta(k));
    return x;
  }
  const filtraOpta = L => L.filter(semOpta).map(limpaOpta);

  /* Números grandes dos cartões (KPIs, placares, totais) diminuem sozinhos quando não cabem no cartão,
     em vez de vazar para fora. Vale para qualquer elemento com data-caber ou com uma das classes abaixo. */
  const CABER = "[data-caber],.kpi b,.stat .big,.pvr .big,.sc .big,.tot b,.kv b,.ck b,.cl-k b,.bx .q b,.rs-vl b,.rs-kpis b,.pl-tot .t b,.exp-head .t,.cc-tt,.mc-k b";
  function caber(el){
    el.style.fontSize = "";
    const box = getComputedStyle(el).display === "inline" ? el.parentElement : el;
    if (!box || !box.clientWidth) return;
    let fs = parseFloat(getComputedStyle(el).fontSize); const min = Math.max(11, fs * .5);
    for (let i = 0; i < 24 && box.scrollWidth > box.clientWidth + 1 && fs > min; i++) { fs *= .93; el.style.fontSize = fs.toFixed(1) + "px"; }
  }
  let caberPend = false;
  const caberTudo = () => { if (caberPend) return; caberPend = true; setTimeout(() => { caberPend = false; document.querySelectorAll(CABER).forEach(caber); }, 30); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", caberTudo); else caberTudo();
  window.addEventListener("resize", caberTudo);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(caberTudo);
  new MutationObserver(ms => { if (ms.some(m => !(m.target.nodeType === 1 && m.target.matches && m.target.matches(CABER)))) caberTudo(); })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  // porcentagem com 1 casa decimal em todo o site (ex.: 3,6 e 4,0), sem o sinal de %
  const pct1 = v => (isFinite(v) ? +v : 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  /* ROAS Pago do mês (Meta + Google), uma só conta para o site inteiro, pelos conectores:
     (valor das conversões do Google Ads + valor das compras do Meta Ads) ÷ (custo do Google Ads + gasto do Meta Ads).
     Se o pixel do Meta trouxer um valor fora do normal (ROAS do Meta acima de 100x), o valor de compras do Meta fica fora
     da receita e só o gasto entra (conta conservadora). M = documentos de metas_mensais por id; mes = "AAAA-MM". */
  const ROAS_MAX = 100;
  function roasPago(M, mes){
    const A = M && M["metaads-" + mes], G = M && M["gads-" + mes]; if (!A && !G) return null;
    const at = (A && A.totais) || {}, gt = (G && G.totais) || {};
    const mGasto = +at.gasto || 0, mRec = +at.valorCompras || 0, gCusto = +gt.custo || 0, gRec = +gt.valorConversoes || 0;
    const metaFora = mGasto > 0 && mRec / mGasto > ROAS_MAX;
    const receita = gRec + (metaFora ? 0 : mRec), custo = gCusto + mGasto;
    return { roas: custo ? receita / custo : null, receita, custo, mGasto, mRec, gCusto, gRec, metaFora, temMeta: !!A, temGoogle: !!G };
  }
  // plural certo pelo número: pl(1,"pedido","pedidos") → "1 pedido"; pl(3,"ação","ações") → "3 ações"
  const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  window.Central = { pl, pct1, roasPago, ROAS_MAX, boot, mount, PAGES, ehDono, lerDinheiro, mostraDinheiro, semOpta, filtraOpta, avatar, aplicarTema, caberTudo };
})();
