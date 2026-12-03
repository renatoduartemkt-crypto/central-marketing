/*
 * Planejamento anual de marketing 2027 — visão geral, cronograma, plano de trade e cotas, eventos, brindes e financeiro.
 * Regras:
 *  - Cronograma, cotas e lançamentos do financeiro: a equipe lança (fica "aguardando aprovação") e o administrador aprova.
 *  - Eventos e brindes ainda estão em planejamento: cada item tem uma situação (menu suspenso). A equipe cadastra e
 *    move entre ideia / negociação / cotação; só o administrador confirma. Confirmado fica travado para a equipe.
 *  - Tudo é validado também no servidor (Apps Script).
 * Coleções: plan_config (doc "2027"), plan_fases, plan_cotas, plan_eventos, plan_acoes, plan_brindes, plan_orcamento.
 */
(function(){
  const ANO = 2027;
  const $ = id => document.getElementById(id);
  const MESES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  const MESES_L = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pad = n => String(n).padStart(2, "0");
  const brl = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl0 = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const curto = v => { v = +v || 0; if (!v) return "—"; if (Math.abs(v) >= 1e6) return "R$ " + (v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " mi"; if (Math.abs(v) >= 1e3) return "R$ " + Math.round(v / 1e3).toLocaleString("pt-BR") + " mil"; return "R$ " + Math.round(v); };
  const num = v => (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = v => isFinite(v) ? (+v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%" : "—";
  const fd = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—";
  const lerR = s => Central.lerDinheiro(s);

  const FASES = [
    { n: 1, nome: "Plano de Trade 2027" }, { n: 2, nome: "Planejamento Financeiro" }, { n: 3, nome: "Calendário de Eventos e Brindes" },
    { n: 4, nome: "Venda das Cotas" }, { n: 5, nome: "Produção e Ativação" }];
  const SIT = [{ k: "pendente", n: "Não iniciado" }, { k: "andamento", n: "Em andamento" }, { k: "feito", n: "Fechado" }];
  const ETAPAS = [{ k: "prospeccao", n: "Prospecção" }, { k: "negociacao", n: "Em negociação" }, { k: "fechado", n: "Fechado" }, { k: "perdido", n: "Perdido" }];
  const COTAS = [{ k: "diamante", n: "Diamante" }, { k: "ouro", n: "Ouro" }, { k: "prata", n: "Prata" }];
  const STATUS = { proposto: "Proposta a decidir", aprovado: "Aprovado", recusado: "Recusado" };
  // situação de eventos e brindes (menu suspenso). "Firmes" = confirmados pelo gerente: entram no orçamento confirmado.
  const SITUACOES = {
    plan_eventos: [["ideia", "Ideia"], ["negociacao", "Negociando patrocínio"], ["confirmado", "Confirmado"], ["realizado", "Realizado"], ["cancelado", "Cancelado"]],
    plan_acoes: [["ideia", "Ideia"], ["planejando", "Em planejamento"], ["aprovado", "Aprovada"], ["executada", "Executada"], ["cancelado", "Cancelada"]],
    plan_brindes: [["ideia", "Ideia"], ["cotando", "Cotando"], ["aprovado", "Aprovado"], ["comprado", "Comprado"], ["entregue", "Entregue"], ["cancelado", "Cancelado"]] };
  const FIRMES = { plan_eventos: ["confirmado", "realizado"], plan_acoes: ["aprovado", "executada"], plan_brindes: ["aprovado", "comprado", "entregue"] };
  // ações promocionais (campanhas comerciais para o cliente)
  const CANAIS = [["tabloide", "Tabloide de ofertas"], ["post", "Post Instagram"], ["reels", "Stories / Reels"], ["sorteio", "Sorteio de prêmios"], ["radio", "Spot de rádio"], ["email", "E-mail marketing"],
    ["whatsapp", "WhatsApp"], ["trafego", "Tráfego pago"], ["site", "Site / e-commerce"], ["pdv", "Material de PDV"], ["carrosom", "Carro de som"], ["externa", "Outdoor / mídia externa"], ["outros", "Outros"]];
  const canalN = k => (CANAIS.find(c => c[0] === k) || [k, k])[1];
  const TIPOS_AC = [["data", "Data comemorativa / aniversário"], ["comercial", "Ação comercial / queima de estoque"], ["sazonal", "Campanha sazonal"], ["lancamento", "Lançamento de produto"], ["industria", "Ação com indústria parceira"], ["outro", "Outra"]];
  const tipoAcN = k => (TIPOS_AC.find(c => c[0] === k) || [k, k || ""])[1];
  const sitN = (col, k) => (SITUACOES[col].find(s => s[0] === k) || [k, k])[1];
  const etapa = x => x.etapa || "ideia";
  const firme = col => x => FIRMES[col].includes(etapa(x));
  const ativo = x => etapa(x) !== "cancelado";
  const FIN = ["Kit de evento", "Brinde em eventos", "Comunicação externa nos eventos", "Brinde para clientes", "Relacionamento Curva A", "Apoio à visita do RCA", "Data comemorativa", "Endomarketing", "Campanha de incentivo", "Outro"];
  const CONTAS_BR = [["200023", "200023 Marketing Brindes"], ["evento", "Já incluso no custo do evento (200022)"], ["200020", "200020 Material de venda / propaganda"], ["200021", "200021 Material terceirizado"], ["200024", "200024 Softwares"], ["200018", "200018 Feiras / eventos / palestras"], ["outra", "Outra conta (fora do planejamento)"]];
  const totBr = x => (+x.quantidade || 0) * (+x.custoUnit || 0) + (+x.adicionais || 0);
  const liqBr = x => Math.max(0, totBr(x) - (+x.verba || 0));
  const em23 = x => (x.conta || "200023") === "200023";
  const cenBr = x => { const c = x.conta || "200023"; return /^\d{6}$/.test(c) ? c : null; }; // centro de custo em que a compra soma (null = já está no evento ou fora)
  const mesBr = x => +x.mesPagamento || 0;
  // centros de custo do grupo Comercial/Marketing; "id" liga ao centro usado em Metas e custos
  const CENTROS = [
    { c: "200020", n: "Material de venda / propaganda", id: "propaganda" },
    { c: "200021", n: "Material terceirizado", id: "terceirizado" },
    { c: "200022", n: "Eventos", id: "eventos", derivado: "eventos" },
    { c: "200023", n: "Brindes", id: "brindes", derivado: "brindes" },
    { c: "200024", n: "Softwares", id: "softwares" },
    { c: "200018", n: "Feiras / eventos / palestras", id: "" },
    { c: "200310", n: "Folha de marketing", id: "" },
    { c: "200316", n: "Despesa de viagem marketing", id: "" }];
  const centroN = c => (CENTROS.find(x => x.c === c) || { n: c }).n;
  // categorias de lançamento de cada centro de custo (o 200021 segue o planejamento que já existia)
  const CATS = {
    "200020": [["impressos", "Impressos (folders, tabloides, encartes)"], ["pdv", "Material de PDV e displays"], ["midia", "Mídia e propaganda"], ["outros", "Outros"]],
    "200021": [["catalogo", "Catálogo de produtos"], ["producao", "Produção de conteúdo terceirizada"], ["plotagem", "Plotagens"], ["merchandising", "Material de merchandising"], ["agencia", "Agência de tráfego pago (fee)"], ["outros", "Outros"]],
    "200022": [["estrutura", "Estrutura e locação"], ["alimentacao", "Alimentação e bebidas"], ["viagem", "Viagens e hospedagem"], ["fornecedores", "Fornecedores e produção"], ["outros", "Outros custos de eventos"]],
    "200023": [["avulsos", "Brindes avulsos"], ["outros", "Outros"]],
    "200024": [["assinaturas", "Assinaturas e licenças"], ["ferramentas", "Ferramentas e plataformas"], ["outros", "Outros"]],
    "200018": [["inscricoes", "Inscrições e cotas de feiras"], ["estande", "Estande e montagem"], ["viagem", "Viagens"], ["outros", "Outros"]],
    "200310": [["salarios", "Salários"], ["encargos", "Encargos"], ["beneficios", "Benefícios"], ["outros", "Outros"]],
    "200316": [["viagem", "Viagem completa (hospedagem, transporte e alimentação)"], ["hospedagem", "Hospedagem"], ["transporte", "Passagens / combustível"], ["alimentacao", "Alimentação"], ["outros", "Outros"]] };
  const catN = (c, k) => { const f = (CATS[c] || []).find(x => x[0] === k); return f ? f[1] : (k || ""); };
  // premissas padrão (substituídas pelo documento plan_config/2027 quando existir)
  const CFG0 = {
    cotas: { diamante: { preco: 9500, vagas: 6 }, ouro: { preco: 5000, vagas: 16 }, prata: { preco: 3500, vagas: 3 } },
    meses: 12, prazoVenda: "2026-11-30",
    regra: [{ min: 90, txt: "Calendário aprovado como está" }, { min: 70, txt: "Cortar eventos sem meta de receita" }, { min: 0, txt: "Feirão Cuiabá condicionado a patrocínio específico" }],
    baseline: { nome: "Esboço v1 (congelado em 23/09/2026)", eventos: 18, bruto: 1322000, patrocinio: 932500, liquido: 389500 },
    base2026: { "200020": [161500, 110747.16], "200021": [239900, 148871.36], "200022": [865000, 925050.02], "200023": [78000, 69630.52], "200024": [30137.35, 4899.3], "200018": [0, 0], "200310": [0, 87334.39] },
    total2026: [1374537.35, 1346532.75], ativos: [] };

  function el(tag, attrs, ...kids){
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v; else if (k === "style") e.setAttribute("style", v);
      else if (k.startsWith("on")) { if (v) e.addEventListener(k.slice(2), v); } else if (k === "value") e.value = v;
      else if (v != null && v !== false) e.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  let tt; const toast = m => { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2800); };
  const pill = st => el("span", { class: "pl-pill st-" + (st || "proposto") }, STATUS[st] || STATUS.proposto);

  const D = { cfg: null, fases: [], cotas: [], eventos: [], acoes: [], brindes: [], orc: [] };
  const C = {}; let me = null, admin = false, tab = "geral";
  const F = { acMes: null, acSit: "", acCanal: "", acVer: "mes", gCal: "tudo", evMes: null, evSit: "", evUf: "", evVer: "mes", brMes: null, brSit: "", brFin: "", brConta: "", brVer: "mes", fiMes: null, fiModo: "previsto", fiCentro: "", fiAba: "painel", fiOrig: "", fiCat: "", fiSit: "", lfMes: null, lfCen: "", lfCat: "" };
  // a aba aberta fica no endereço (ex.: planejamento.html#financeiro), para dar para mandar o link direto ou voltar a ela
  const abaUrl = () => decodeURIComponent((location.hash || "").slice(1));
  try { tab = abaUrl() || sessionStorage.getItem("pl-tab") || "geral"; } catch (_) {}
  const cfg = () => { const c = Object.assign({}, CFG0, D.cfg || {}); c.cotas = Object.assign({}, CFG0.cotas, (D.cfg || {}).cotas || {}); return c; };
  const ok = x => x.status === "aprovado";
  const vivo = x => x.status !== "recusado";
  const mesEv = x => +(String(x.data || "").slice(5, 7)) || +x.mes || 0;
  const liqEv = x => Math.max(0, (+x.custo || 0) - (+x.patrocinio || 0));
  const mesAc = x => +(String(x.inicio || "").slice(5, 7)) || +x.mes || 0;
  const cenAc = x => x.centro || "200020";
  const soma = a => a.reduce((s, v) => s + (+v || 0), 0);

  /* ---------- contas ---------- */
  // modo "previsto" = tudo que não foi recusado/cancelado; "confirmado" = aprovado pelo gerente
  function orcPorCentroMes(modo){
    const conf = modo === "confirmado";
    const m = {}; CENTROS.forEach(c => m[c.c] = Array(13).fill(0));
    D.orc.filter(conf ? ok : vivo).forEach(x => { const r = m[x.centro] || (m[x.centro] = Array(13).fill(0)); r[+x.mes || 0] += +x.valor || 0; });
    D.eventos.filter(conf ? firme("plan_eventos") : ativo).forEach(x => { m["200022"][mesEv(x)] += +x.custo || 0; });
    D.acoes.filter(conf ? firme("plan_acoes") : ativo).forEach(x => { const r = m[cenAc(x)] || (m[cenAc(x)] = Array(13).fill(0)); r[mesAc(x)] += +x.custo || 0; });
    D.brindes.filter(conf ? firme("plan_brindes") : ativo).filter(cenBr).forEach(x => { const r = m[cenBr(x)] || (m[cenBr(x)] = Array(13).fill(0)); r[mesBr(x)] += totBr(x); });
    return m;
  }
  const porMes = M => { const r = Array(12).fill(0); Object.values(M).forEach(a => a.forEach((v, i) => { if (i) r[i - 1] += v; })); return r; };
  function eventosTot(f){ const L = D.eventos.filter(f); const b = soma(L.map(x => x.custo)), p = soma(L.map(x => x.patrocinio)); return { n: L.length, series: new Set(L.map(x => String(x.nome || "").trim().toLowerCase())).size, bruto: b, pat: p, liq: soma(L.map(liqEv)), meta: soma(L.map(x => x.metaReceita)) }; }
  function cotasTot(){
    const c = cfg(); const r = { fechado: 0, negociacao: 0, potencial: 0, porCota: {} };
    COTAS.forEach(q => {
      const L = D.cotas.filter(x => x.cota === q.k && vivo(x) && x.etapa !== "perdido");
      const prop = L.filter(x => x.propria && x.etapa === "fechado").length, fech = L.filter(x => !x.propria && x.etapa === "fechado"), neg = L.filter(x => !x.propria && x.etapa === "negociacao");
      const vagas = +(c.cotas[q.k] || {}).vagas || 0, preco = +(c.cotas[q.k] || {}).preco || 0;
      const pagantes = Math.max(0, vagas - prop);
      const anual = x => (+x.valorMensal || preco) * (+x.meses || c.meses);
      r.porCota[q.k] = { vagas, preco, prop, fech: fech.length, neg: neg.length, receita: fech.reduce((s, x) => s + anual(x), 0), potencial: pagantes * preco * c.meses };
      r.fechado += r.porCota[q.k].receita; r.potencial += r.porCota[q.k].potencial; r.negociacao += neg.reduce((s, x) => s + anual(x), 0);
    });
    r.pct = r.potencial ? r.fechado / r.potencial * 100 : 0;
    r.regra = cfg().regra.find(f => r.pct >= f.min) || cfg().regra[cfg().regra.length - 1];
    return r;
  }
  const pendentes = () => [].concat(
    D.fases.filter(x => x.status === "proposto").map(x => ({ col: "plan_fases", x, tipo: "Cronograma", txt: x.titulo, val: null })),
    D.cotas.filter(x => x.status === "proposto").map(x => ({ col: "plan_cotas", x, tipo: "Cota", txt: `${x.empresa} · ${(COTAS.find(q => q.k === x.cota) || {}).n || ""}`, val: (+x.valorMensal || 0) * (+x.meses || 12) })),
    D.orc.filter(x => x.status === "proposto").map(x => ({ col: "plan_orcamento", x, tipo: "Financeiro", txt: `${x.centro} · ${MESES[(+x.mes || 1) - 1]} · ${x.descricao}`, val: +x.valor || 0 })));

  /* ---------- telas ---------- */
  const VIEWS = { geral, cronograma, trade, eventos, acoes, brindes, financeiro, aprovar, bi };
  // Painel BI dos gastos de 2026 (assets/js/bi.js). A base fica em plan_bi/"2026" e só é lida quando a aba é aberta.
  function bi(B){
    if (!window.BI) { B.append(el("div", { class: "pl-empty" }, "Não foi possível carregar o painel. Atualize a página.")); return; }
    if (!C.plan_bi) { C.plan_bi = Store.collection("plan_bi"); D.biOk = false;
      C.plan_bi.onSnapshot(sn => { const d = sn.docs.find(x => x.id === "2026" && x.exists); D.bi = d ? d.data() : null; D.biOk = true; if (tab === "bi") render(); }); }
    if (!D.biOk && !D.bi) { B.append(el("div", { class: "pl-empty" }, "Carregando a base de 2026…")); return; }
    BI.render(B, { bi: D.bi, D, admin, me, C, el, brl, brl0, curto, pct, num, lerR, toast, render, form, CENTROS, CATS });
  }
  function render(){
    if (document.activeElement && $("plBody").contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { render.pend = true; return; }
    render.pend = false;
    if (!VIEWS[tab]) tab = "geral";
    marcaUrl();
    const p = pendentes().length; $("plPend").textContent = p ? p : "";
    [...$("plTabs").children].forEach(b => b.setAttribute("aria-selected", String(b.dataset.t === tab)));
    { const T = $("plTabs"), at = T.querySelector('[aria-selected="true"]'); // no celular, a faixa de abas rola até a aba aberta
      if (at && T.scrollWidth > T.clientWidth) { const d = at.getBoundingClientRect().left - T.getBoundingClientRect().left; if (d < 0 || d + at.offsetWidth > T.clientWidth) T.scrollLeft += d - (T.clientWidth - at.offsetWidth) / 2; } }
    const ct = cotasTot(); $("plRegra").textContent = `Venda das cotas até ${fd(cfg().prazoVenda)}: ${pct(ct.pct)} vendido → ${ct.regra.txt}.`;
    const B = $("plBody"); B.textContent = "";
    VIEWS[tab](B);
  }
  $("plBody").addEventListener("focusout", () => setTimeout(() => { if (render.pend) render(); }, 0));
  const marcaUrl = () => { try { if (abaUrl() !== tab) history.replaceState(null, "", "#" + tab); } catch (_) {} };
  const irPara = t => { tab = t; try { sessionStorage.setItem("pl-tab", tab); } catch (_) {} marcaUrl(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  window.addEventListener("hashchange", () => { const t = abaUrl(); if (t && t !== tab && VIEWS[t]) irPara(t); });
  $("plTabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) irPara(b.dataset.t); });
  const nomeAba = () => { const b = [...$("plTabs").children].find(x => x.dataset.t === tab); return b ? b.firstChild.textContent.trim() : ""; };
  if (window.Exportar) Exportar.menu($("plExp"), { alvo: () => $("plBody"), titulo: () => `Planejamento ${ANO}`, secao: nomeAba,
    sub: () => tab === "bi" && window.BI ? BI.nomeAba() : tab === "financeiro" ? ({ painel: "Painel", lanc: "Lançamentos", resumo: "Resumo mensal", cat: "Por categoria" }[F.fiAba] || "") : tab === "eventos" ? ({ mes: "Por mês", evento: "Por evento", cal: "Calendário anual" }[F.evVer] || "") : "",
    arquivo: () => `planejamento-${ANO}-${nomeAba()}` });

  const card = (titulo, extra, ...kids) => el("div", { class: "pl-card" }, el("div", { class: "pl-head" }, el("h2", null, titulo), extra || null), ...kids);
  const btnNovo = (txt, fn) => el("button", { class: "pl-btn pri", type: "button", onclick: fn }, txt);

  /* Painel no estilo do calendário de eventos: faixa azul com a régua de meses (clique filtra o mês) */
  function regua({ marca, titulo, lede, vals, conf, cont, unid, sel, onSel, acoes, legenda, onDrop }){
    const max = Math.max(...vals, 1);
    const r = el("div", { class: "pl-ruler", role: "group", "aria-label": titulo });
    vals.forEach((v, i) => {
      const h = v > 0 ? Math.max(4, Math.round(v / max * 90)) : 2, hc = conf && conf[i] > 0 ? Math.max(3, Math.round(Math.min(conf[i], v) / max * 90)) : 0;
      r.append(el("button", { type: "button", class: "m" + (i % 3 === 0 && i ? " q" : ""), "aria-pressed": String(sel === i + 1),
        "aria-label": `${cap(MESES_L[i])}: ${brl0(v)}${conf ? `, ${brl0(conf[i])} confirmado` : ""}`, onclick: onSel ? () => onSel(sel === i + 1 ? null : i + 1) : null },
        el("span", { class: "bar" + (v > 0 ? " has" : ""), style: `height:${h}px` }, hc ? el("i", { style: `height:${hc}px` }) : null),
        el("span", { class: "ml" }, cap(MESES[i])), el("span", { class: "mv" }, curto(v)), cont ? el("span", { class: "mc" }, `${cont[i]} ${(unid || ["item", "itens"])[cont[i] === 1 ? 0 : 1]}`) : null));
      if (onDrop) alvo(r.lastChild, i + 1, onDrop);
    });
    return el("header", { class: "pl-hero" }, marca ? el("p", { class: "brand" }, marca) : null, el("h2", null, titulo), lede ? el("p", { class: "lede" }, lede) : null,
      acoes ? el("div", { class: "acts" }, acoes) : null,
      el("div", { class: "pl-ruler-wrap" }, r, el("div", { class: "pl-q", "aria-hidden": "true" }, ...["1º tri", "2º tri", "3º tri", "4º tri"].map(q => el("span", null, q)))),
      legenda ? el("div", { class: "pl-hleg" }, el("span", null, el("i", { class: "a" }), "Previsto"), el("span", null, el("i", { class: "b" }), "Confirmado")) : null,
      sel ? el("button", { type: "button", class: "pl-hclear", onclick: () => onSel(null) }, `Mostrando só ${MESES_L[sel - 1]} · ver o ano todo`) : null);
  }
  const totais = itens => el("section", { class: "pl-tot" }, ...itens.filter(Boolean).map(([v, k, cls]) => el("div", { class: "t " + (cls || "") }, el("b", null, v), el("span", null, k))));
  const seg = (opts, val, on) => el("div", { class: "pl-seg", role: "group" }, ...opts.map(([k, n]) => el("button", { type: "button", "aria-pressed": String(val === k), onclick: () => on(k) }, n)));
  const filtro = (rot, opts, val, on) => { const s = el("select", { "aria-label": rot, onchange: e => on(e.target.value) }, el("option", { value: "" }, rot + ": todos"), ...opts.map(([k, n]) => el("option", { value: k }, n))); s.value = val; return s; };
  // menu suspenso da situação (eventos e brindes). A equipe não confirma; item confirmado fica travado para ela.
  function sitSelect(col, x){
    const trav = !admin && FIRMES[col].includes(etapa(x));
    const s = el("select", { class: "pl-sit ep-" + etapa(x), "aria-label": "Situação", disabled: trav ? true : null, title: trav ? "Confirmado pelo gerente" : "Situação do item",
      onclick: e => e.stopPropagation(), onkeydown: e => e.stopPropagation(), onchange: e => salvar(col, x, { etapa: e.target.value }) },
      ...SITUACOES[col].map(([k, n]) => el("option", { value: k, disabled: !admin && !trav && FIRMES[col].includes(k) ? true : null }, n + (!admin && !trav && FIRMES[col].includes(k) ? " (gerente)" : ""))));
    s.value = etapa(x); return s;
  }

  /* ---------- visão geral ---------- */
  function geral(B){
    const c = cfg(), MP = orcPorCentroMes("previsto"), MC = orcPorCentroMes("confirmado");
    const vp = porMes(MP), vc = porMes(MC), totP = soma(vp), totC = soma(vc);
    const ev = eventosTot(ativo), ct = cotasTot();
    const brP = soma(D.brindes.filter(ativo).filter(em23).map(totBr));
    const feitos = D.fases.filter(x => vivo(x) && x.situacao === "feito").length, tot = D.fases.filter(vivo).length;
    B.append(regua({ titulo: `Custo do marketing mês a mês`, lede: "Todo o planejamento num só lugar: quanto cada mês vai custar somando todos os centros de custo (financeiro, eventos e brindes). A parte laranja já está confirmada pelo gerente. Clique num mês para abrir o financeiro dele.",
      vals: vp, conf: vc, legenda: true, sel: null, onSel: m => { F.fiMes = m; irPara("financeiro"); } }));
    B.append(totais([[curto(totP), `orçamento previsto ${ANO}`, "net"], [curto(totC), "já confirmado"], [curto(c.total2026[0]), `planejado ${ANO - 1}`],
      [totP && c.total2026[0] ? (totP >= c.total2026[0] ? "+" : "") + pct((totP - c.total2026[0]) / c.total2026[0] * 100) : "—", `previsto vs. ${ANO - 1}`], [pct(ct.pct), "cotas vendidas"], [`${feitos}/${tot}`, "itens do cronograma fechados"]]));
    const contaSit = (col, L) => SITUACOES[col].map(([k, n]) => [n, L.filter(x => etapa(x) === k).length]).filter(a => a[1]).map(a => `${a[0]}: ${a[1]}`).join(" · ") || "nada cadastrado";
    const frente = (t, v, s, alvo, barra) => el("button", { type: "button", class: "pl-frente", onclick: () => irPara(alvo) }, el("small", null, t), el("b", null, v), barra || null, el("span", null, s), el("em", null, "Abrir →"));
    const bar = (p, cor) => el("div", { class: "pl-bar" }, el("i", { style: `width:${Math.max(0, Math.min(100, p))}%;background:var(${cor || "--ok"})` }));
    const b23 = c.base2026["200023"][0];
    B.append(el("div", { class: "pl-frentes" },
      frente("Cronograma", `${Central.pct1(tot ? feitos / tot * 100 : 0)}%`, `${feitos} de ${tot} itens fechados nas 5 fases`, "cronograma", bar(tot ? feitos / tot * 100 : 0)),
      frente("Plano de trade e cotas", pct(ct.pct), `${brl0(ct.fechado)} de ${brl0(ct.potencial)} · ${brl0(ct.negociacao)} em negociação`, "trade", bar(ct.pct, ct.pct >= 90 ? "--ok" : ct.pct >= 70 ? "--warn" : "--bad")),
      frente("Eventos", brl0(ev.bruto) + " custo bruto", contaSit("plan_eventos", D.eventos), "eventos", bar(ev.bruto ? eventosTot(firme("plan_eventos")).bruto / ev.bruto * 100 : 0, "--info")),
      frente("Ações promocionais", brl0(soma(D.acoes.filter(ativo).map(x => x.custo))), `${Central.pl(D.acoes.filter(ativo).length, "ação", "ações")} · ${contaSit("plan_acoes", D.acoes)}`, "acoes", bar(D.acoes.length ? D.acoes.filter(firme("plan_acoes")).length / D.acoes.filter(ativo).length * 100 : 0, "--accent")),
      frente("Brindes", brl0(brP), `${contaSit("plan_brindes", D.brindes)} · ${pct(b23 ? brP / b23 * 100 : 0)} do planejado ${ANO - 1}`, "brindes", bar(b23 ? brP / b23 * 100 : 0, brP > b23 ? "--warn" : "--ok")),
      frente("Financeiro", brl0(totP), `${brl0(totC)} confirmado · ${brl0(totP - totC)} ainda em planejamento`, "financeiro", bar(totP ? totC / totP * 100 : 0))));
    // calendário geral: ações promocionais e eventos juntos
    const itG = (F.gCal !== "eventos" ? D.acoes.filter(ativo).map(itemAc) : []).concat(F.gCal !== "acoes" ? D.eventos.filter(ativo).map(itemEv) : []);
    B.append(card(`Calendário geral ${ANO} · ações promocionais e eventos`, seg([["tudo", "Tudo"], ["acoes", "Só ações"], ["eventos", "Só eventos"]], F.gCal, v => { F.gCal = v; render(); }),
      calendario(itG, { chave: "geral", unid: ["item", "itens"], legenda: el("div", { class: "pl-calleg" }, el("span", null, el("em", { class: "tg k-ac" }, "Ação"), "ação promocional"), el("span", null, el("em", { class: "tg k-ev" }, "Evento"), "evento"),
        el("span", { class: "sb" }, "A barra colorida à esquerda mostra a situação: cinza é ideia, amarelo está em negociação ou planejamento, azul está confirmado ou aprovado e verde já foi realizado. Cancelados não aparecem."), ) })));
    B.append(card("Venda das cotas × regra de decisão", el("span", { class: "pl-who" }, `prazo ${fd(c.prazoVenda)}`),
      el("div", { class: "pl-bar", title: `${pct(ct.pct)} vendido` }, el("i", { style: `width:${Math.min(100, ct.pct)}%;background:var(${ct.pct >= 90 ? "--ok" : ct.pct >= 70 ? "--warn" : "--bad"})` }), el("span", { class: "mk", style: "left:70%" }), el("span", { class: "mk", style: "left:90%" })),
      el("p", { class: "hint", style: "margin:0" }, c.regra.map(f => `${f.min ? "≥ " + f.min + "%" : "abaixo de 70%"}: ${f.txt}`).join(" · "))));
    B.append(tabelaCentros(MP, MC));
  }
  function tabelaCentros(MP, MC){
    const c = cfg(), tb = el("tbody"); let tp = 0, tc = 0;
    CENTROS.forEach(ce => { const b = c.base2026[ce.c] || [0, 0], p = soma(MP[ce.c] || []), cf = soma(MC[ce.c] || []); tp += p; tc += cf; const v = b[0] ? (p - b[0]) / b[0] * 100 : NaN;
      tb.append(el("tr", { class: "click", onclick: () => { F.fiCentro = ce.c; F.fiCat = ""; F.fiAba = "cat"; irPara("financeiro"); } },
        el("td", null, el("b", null, ce.c), " ", ce.n), el("td", { class: "r m" }, brl0(b[0])), el("td", { class: "r m" }, brl0(b[1])), el("td", { class: "r m" }, el("b", null, brl0(p))), el("td", { class: "r m" }, cf ? brl0(cf) : "—"),
        el("td", { class: "r m " + (!p ? "mut" : v > 0 ? "neg" : v < 0 ? "pos" : "") }, !p && b[0] ? "a planejar" : isFinite(v) ? (v > 0 ? "+" : "") + pct(v) : (p ? "novo" : "—")))); });
    return card(`Orçamento por centro de custo · ${ANO} × ${ANO - 1}`, el("span", { class: "pl-who" }, "clique numa linha para abrir"),
      el("div", { class: "pl-tw" }, el("table", { class: "pl-t" }, el("thead", null, el("tr", null, el("th", null, "Centro de custo"), el("th", { class: "r" }, `Planejado ${ANO - 1}`), el("th", { class: "r" }, `Realizado ${ANO - 1} (jan–set)`), el("th", { class: "r" }, `${ANO} previsto`), el("th", { class: "r" }, `${ANO} confirmado`), el("th", { class: "r" }, `vs. planejado ${ANO - 1}`))), tb,
        el("tfoot", null, el("tr", null, el("td", null, "Total"), el("td", { class: "r m" }, brl0(c.total2026[0])), el("td", { class: "r m" }, brl0(c.total2026[1])), el("td", { class: "r m" }, brl0(tp)), el("td", { class: "r m" }, brl0(tc)), el("td"))))));
  }

  function cronograma(B){
    FASES.forEach(f => {
      const L = D.fases.filter(x => +x.fase === f.n && vivo(x)).sort((a, b) => (+a.ordem || 0) - (+b.ordem || 0));
      const feitos = L.filter(x => x.situacao === "feito").length, and = L.filter(x => x.situacao === "andamento").length;
      const sit = L.length && feitos === L.length ? "feito" : feitos || and ? "andamento" : "pendente";
      const d = el("details", { class: "pl-fase" }, el("summary", null, el("span", { class: "num" }, pad(f.n)), el("span", { class: "tt" }, f.nome), el("span", { class: "pg" }, `${feitos}/${L.length}`), el("span", { class: "pl-pill sit-" + sit }, (SIT.find(s => s.k === sit) || {}).n)));
      const body = el("div", { class: "body" }); let sec = null;
      L.forEach(x => {
        if ((x.secao || "") !== sec) { sec = x.secao || ""; if (sec) body.append(el("div", { class: "pl-sec" }, sec)); }
        const s = el("select", { "aria-label": "Situação de " + x.titulo, onchange: e => salvar("plan_fases", x, { situacao: e.target.value }) }, ...SIT.map(o => el("option", { value: o.k }, o.n))); s.value = x.situacao || "pendente";
        body.append(el("div", { class: "pl-item" }, s,
          el("div", { class: "tx" }, el("b", null, x.titulo), x.detalhe ? el("span", null, x.detalhe) : null, x.obs ? el("span", { style: "display:block;font-style:italic" }, "Obs.: " + x.obs) : null),
          x.prazo ? el("span", { class: "pl-prazo" }, x.prazo) : null, x.status !== "aprovado" ? pill(x.status) : null,
          el("button", { class: "pl-btn", type: "button", onclick: () => form("plan_fases", x) }, "Abrir")));
      });
      if (!L.length) body.append(el("p", { class: "hint" }, "Nenhum item nesta fase."));
      body.append(el("div", { style: "margin-top:10px" }, el("button", { class: "pl-btn", type: "button", onclick: () => form("plan_fases", null, { fase: f.n }) }, "+ Item nesta fase")));
      d.append(body); d.open = !!C["f" + f.n]; d.addEventListener("toggle", () => C["f" + f.n] = d.open);
      B.append(d);
    });
  }

  function trade(B){
    const c = cfg(), ct = cotasTot();
    const cards = el("div", { class: "pl-cotas" }, ...COTAS.map(q => { const t = ct.porCota[q.k];
      const sq = []; for (let i = 0; i < t.vagas; i++) sq.push(el("i", { class: i < t.prop ? "p" : i < t.prop + t.fech ? "f" : i < t.prop + t.fech + t.neg ? "n" : "" }));
      return el("div", { class: "pl-cota " + q.k }, el("h3", null, q.n, el("span", { class: "pl-who" }, `${brl0(t.preco)}/mês`)),
        el("b", { class: "v" }, brl0(t.receita)), el("span", { class: "pl-who" }, `fechado de ${brl0(t.potencial)} possíveis (${t.vagas - t.prop} cotas pagantes × ${c.meses} meses)`),
        el("div", { class: "pl-vagas", title: `${t.vagas} vagas` }, ...sq),
        el("span", { class: "pl-who" }, `${t.prop === 1 ? "1 marca própria" : t.prop + " marcas próprias"} · ${Central.pl(t.fech, "fechada", "fechadas")} · ${t.neg} em negociação · ${Central.pl(Math.max(0, t.vagas - t.prop - t.fech - t.neg), "livre", "livres")}`)); }));
    B.append(card("Cotas do plano de trade", admin ? el("button", { class: "pl-btn", type: "button", onclick: formPremissas }, "Premissas (preços, vagas, regra)") : null, cards,
      el("div", { class: "pl-legend" }, el("span", null, el("i", { style: "background:var(--navy)" }), "Marca própria (Lupus, Durabem)"), el("span", null, el("i", { style: "background:var(--ok)" }), "Fechada"), el("span", null, el("i", { style: "background:var(--info);opacity:.55" }), "Em negociação"), el("span", null, el("i", { style: "background:var(--surface-2);border:1px solid var(--line)" }), "Livre"))));
    const L = D.cotas.filter(vivo).sort((a, b) => COTAS.findIndex(q => q.k === a.cota) - COTAS.findIndex(q => q.k === b.cota) || String(a.empresa).localeCompare(b.empresa));
    const tb = el("tbody");
    L.forEach(x => { const s = el("select", { "aria-label": "Etapa de " + x.empresa, onchange: e => salvar("plan_cotas", x, { etapa: e.target.value }) }, ...ETAPAS.map(o => el("option", { value: o.k }, o.n))); s.value = x.etapa || "prospeccao";
      const anual = x.propria ? 0 : (+x.valorMensal || (c.cotas[x.cota] || {}).preco || 0) * (+x.meses || c.meses);
      tb.append(el("tr", null, el("td", null, el("b", null, x.empresa), x.propria ? el("div", { class: "pl-who" }, "Marca própria · investimento garantido pela Lopes") : x.base2026 ? el("div", { class: "pl-who" }, "Em 2026: " + x.base2026) : null),
        el("td", null, (COTAS.find(q => q.k === x.cota) || {}).n || "—"), el("td", null, s),
        el("td", { class: "r m" }, x.propria ? "—" : brl(+x.valorMensal || (c.cotas[x.cota] || {}).preco)), el("td", { class: "r m" }, x.propria ? "—" : brl0(anual)),
        el("td", null, x.contato || "", x.obs ? el("div", { class: "pl-who" }, x.obs) : null), el("td", null, x.status !== "aprovado" ? pill(x.status) : null),
        el("td", null, el("button", { class: "pl-btn", type: "button", onclick: () => form("plan_cotas", x) }, "Abrir")))); });
    B.append(card("Venda das cotas por empresa", btnNovo("+ Empresa", () => form("plan_cotas", null)),
      L.length ? el("div", { class: "pl-tw" }, el("table", { class: "pl-t", style: "min-width:900px" }, el("thead", null, el("tr", null, ...["Empresa", "Cota", "Etapa", "Valor mensal", "Valor no ano", "Contato / obs.", "", ""].map((h, i) => el("th", { class: i === 3 || i === 4 ? "r" : "" }, h)))), tb,
        el("tfoot", null, el("tr", null, el("td", { colspan: "4" }, "Total fechado"), el("td", { class: "r m" }, brl0(ct.fechado)), el("td", { colspan: "3", class: "pl-who" }, `+ ${brl0(ct.negociacao)} em negociação`))))) : el("div", { class: "pl-empty" }, "Nenhuma empresa cadastrada.")));
    if ((c.ativos || []).length) B.append(card("Ativos do plano (o que a cota entrega)", null, el("div", { class: "pl-ativos" }, ...c.ativos.map(a => el("div", null, el("b", null, a.nome), el("span", null, a.detalhe || ""))))));
  }

  /* ---------- arrastar evento para outro mês e duplicar ---------- */
  let arrastando = null;
  const podeMover = (col, x) => admin || !FIRMES[col].includes(etapa(x));
  // marca um elemento como destino de "soltar aqui" para o mês m
  function alvo(node, m, onDrop){
    node.addEventListener("dragover", e => { if (!arrastando) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; node.classList.add("pl-drop"); });
    node.addEventListener("dragleave", e => { if (!node.contains(e.relatedTarget)) node.classList.remove("pl-drop"); });
    node.addEventListener("drop", e => { e.preventDefault(); node.classList.remove("pl-drop"); document.body.classList.remove("pl-arrastando"); const x = arrastando; arrastando = null; if (x) onDrop(x, m); });
  }
  const ultimoDia = m => new Date(ANO, m, 0).getDate();
  const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  // muda o evento de mês mantendo o dia (ou o último dia do mês, se não existir). A data final anda junto.
  async function moverEv(x, m){
    const col = "plan_eventos";
    if (!m || mesEv(x) === m) return;
    if (!podeMover(col, x)) { toast("Evento confirmado: só o gerente muda o mês."); return; }
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(x.data || "");
    const dia = Math.min(ok ? +x.data.slice(8, 10) : 1, ultimoDia(m)), nova = `${ANO}-${pad(m)}-${pad(dia)}`;
    const patch = { data: nova, mes: m };
    if (ok && /^\d{4}-\d{2}-\d{2}$/.test(x.dataFim || "") && x.dataFim >= x.data) patch.dataFim = somaDias(nova, Math.round((new Date(x.dataFim + "T12:00:00") - new Date(x.data + "T12:00:00")) / 864e5));
    Object.assign(x, patch); render();
    await salvar(col, x, patch); toast(`${x.nome} foi para ${MESES_L[m - 1]}`);
  }
  // abre o formulário de evento novo já preenchido com os dados do original; a pessoa ajusta a data e salva
  function duplicarEv(x){
    const fora = ["id", "status", "criadoPor", "criadoEm", "atualizadoEm", "atualizadoPor", "serie"];
    const c = JSON.parse(JSON.stringify(x)); fora.forEach(k => delete c[k]);
    c.etapa = "ideia"; c._copia = x.nome;
    form("plan_eventos", null, c);
  }

  /* ---------- eventos ---------- */
  function eventos(B){
    const c = cfg(), bl = c.baseline, col = "plan_eventos";
    const vals = Array(12).fill(0), conf = Array(12).fill(0), cont = Array(12).fill(0);
    D.eventos.filter(ativo).forEach(x => { const m = mesEv(x); if (m) { vals[m - 1] += +x.custo || 0; cont[m - 1]++; if (firme(col)(x)) conf[m - 1] += +x.custo || 0; } });
    B.append(regua({ titulo: `Calendário de eventos ${ANO}`, lede: "Custo bruto dos eventos de cada mês, o mesmo valor que entra no centro 200022 do Financeiro. Patrocínios e cotas ficam no Plano de trade. Clique num mês para ver só os eventos dele. Os eventos ainda estão em planejamento: mude a situação no menu de cada linha; só o gerente confirma.",
      vals, conf, cont, legenda: true, sel: F.evMes, onSel: m => { F.evMes = m; render(); }, onDrop: moverEv, acoes: [btnNovo("+ Cadastrar evento", () => form(col, null))] }));
    const T = eventosTot(ativo), K = eventosTot(firme(col)), d = (v, b) => `${v - b >= 0 ? "+" : "−"}${curto(Math.abs(v - b))}`;
    // conciliação com o Financeiro: o centro 200022 soma o custo bruto dos eventos + outros lançamentos/ações lançados no mesmo centro
    const CF = custosDe("200022", "previsto"), fin = soma(CF.map(o => o.valor)), evF = soma(CF.filter(o => o.origem === "evento").map(o => o.valor)), outros = fin - evF, bate = Math.abs(evF - T.bruto) < 0.5;
    B.append(totais([[`${T.series} / ${T.n}`, "eventos / ocorrências"], [curto(T.bruto), "custo bruto total", "net"], [curto(K.bruto), `confirmado (${K.n} ocorrência${K.n === 1 ? "" : "s"})`],
      [curto(T.bruto - K.bruto), "ainda em planejamento"], [curto(T.meta), "meta de receita somada"]]));
    B.append(el("p", { class: "pl-ref" }, `${bate ? "✓ Confere com o Financeiro" : "⚠ Não confere com o Financeiro"}: centro 200022 = ${brl0(fin)}${outros >= 0.5 ? ` (${brl0(evF)} destes eventos + ${brl0(outros)} de outros lançamentos e ações no 200022)` : " (só estes eventos)"}. ${bl.nome}: ${bl.eventos} ocorrências, custo bruto ${curto(bl.bruto)}; hoje o custo bruto está ${d(T.bruto, bl.bruto)} em relação ao esboço. Cancelados não entram nos totais.`));
    const ufs = [...new Set(D.eventos.flatMap(x => x.ufs || []))].sort();
    const temF = F.evMes || F.evSit || F.evUf;
    B.append(el("div", { class: "pl-filters" }, el("span", { class: "pl-who" }, "Ver"), seg([["mes", "Por mês"], ["evento", "Por evento"], ["cal", "Calendário anual"]], F.evVer, v => { F.evVer = v; render(); }),
      filtro("Situação", SITUACOES[col], F.evSit, v => { F.evSit = v; render(); }), filtro("Estado", ufs.map(u => [u, u]), F.evUf, v => { F.evUf = v; render(); }),
      temF ? el("button", { type: "button", class: "pl-link", onclick: () => { F.evMes = null; F.evSit = F.evUf = ""; render(); } }, "Limpar filtros") : null));
    const L = D.eventos.filter(x => (!F.evMes || mesEv(x) === F.evMes) && (!F.evSit || etapa(x) === F.evSit) && (!F.evUf || (x.ufs || []).includes(F.evUf)))
      .sort((a, b) => String(a.data).localeCompare(String(b.data)) || String(a.nome).localeCompare(b.nome));
    if (!L.length) { B.append(el("div", { class: "pl-empty" }, D.eventos.length ? "Nenhum evento com esses filtros." : "Nenhum evento cadastrado ainda.")); return; }
    const porMes = F.evVer !== "evento" && F.evVer !== "cal";
    const linha = x => { const arr = porMes && podeMover(col, x);
      const li = el("li", { class: "pl-row" + (etapa(x) === "cancelado" ? " cancel" : "") + (arr ? " arr" : ""), tabindex: "0", draggable: arr ? "true" : null, title: arr ? "Arraste para outro mês" : null, onclick: () => form(col, x), onkeydown: e => { if (e.key === "Enter") form(col, x); },
        ondragstart: e => { arrastando = x; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", x.id); } catch (_) {} li.classList.add("drag"); document.body.classList.add("pl-arrastando"); },
        ondragend: () => { arrastando = null; li.classList.remove("drag"); document.body.classList.remove("pl-arrastando"); document.querySelectorAll(".pl-drop").forEach(n => n.classList.remove("pl-drop")); } },
      el("div", null, el("div", { class: "nm" }, x.nome), el("div", { class: "sb" }, [x.tipo, x.data ? fd(x.data).slice(0, 5) : ""].filter(Boolean).join(", "))),
      el("div", { class: "c2" }, el("div", null, [(x.ufs || []).join(", "), x.cidade].filter(Boolean).join(" | ") || "Praça a definir"), el("div", { class: "sb" }, x.publico ? `${x.publico} pessoas` : "")),
      el("div", { class: "c3" }, el("div", null, x.dri || "Sem responsável"), el("div", { class: "sb" }, "responsável")),
      el("div", { class: "mo" }, el("div", null, brl0(+x.custo || 0)), el("div", { class: "sb" }, Array.isArray(x.itensCusto) && x.itensCusto.length ? `${x.itensCusto.length} gasto${x.itensCusto.length === 1 ? "" : "s"} previsto${x.itensCusto.length === 1 ? "" : "s"}` : "custo bruto")),
      el("div", { class: "pl-sitd" }, sitSelect(col, x), el("button", { type: "button", class: "pl-dup", title: "Duplicar evento", "aria-label": "Duplicar " + x.nome, onclick: e => { e.stopPropagation(); duplicarEv(x); }, onkeydown: e => e.stopPropagation() }, "⧉")));
      return li; };
    if (F.evVer === "cal") { B.append(calAnual(L)); return; }
    if (F.evVer === "evento") {
      const G = new Map(); L.forEach(x => { const k = String(x.nome || "").trim().toLowerCase(); if (!G.has(k)) G.set(k, []); G.get(k).push(x); });
      const ul = el("ul", { class: "pl-rows" });
      [...G.values()].sort((a, b) => mesEv(a[0]) - mesEv(b[0])).forEach(g => { const at = g.filter(ativo), ms = new Set(at.map(mesEv));
        const st = SITUACOES[col].map(([k, n]) => [n, g.filter(x => etapa(x) === k).length]).filter(a => a[1]).map(a => `${a[1]} ${a[0].toLowerCase()}`).join(", ");
        const det = el("details", { class: "pl-grp" }, el("summary", null,
          el("div", null, el("div", { class: "nm" }, g[0].nome), el("div", { class: "sb" }, `${g[0].tipo || ""}${g[0].tipo ? ", " : ""}${g.length} ocorrência${g.length === 1 ? "" : "s"}`),
            el("div", { class: "pl-strip" }, ...MESES.map((m, i) => el("span", { class: ms.has(i + 1) ? "on" : "", title: m })))),
          el("div", { class: "c2" }, el("div", null, [...new Set(g.flatMap(x => x.ufs || []))].join(", ") || "—"), el("div", { class: "sb" }, [...new Set(g.map(x => x.cidade).filter(Boolean))].slice(0, 3).join(", "))),
          el("div", { class: "mo" }, el("div", null, brl0(soma(at.map(x => x.custo)))), el("div", { class: "sb" }, "custo bruto")),
          el("div", { class: "sb st" }, st)), el("ul", { class: "pl-rows in" }, ...g.map(linha)));
        ul.append(el("li", null, det)); });
      B.append(ul); return;
    }
    const by = {}; L.forEach(x => (by[mesEv(x)] = by[mesEv(x)] || []).push(x));
    B.append(el("p", { class: "pl-ref pl-dica" }, "Dica: arraste um evento para outro mês (aqui na lista ou na régua de meses lá em cima). O dia é mantido. Use ⧉ para duplicar um evento."));
    const meses = new Set(Object.keys(by).map(Number)); if (!F.evMes) for (let m = 1; m <= 12; m++) meses.add(m); else meses.add(F.evMes);
    [...meses].sort((a, b) => a - b).forEach(m => { const evs = by[m] || [];
      const sec = el("section", { class: "pl-month" + (evs.length ? "" : " vazio") }, el("h3", null, m ? cap(MESES_L[m - 1]) : "Sem mês", el("small", null, evs.length ? `${evs.length} ocorrência${evs.length === 1 ? "" : "s"}, ${brl0(soma(evs.filter(ativo).map(x => x.custo)))} de custo bruto` : "solte aqui para mover")),
        el("ul", { class: "pl-rows" }, ...evs.map(linha)));
      if (m) alvo(sec, m, moverEv);
      B.append(sec); });
  }

  /* calendário anual: 12 cartões de mês com o nome de cada item (eventos, ações). Bom para exportar e usar em apresentação */
  const COR_EV = { ideia: "--muted", negociacao: "--warn", confirmado: "--info", realizado: "--ok", cancelado: "--bad" };
  const COR_AC = { ideia: "--muted", planejando: "--warn", aprovado: "--info", executada: "--ok", cancelado: "--bad" };
  const itemEv = x => ({ m: mesEv(x), dia: x.data ? String(x.data).slice(8, 10) : "", nome: x.nome, sub: [(x.ufs || []).join(", "), x.cidade].filter(Boolean).join(" · ") || sitN("plan_eventos", etapa(x)),
    cor: COR_EV[etapa(x)] || "--muted", cancel: etapa(x) === "cancelado", tag: "Evento", k: "ev", ord: String(x.data || ""), ini: x.data || "", fim: x.dataFim || x.data || "", tit: `${x.nome} · ${sitN("plan_eventos", etapa(x))}`, abrir: () => form("plan_eventos", x) });
  const itemAc = x => ({ m: mesAc(x), dia: x.inicio ? String(x.inicio).slice(8, 10) : "", nome: x.nome, sub: (x.canais || []).map(canalN).join(", ") || tipoAcN(x.tipo) || sitN("plan_acoes", etapa(x)),
    cor: COR_AC[etapa(x)] || "--muted", cancel: etapa(x) === "cancelado", tag: "Ação", k: "ac", ord: String(x.inicio || "00"), ini: x.inicio || "", fim: x.fim || x.inicio || "", tit: `${x.nome} · ${sitN("plan_acoes", etapa(x))}`, abrir: () => form("plan_acoes", x) });
  /* calendário: visão Mês (grade de dias, como agenda) e visão Ano (12 meses com miniaturas e a lista de cada mês).
     itens: { m, dia, ini, fim, nome, sub, cor, k, tag, cancel, tit, abrir }. Itens sem dia aparecem como "sem dia definido". */
  const DOWS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const hojeISO = (() => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
  const isoD = (m, d) => `${ANO}-${pad(m)}-${pad(d)}`;
  // dias (do mês m) em que o item aparece: um dia, ou todos os dias de início a fim
  function diasDe(x, m){
    const ok = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
    if (!ok(x.ini)) return x.dia && +x.dia ? [+x.dia] : [];
    const a = new Date(x.ini + "T12:00:00"), b = new Date((ok(x.fim) && x.fim >= x.ini ? x.fim : x.ini) + "T12:00:00"), out = [];
    for (let d = new Date(a); d <= b && out.length < 62; d.setDate(d.getDate() + 1)) if (d.getFullYear() === ANO && d.getMonth() + 1 === m) out.push(d.getDate());
    return out;
  }
  function calendario(itens, { legenda, sel, unid, chave } = {}){
    chave = chave || "geral";
    const st = F.cal || (F.cal = {});
    const S = st[chave] || (st[chave] = { vis: "mes", m: hojeISO.slice(0, 4) === String(ANO) ? +hojeISO.slice(5, 7) : 1 });
    if (sel && S.sel !== sel) { S.m = sel; S.vis = "mes"; } S.sel = sel;
    const by = {}; itens.forEach(x => (by[x.m] = by[x.m] || []).push(x));
    const ordena = L => L.slice().sort((a, b) => (a.ord || "").localeCompare(b.ord || "") || a.nome.localeCompare(b.nome));
    const conta = n => `${n} ${(unid || ["item", "itens"])[n === 1 ? 0 : 1]}`;
    const chip = (x, cont) => el("button", { type: "button", class: "pc-it k-" + x.k + (x.cancel ? " cancel" : "") + (cont ? " cont" : ""), style: `--c:var(${x.cor})`, title: x.tit, onclick: x.abrir },
      x.tag ? el("span", { class: "pc-k" }, x.tag) : null, el("span", { class: "pc-n" }, x.nome));
    const linha = x => el("button", { type: "button", class: "pc-li k-" + x.k + (x.cancel ? " cancel" : ""), style: `--c:var(${x.cor})`, title: x.tit, onclick: x.abrir },
      el("span", { class: "pc-dd" }, x.dia ? x.dia : "—"), el("span", { class: "pc-tx" }, el("span", { class: "pc-nm" }, x.tag ? el("span", { class: "pc-k" }, x.tag) : null, x.nome), x.sub ? el("span", { class: "pc-sb" }, x.sub) : null));
    const ir = (vis, m) => { S.vis = vis; if (m) { S.m = m; S.dia = null; } render(); };

    // barra de controle: visão + navegação
    const nav = el("div", { class: "pc-bar" },
      el("div", { class: "pc-sw", role: "group", "aria-label": "Visão do calendário" },
        ...[["mes", "Mês"], ["ano", "Ano"]].map(([k, n]) => el("button", { type: "button", "aria-pressed": String(S.vis === k), class: S.vis === k ? "on" : "", onclick: () => ir(k) }, n))),
      S.vis === "mes" ? el("div", { class: "pc-nav" },
        el("button", { type: "button", class: "pc-ar", "aria-label": "Mês anterior", disabled: S.m <= 1 ? true : null, onclick: () => ir("mes", S.m - 1) }, "‹"),
        el("h4", { class: "pc-tt" }, `${cap(MESES_L[S.m - 1])} ${ANO}`),
        el("button", { type: "button", class: "pc-ar", "aria-label": "Próximo mês", disabled: S.m >= 12 ? true : null, onclick: () => ir("mes", S.m + 1) }, "›"),
        hojeISO.slice(0, 4) === String(ANO) ? el("button", { type: "button", class: "pc-hj", onclick: () => ir("mes", +hojeISO.slice(5, 7)) }, "Hoje") : null)
      : el("h4", { class: "pc-tt" }, `Ano de ${ANO}`),
      el("span", { class: "pc-ct" }, S.vis === "mes" ? conta((by[S.m] || []).filter(x => !x.cancel).length) + " no mês" : conta(itens.filter(x => x.m && !x.cancel).length) + " no ano"));

    let corpo;
    if (S.vis === "mes") {
      const m = S.m, L = ordena(by[m] || []), lead = (new Date(ANO, m - 1, 1).getDay() + 6) % 7, nd = new Date(ANO, m, 0).getDate(), ant = new Date(ANO, m - 1, 0).getDate();
      const semDia = [], comDia = [];
      L.forEach(x => { const ds = diasDe(x, m); if (ds.length) comDia.push({ x, a: ds[0], b: ds[ds.length - 1] }); else semDia.push(x); });
      // mais longos primeiro, depois por dia de início: as barras de vários dias ficam em cima
      comDia.sort((p, q) => p.a - q.a || (q.b - q.a) - (p.b - p.a));
      const MAXL = 4, semanas = Math.ceil((lead + nd) / 7), sel2 = S.dia && S.dia <= nd ? S.dia : null;
      const grade = el("div", { class: "pc-grid", role: "grid", "aria-label": `${cap(MESES_L[m - 1])} de ${ANO}` },
        el("div", { class: "pc-dws", role: "row" }, ...DOWS.map((d, i) => el("div", { class: "pc-dw" + (i >= 5 ? " we" : ""), role: "columnheader" }, d))));
      for (let w = 0; w < semanas; w++) {
        const ini = w * 7 - lead + 1, fimW = ini + 6;   // dias do mês nesta semana (podem ser <1 ou >nd)
        const fundo = el("div", { class: "pc-wbg" }), evs = el("div", { class: "pc-wev" });
        for (let c = 0; c < 7; c++) { const d = ini + c, dentro = d >= 1 && d <= nd, iso = dentro ? isoD(m, d) : "";
          fundo.append(el("div", { class: "pc-d" + (c >= 5 ? " we" : "") + (dentro ? "" : " fora") + (iso === hojeISO ? " hj" : "") + (sel2 === d ? " sel" : ""), role: "gridcell" },
            el("span", { class: "pc-num" }, dentro ? d : d < 1 ? ant + d : d - nd))); }
        // faixas desta semana, distribuídas em linhas sem sobreposição
        const lanes = [], extra = Array(7).fill(0);
        comDia.filter(o => o.a <= fimW && o.b >= ini).forEach(o => {
          const c0 = Math.max(o.a, ini) - ini, c1 = Math.min(o.b, fimW) - ini;
          let li = lanes.findIndex(oc => oc.every((v, c) => c < c0 || c > c1 || !v));
          if (li < 0 && lanes.length < MAXL) { lanes.push(Array(7).fill(false)); li = lanes.length - 1; }
          if (li < 0) { for (let c = c0; c <= c1; c++) extra[c]++; return; }
          for (let c = c0; c <= c1; c++) lanes[li][c] = true;
          const b = chip(o.x); b.classList.add("seg"); if (o.a < ini) b.classList.add("ant"); if (o.b > fimW) b.classList.add("dep");
          b.style.gridColumn = `${c0 + 1} / span ${c1 - c0 + 1}`; b.style.gridRow = String(li + 1);
          evs.append(b);
        });
        extra.forEach((n, c) => { if (n) evs.append(el("button", { type: "button", class: "pc-mais", style: `grid-column:${c + 1};grid-row:${MAXL + 1}`, onclick: () => { S.dia = ini + c; render(); } }, `+${n} mais`)); });
        grade.append(el("div", { class: "pc-wk", role: "row" }, fundo, evs));
      }
      // agenda (lista por dia): é a visão do celular; no computador mostra o dia escolhido em "+ mais"
      const porIni = {}; comDia.forEach(o => (porIni[o.a] = porIni[o.a] || []).push(o));
      const diaLin = d => { const dw = (lead + d - 1) % 7;
        return el("div", { class: "pc-agd" + (isoD(m, d) === hojeISO ? " hj" : "") }, el("div", { class: "pc-agn" }, el("b", null, d), el("span", null, DOWS[dw])),
          el("div", { class: "pc-agl" }, ...(porIni[d] || []).map(o => { const li = linha(o.x); if (o.b > o.a) li.querySelector(".pc-tx").append(el("span", { class: "pc-sb" }, `até ${pad(o.b)}/${pad(m)}`)); return li; }))); };
      const dias = Object.keys(porIni).map(Number).sort((a, b) => a - b);
      const agenda = el("div", { class: "pc-ag" }, ...dias.map(diaLin), !dias.length && !semDia.length ? el("p", { class: "pc-vz" }, `Nada programado em ${MESES_L[m - 1]}.`) : null);
      const doDia = sel2 ? comDia.filter(o => o.a <= sel2 && o.b >= sel2) : [];
      const painelDia = sel2 ? el("div", { class: "pc-dia" }, el("div", { class: "pc-diah" }, el("b", null, `${sel2} de ${MESES_L[m - 1]}`), el("button", { type: "button", class: "pc-x", "aria-label": "Fechar a lista do dia", onclick: () => { S.dia = null; render(); } }, "×")),
        ...doDia.map(o => linha(o.x))) : null;
      const sem = semDia.length ? el("div", { class: "pc-sem" }, el("span", { class: "pc-semt" }, `Sem dia definido (${semDia.length})`), el("div", { class: "pc-seml" }, ...semDia.map(x => chip(x)))) : null;
      corpo = el("div", { class: "pc-mes" }, sem, grade, painelDia, agenda);
    } else {
      corpo = el("div", { class: "pc-ano" }, ...MESES_L.map((nm, i) => { const m = i + 1, L = ordena(by[m] || []), n = L.filter(x => !x.cancel).length;
        const lead = (new Date(ANO, i, 1).getDay() + 6) % 7, nd = new Date(ANO, m, 0).getDate(), marc = {};
        L.forEach(x => diasDe(x, m).forEach(d => (marc[d] = marc[d] || []).push(x)));
        const mini = el("div", { class: "pc-mini", "aria-hidden": "true" }, ...DOWS.map(d => el("span", { class: "pc-mdw" }, d[0])), ...Array.from({ length: lead }, () => el("span")),
          ...Array.from({ length: nd }, (_, j) => { const its = marc[j + 1] || []; return el("span", { class: "pc-md" + (its.some(x => x.k === "ev") ? " ev" : its.length ? " ac" : "") + (isoD(m, j + 1) === hojeISO ? " hj" : "") }, j + 1); }));
        return el("section", { class: "pc-mo" + (sel === m ? " sel" : "") },
          el("button", { type: "button", class: "pc-moh", onclick: () => ir("mes", m), title: `Abrir ${MESES_L[i]} na visão Mês` }, el("span", null, cap(nm)), el("small", null, L.length ? conta(n) : "")),
          mini, L.length ? el("div", { class: "pc-mol" }, ...L.map(linha)) : el("p", { class: "pc-vz" }, "Nada programado"));
      }));
    }
    const semMes = by[0] || [];
    return el("div", { class: "pl-calw pc" }, nav, legenda || null, corpo, semMes.length ? el("p", { class: "pl-who" }, `${Central.pl(semMes.length, "item", "itens")} sem mês ${semMes.length === 1 ? "não aparece" : "não aparecem"} no calendário.`) : null);
  }
  const legSit = (col, cores) => el("div", { class: "pl-calleg" }, ...SITUACOES[col].map(([k, n]) => el("span", null, el("i", { style: `background:var(${cores[k]})` }), n)));
  function calAnual(L){
    return calendario(L.map(itemEv).map(x => Object.assign(x, { tag: null })), { chave: "eventos", legenda: legSit("plan_eventos", COR_EV), sel: F.evMes, unid: ["evento", "eventos"] });
  }

  /* ---------- ações promocionais (campanhas comerciais para o cliente, mês a mês) ---------- */
  function acoes(B){
    const col = "plan_acoes";
    const vals = Array(12).fill(0), conf = Array(12).fill(0), cont = Array(12).fill(0);
    D.acoes.filter(ativo).forEach(x => { const m = mesAc(x); if (m) { vals[m - 1] += +x.custo || 0; cont[m - 1]++; if (firme(col)(x)) conf[m - 1] += +x.custo || 0; } });
    B.append(regua({ titulo: `Ações promocionais ${ANO}`, lede: "Campanhas comerciais para o cliente, mês a mês: aniversário, queima de estoque, datas sazonais, ações com indústrias. Barras = custo previsto de cada mês. Tudo aqui ainda é planejamento: o custo só vira verba oficial depois que o gerente aprova e envia para Metas e custos.",
      vals, conf, cont, unid: ["ação", "ações"], legenda: true, sel: F.acMes, onSel: m => { F.acMes = m; render(); }, acoes: [btnNovo("+ Cadastrar ação", () => form(col, null))] }));
    const L0 = D.acoes.filter(ativo), K = D.acoes.filter(firme(col));
    const cus = soma(L0.map(x => x.custo)), vb = soma(L0.map(x => x.verba)), mv = soma(L0.map(x => x.metaVendas));
    const meses = new Set(L0.map(mesAc).filter(Boolean)).size;
    B.append(totais([[String(L0.length), "ações planejadas"], [`${meses}/12`, "meses com ação"], [curto(cus), "custo previsto", "net"], [curto(vb), "verba de indústrias/parceiros"],
      [curto(soma(K.map(x => x.custo))), `aprovado (${K.length} ${K.length === 1 ? "ação" : "ações"})`], [curto(mv), "meta de vendas somada"]]));
    const temF = F.acMes || F.acSit || F.acCanal;
    B.append(el("div", { class: "pl-filters" }, el("span", { class: "pl-who" }, "Ver"), seg([["mes", "Por mês"], ["cal", "Calendário anual"]], F.acVer, v => { F.acVer = v; render(); }),
      filtro("Situação", SITUACOES[col], F.acSit, v => { F.acSit = v; render(); }), filtro("Canal", CANAIS, F.acCanal, v => { F.acCanal = v; render(); }),
      temF ? el("button", { type: "button", class: "pl-link", onclick: () => { F.acMes = null; F.acSit = F.acCanal = ""; render(); } }, "Limpar filtros") : null));
    const L = D.acoes.filter(x => (!F.acMes || mesAc(x) === F.acMes) && (!F.acSit || etapa(x) === F.acSit) && (!F.acCanal || (x.canais || []).includes(F.acCanal)))
      .sort((a, b) => mesAc(a) - mesAc(b) || String(a.inicio || "").localeCompare(String(b.inicio || "")) || String(a.nome).localeCompare(b.nome));
    if (F.acVer === "cal") { B.append(calendario(L.map(itemAc).map(x => Object.assign(x, { tag: null })), { chave: "acoes", legenda: legSit(col, COR_AC), sel: F.acMes, unid: ["ação", "ações"] })); return; }
    if (!L.length) { B.append(el("div", { class: "pl-empty" }, D.acoes.length ? "Nenhuma ação com esses filtros." : "Nenhuma ação cadastrada ainda. Ex.: Janeiro · Aniversário da Lopes (tabloide, post no Instagram, sorteio, spot de rádio); Fevereiro · Zera Estoque.")); return; }
    const per = x => x.inicio ? (x.fim && x.fim !== x.inicio ? `${fd(x.inicio).slice(0, 5)} a ${fd(x.fim).slice(0, 5)}` : fd(x.inicio).slice(0, 5)) : "data a definir";
    const linha = x => el("li", { class: "pl-row pl-acrow" + (etapa(x) === "cancelado" ? " cancel" : ""), tabindex: "0", onclick: () => form(col, x), onkeydown: e => { if (e.key === "Enter") form(col, x); } },
      el("div", null, el("div", { class: "nm" }, x.nome), el("div", { class: "sb" }, [tipoAcN(x.tipo), per(x)].filter(Boolean).join(" · ")),
        (x.canais || []).length ? el("div", { class: "pl-chips" }, ...(x.canais || []).map(k => el("span", null, canalN(k)))) : null),
      el("div", { class: "c3" }, el("div", null, x.dri || "Sem responsável"), el("div", { class: "sb" }, x.publico || "responsável")),
      el("div", { class: "mo" }, el("div", null, brl0(+x.custo || 0)), el("div", { class: "sb" }, x.metaVendas ? `meta ${curto(x.metaVendas)}` : `centro ${cenAc(x)}`)), sitSelect(col, x));
    const by = {}; L.forEach(x => (by[mesAc(x)] = by[mesAc(x)] || []).push(x));
    Object.keys(by).map(Number).sort((a, b) => a - b).forEach(m => { const it = by[m];
      B.append(el("section", { class: "pl-month" }, el("h3", null, m ? cap(MESES_L[m - 1]) : "Sem mês", el("small", null, `${it.length} ação${it.length === 1 ? "" : "ões"}, ${brl0(soma(it.filter(ativo).map(x => x.custo)))} previsto`)),
        el("ul", { class: "pl-rows" }, ...it.map(linha)))); });
  }

  /* ---------- brindes (como no calendário de eventos: cada item tem uma ou mais compras) ---------- */
  const ICPS = [["001", "001 Dono"], ["002", "002 Gerente/Comprador"], ["003", "003 Vendedor de loja"], ["004", "004 Especificador"], ["interno", "Time interno"]];
  const icpN = k => (ICPS.find(i => i[0] === k) || [k, k])[1];
  const bid = x => x.itemId || x.id;
  const gruposBr = L => { const m = new Map(); L.forEach(x => { const k = bid(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); m.forEach(a => a.sort((p, q) => mesBr(p) - mesBr(q) || (+p.ordem || 0) - (+q.ordem || 0))); return m; };
  const seriesEv = () => { const m = new Map(); D.eventos.forEach(e => { const k = String(e.nome || "").trim(); if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(e); }); return m; };
  const lbl = (t, i, cls, extra) => el("label", { class: cls || "" }, t, i, extra || null);

  function brindes(B){
    const c = cfg(), col = "plan_brindes";
    const vals = Array(12).fill(0), conf = Array(12).fill(0), cont = Array(12).fill(0);
    D.brindes.filter(ativo).filter(em23).forEach(x => { const m = mesBr(x); if (m) { vals[m - 1] += totBr(x); cont[m - 1]++; if (firme(col)(x)) conf[m - 1] += totBr(x); } });
    B.append(regua({ titulo: `Brindes ${ANO}`, lede: "Lance cada brinde que pretende comprar, com quantidade, custo e o mês em que será pago. A régua mostra quanto a conta 200023 precisa em cada mês; a parte laranja já foi aprovada pelo gerente.",
      vals, conf, cont, unid: ["compra", "compras"], legenda: true, sel: F.brMes, onSel: m => { F.brMes = m; render(); }, acoes: [btnNovo("Lançar brinde", () => formBrinde(null))] }));
    const A = D.brindes.filter(ativo), A23 = A.filter(em23), bruto = soma(A23.map(totBr)), verba = soma(A23.map(x => x.verba)), dez = soma(A23.filter(x => mesBr(x) === 12).map(totBr));
    const fora = soma(A.filter(x => !em23(x)).map(totBr)), K = soma(A23.filter(firme(col)).map(totBr)), base = c.base2026["200023"] || [0, 0];
    B.append(totais([[`${gruposBr(A).size} / ${A.length}`, "itens / compras"], [curto(bruto), "a orçar na 200023"], [curto(verba), "verba de indústria"], [curto(Math.max(0, bruto - verba)), "líquido 200023", "net"],
      [curto(K), "já aprovado"], [bruto ? Central.pct1(dez / bruto * 100) + "%" : "—", "pago em dezembro"], [curto(fora), "fora da 200023"]]));
    B.append(el("p", { class: "pl-ref" }, el("b", null, `Referência ${ANO - 1}: ${brl0(base[0])} planejados`), ` na conta 200023 (${brl0(base[1])} realizados até setembro), com 70% concentrados em dezembro. A régua considera o mês de pagamento, não o de uso. Brindes já incluídos no custo de um evento aparecem na lista, mas não somam na 200023.`));
    const temF = F.brMes || F.brSit || F.brFin || F.brConta;
    B.append(el("div", { class: "pl-filters" }, el("span", { class: "pl-who" }, "Ver"), seg([["mes", "Por mês de pagamento"], ["item", "Por item"]], F.brVer, v => { F.brVer = v; render(); }),
      filtro("Finalidade", FIN.map(f => [f, f]), F.brFin, v => { F.brFin = v; render(); }), filtro("Situação", SITUACOES[col], F.brSit, v => { F.brSit = v; render(); }), filtro("Conta", CONTAS_BR, F.brConta, v => { F.brConta = v; render(); }),
      temF ? el("button", { type: "button", class: "pl-link", onclick: () => { F.brMes = null; F.brSit = F.brFin = F.brConta = ""; render(); } }, "Limpar filtros") : null));
    if (!D.brindes.length) { B.append(el("div", { class: "pl-empty" }, "Nenhum brinde lançado ainda. Um bom começo são os kits dos eventos do calendário: vincule o evento e use \"Puxar do evento\".", el("br"), el("br"), btnNovo("Lançar o primeiro brinde", () => formBrinde(null)))); return; }
    const L = D.brindes.filter(x => (!F.brMes || mesBr(x) === F.brMes) && (!F.brSit || etapa(x) === F.brSit) && (!F.brFin || x.finalidade === F.brFin) && (!F.brConta || (x.conta || "200023") === F.brConta))
      .sort((a, b) => mesBr(a) - mesBr(b) || String(a.descricao).localeCompare(b.descricao));
    if (!L.length) { B.append(el("div", { class: "pl-empty" }, "Nenhuma compra com esses filtros.")); return; }
    const todos = gruposBr(D.brindes);
    const contaN = x => (CONTAS_BR.find(k => k[0] === (x.conta || "200023")) || ["", "Outra conta"])[1];
    const fotosDe = x => { const g = todos.get(bid(x)) || [x], f = (g.find(d => Array.isArray(d.fotos) && d.fotos.length) || {}).fotos || [];
      return f.length ? el("button", { type: "button", class: "pl-thumbs", title: "Ver as fotos", "aria-label": `Ver ${f.length} foto${f.length === 1 ? "" : "s"} do brinde`,
        onclick: e => { e.stopPropagation(); Anexos.ver(f, 0); }, onkeydown: e => e.stopPropagation() }, ...f.slice(0, 3).map(o => el("img", { src: o.thumb, alt: "" }))) : null; };
    const orcChip = x => { const g = todos.get(bid(x)) || [x], n = ((g.find(d => Array.isArray(d.orcamentosArq) && d.orcamentosArq.length) || {}).orcamentosArq || []).length;
      return n ? el("span", { class: "pl-chip orc", title: "Orçamentos anexados" }, `📎 ${n} orçamento${n === 1 ? "" : "s"}`) : null; };
    const linha = x => { const g = todos.get(bid(x)) || [x], n = g.length, pos = g.indexOf(x) + 1;
      return el("li", { class: "pl-row" + (etapa(x) === "cancelado" ? " cancel" : ""), tabindex: "0", onclick: () => formBrinde(x), onkeydown: e => { if (e.key === "Enter") formBrinde(x); } },
        el("div", { class: "pl-bnm" }, fotosDe(x), el("div", null, el("div", { class: "nm" }, x.descricao), el("div", { class: "sb" }, [x.finalidade, x.evento].filter(Boolean).join(", ")),
          el("div", { class: "pl-chips" }, orcChip(x), n > 1 ? el("span", { class: "pl-chip serie" }, `${pos} de ${n}`) : null, x.mesUso ? el("span", { class: "pl-chip" }, `uso em ${MESES[x.mesUso - 1]}`) : null, ...(x.icps || []).map(i => el("span", { class: "pl-chip" }, icpN(i)))))),
        el("div", { class: "c2" }, el("div", null, `${x.quantidade != null ? (+x.quantidade).toLocaleString("pt-BR") : "—"} × ${brl(x.custoUnit)}`), el("div", { class: "sb" }, x.fornecedor || "Fornecedor a definir")),
        el("div", { class: "c3" }, el("div", null, contaN(x)), em23(x) ? null : el("div", { class: "pl-out" }, "não soma na 200023")),
        el("div", { class: "mo" }, el("div", null, brl(totBr(x))), el("div", { class: "sb" }, x.verba ? "líquido " + brl(liqBr(x)) : "")), sitSelect(col, x)); };
    if (F.brVer === "item") {
      const gs = [...gruposBr(L).values()], byF = {};
      gs.forEach(g => { const f = g[0].finalidade || "Outro"; (byF[f] = byF[f] || []).push(g); });
      FIN.concat(Object.keys(byF).filter(f => !FIN.includes(f))).filter(f => byF[f]).forEach(f => { const G = byF[f];
        B.append(el("section", { class: "pl-month" }, el("h3", null, f, el("small", null, `${G.length} ite${G.length === 1 ? "m" : "ns"}, ${brl(soma(G.flat().filter(ativo).filter(em23).map(totBr)))} na 200023`)),
          el("ul", { class: "pl-rows" }, ...G.map(g => { const at = g.filter(ativo), ms = new Set(at.map(mesBr)), r = g[0];
            return el("li", null, el("details", { class: "pl-grp" }, el("summary", null,
              el("div", { class: "pl-bnm" }, fotosDe(r), el("div", null, el("div", { class: "nm" }, r.descricao), el("div", { class: "sb" }, `${g.length} compra${g.length === 1 ? "" : "s"}${r.evento ? ", " + r.evento : ""}`), el("div", { class: "pl-chips" }, orcChip(r)),
                el("div", { class: "pl-strip", "aria-label": "Meses de pagamento" }, ...MESES.map((m, i) => el("span", { class: ms.has(i + 1) ? "on" : "", title: m }))))),
              el("div", { class: "c2" }, el("div", null, `${soma(at.map(x => x.quantidade)).toLocaleString("pt-BR")} unidades`), el("div", { class: "sb" }, r.fornecedor || "Fornecedor a definir")),
              el("div", { class: "c3" }, el("div", null, r.dri || "Sem responsável"), el("div", { class: "sb" }, "responsável")),
              el("div", { class: "mo" }, el("div", null, brl(soma(at.map(totBr)))), el("div", { class: "sb" }, em23(r) ? "200023" : "fora da 200023"))), el("ul", { class: "pl-rows in" }, ...g.map(linha)))); }))));
      });
      return;
    }
    const by = {}; L.forEach(x => (by[mesBr(x)] = by[mesBr(x)] || []).push(x));
    Object.keys(by).map(Number).sort((a, b) => a - b).forEach(m => { const rs = by[m];
      B.append(el("section", { class: "pl-month" }, el("h3", null, m ? cap(MESES_L[m - 1]) : "Sem mês de pagamento", el("small", null, `${rs.length} compra${rs.length === 1 ? "" : "s"}, ${brl(soma(rs.filter(ativo).filter(em23).map(totBr)))} na 200023`)),
        el("ul", { class: "pl-rows" }, ...rs.map(linha)))); });
  }

  /* formulário do brinde: dados do item + uma linha por compra */
  function formBrinde(x){
    const col = "plan_brindes", Fm = $("plForm"); Fm.textContent = ""; Fm.className = "pl-panel wide";
    const g = x ? (gruposBr(D.brindes).get(bid(x)) || [x]) : [];
    const temFirme = g.some(firme(col)), travItem = !admin && temFirme;
    const v = x ? g[0] : { finalidade: F.brFin || FIN[0], conta: F.brConta || "200023" };
    const bd = el("div", { class: "bd" });
    const inp = (k, a) => { const i = el("input", Object.assign({ type: "text", value: v[k] != null ? String(v[k]) : "" }, a || {})); if (travItem) i.readOnly = true; return i; };
    const sel = (k, opts) => { const s = el("select", null, ...opts.map(([a, b]) => el("option", { value: String(a) }, b))); s.value = v[k] != null ? String(v[k]) : String(opts[0][0]); if (travItem) s.disabled = true; return s; };
    const evs = [...seriesEv().entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, L]) => [k, `${k} (${L.length} ${L.length === 1 ? "edição" : "edições"})`]);
    if (v.evento && !evs.some(e => e[0] === v.evento)) evs.push([v.evento, v.evento + " (não está no calendário)"]);
    const I = { descricao: inp("descricao", { maxlength: "140", placeholder: "Ex.: Kit Feirão (ecobag, squeeze e caneta)" }), finalidade: sel("finalidade", FIN.map(f => [f, f])), conta: sel("conta", CONTAS_BR),
      evento: sel("evento", [["", "Nenhum"]].concat(evs)), fornecedor: inp("fornecedor", { maxlength: "120" }), prazo: inp("prazo", { inputmode: "numeric", placeholder: "Ex.: 30" }),
      dri: inp("dri", { maxlength: "80", placeholder: "Um nome só" }), obs: el("textarea", { maxlength: "1500" }, v.obs || "") };
    const icps = el("div", { class: "pl-checks" }, ...ICPS.map(([k, n]) => { const cb = el("input", { type: "checkbox", value: k }); cb.checked = (v.icps || []).includes(k); if (travItem) cb.disabled = true; return el("label", null, cb, n); }));
    // fotos do brinde (até 3): a imagem inteira vai para a pasta privada de anexos no Drive; o item guarda uma miniatura pequena para os cartões
    let fotos = Array.isArray(v.fotos) ? v.fotos.map(f => Object.assign({}, f)) : []; const fotosFora = [];
    const fotoBox = el("div", { class: "pl-fotos w2" });
    const miniatura = file => new Promise((ok, erro) => { const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => { const L = 160, k = Math.min(1, L / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g2 = c.getContext("2d"); g2.fillStyle = "#fff"; g2.fillRect(0, 0, c.width, c.height); g2.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", .72)); };
      img.onerror = () => { URL.revokeObjectURL(u); erro(new Error("Não foi possível ler esta imagem.")); }; img.src = u; });
    const abrirFoto = f => Anexos.ver(fotos, Math.max(0, fotos.indexOf(f)));   // abre na própria página, com setas entre as fotos
    function desenhaFotos(){ fotoBox.textContent = "";
      fotos.forEach((f, i) => fotoBox.append(el("div", { class: "pl-foto" },
        el("button", { type: "button", class: "pl-foto-img", title: "Ver a foto ampliada", onclick: () => abrirFoto(f) }, el("img", { src: f.thumb, alt: `Foto ${i + 1} do brinde` })),
        travItem ? null : el("button", { type: "button", class: "pl-foto-x", "aria-label": `Remover a foto ${i + 1}`, title: "Remover", onclick: () => { fotosFora.push(f); fotos.splice(i, 1); desenhaFotos(); } }, "×"))));
      if (!travItem && fotos.length < 3) { const inp = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", "aria-label": "Adicionar foto do brinde" });
        const lb = el("label", { class: "pl-foto pl-foto-add" }, el("span", null, "+"), el("small", null, "Adicionar foto"), inp);
        inp.addEventListener("change", async () => { const file = inp.files && inp.files[0]; inp.value = ""; if (!file) return;
          if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast("Envie uma foto em JPG, PNG ou WEBP."); return; }
          lb.classList.add("enviando"); lb.querySelector("small").textContent = "Enviando…";
          try { const thumb = await miniatura(file), a = await Anexos.enviar(file, "brinde: " + (I.descricao.value.trim() || "sem nome"));
            fotos.push({ id: a.id, nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, por: a.por, em: a.em, thumb }); }
          catch (e) { toast((e && e.message) || "Não foi possível enviar a foto."); }
          desenhaFotos(); });
        fotoBox.append(lb); }
      if (!fotos.length && travItem) fotoBox.append(el("p", { class: "pl-hint2" }, "Sem fotos."));
    }
    desenhaFotos();
    // orçamentos recebidos do fornecedor (PDF ou imagem): mesma pasta privada de anexos; num brinde já salvo, a lista é gravada na hora em todas as compras
    let orcArq = Array.isArray(v.orcamentosArq) ? v.orcamentosArq.slice() : [];
    const orcBox = el("div", { class: "w2" }, Anexos.widget({ podeEditar: !travItem, ref: "orçamento de brinde: " + (v.descricao || "novo brinde"),
      aceita: "application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp", titulo: "Enviar orçamento (PDF ou imagem)",
      dica: "Proposta do fornecedor, print do WhatsApp ou e-mail · até 10 MB", aviso: toast,
      lista: () => orcArq,
      salvar: async L => { orcArq = L; if (g.length) for (const d of g) { if (!admin && firme(col)(d)) continue; await C[col].doc(d.id).update({ orcamentosArq: L }); } } }));
    const evHint = el("span", { class: "pl-evh" });
    const upHint = () => { const s = seriesEv().get(I.evento.value); if (!s) { evHint.textContent = ""; return; } const at = s.filter(ativo), pub = soma(at.map(e => e.publico));
      evHint.textContent = `${at.length} ${at.length === 1 ? "edição ativa" : "edições ativas"} em ${[...new Set(at.map(e => MESES[mesEv(e) - 1]))].join(", ")}. Público total informado: ${pub ? pub.toLocaleString("pt-BR") : "não informado"}.`; };
    I.evento.addEventListener("change", upHint); upHint();
    const lista = el("div", { class: "pl-compras w2" }), prev = el("p", { class: "pl-prev w2" }), err = el("p", { class: "pl-err", hidden: true });
    const mOpts = [["", "Escolha"]].concat(mesesOpt);
    const vv = i => i.value.trim() === "" ? null : lerR(i.value);
    const offset = () => Math.ceil((Math.round(lerR(I.prazo.value)) || 0) / 30);
    const ler = n => { const R = n._R; return { mesPagamento: +R.mp.value || null, mesUso: +R.mu.value || null, quantidade: R.qtd.value.trim() === "" ? null : Math.round(lerR(R.qtd.value)), custoUnit: vv(R.unit), adicionais: vv(R.add), verba: vv(R.verba), etapa: R.st.value }; };
    const rows = () => [...lista.children].map(ler);
    const renum = () => [...lista.children].forEach((n, i) => n.querySelector(".num").textContent = "Compra " + (i + 1));
    function upd(){
      [...lista.children].forEach(n => { n._R.tot.textContent = ""; n._R.tot.append("Total ", el("strong", null, brl(totBr(ler(n))))); });
      const rs = rows().filter(ativo), t = soma(rs.map(totBr)), vb = soma(rs.map(r => r.verba)), q = soma(rs.map(r => r.quantidade));
      prev.textContent = `${rs.length} ${rs.length === 1 ? "compra ativa" : "compras ativas"}, ${q.toLocaleString("pt-BR")} unidades. Total ${brl(t)}${vb ? `, verba de indústria ${brl(vb)}, líquido ${brl(Math.max(0, t - vb))}` : ""}.${I.conta.value === "200023" ? "" : " Este item não soma na conta 200023."}`;
    }
    function addRow(o, doc){
      o = o || {};
      const trav = !admin && doc && firme(col)(doc);
      const s = (opts, val) => { const e = el("select", null, ...opts.map(([a, b]) => el("option", { value: String(a) }, b))); e.value = val != null ? String(val) : ""; if (trav) e.disabled = true; return e; };
      const mo = val => { const e = el("input", { type: "text", class: "money", inputmode: "decimal", placeholder: "0,00", value: val != null && val !== "" ? num(val) : "" }); if (trav) e.readOnly = true; return e; };
      const et = o.etapa || "ideia";
      const R = { mp: s(mOpts, o.mesPagamento), mu: s(mOpts, o.mesUso), qtd: el("input", { type: "text", inputmode: "numeric", value: o.quantidade != null ? String(o.quantidade) : "" }),
        unit: mo(o.custoUnit), add: mo(o.adicionais), verba: mo(o.verba), tot: el("span", { class: "pl-ctot" }),
        st: el("select", null, ...SITUACOES[col].map(([k, n]) => el("option", { value: k, disabled: !admin && FIRMES[col].includes(k) && k !== et ? true : null }, n + (!admin && FIRMES[col].includes(k) ? " (gerente)" : "")))) };
      R.st.value = et; if (trav) { R.qtd.readOnly = true; R.st.disabled = true; }
      const n = el("div", { class: "pl-compra" + (trav ? " trav" : "") },
        el("div", { class: "hd" }, el("b", { class: "num" }), trav ? el("span", { class: "pl-who" }, "🔒 aprovada pelo gerente")
          : el("button", { type: "button", class: "pl-link", onclick: () => { if (lista.children.length <= 1) { toast("O brinde precisa de pelo menos uma compra."); return; } n.remove(); renum(); upd(); } }, "Remover")),
        el("div", { class: "g" }, lbl("Mês de pagamento", R.mp), lbl("Mês de uso", R.mu), lbl("Quantidade", R.qtd), lbl("Custo unitário (R$)", R.unit),
          lbl("Adicionais (R$)", R.add, null, el("small", null, "frete, arte, gravação")), lbl("Verba de indústria (R$)", R.verba), lbl("Situação", R.st), R.tot));
      R.mu.addEventListener("change", () => { if (!R.mp.value && R.mu.value) R.mp.value = String(Math.max(1, +R.mu.value - offset())); });
      n._R = R; n._doc = doc || null; lista.append(n); renum(); return n;
    }
    const limpaVazias = () => [...lista.children].filter(n => !n._doc && !n._R.mp.value && !n._R.qtd.value.trim()).forEach(n => { if (lista.children.length > 1) n.remove(); });
    const last = () => { const r = rows(); return r[r.length - 1] || {}; };
    const tools = el("div", { class: "pl-tools w2" },
      el("button", { type: "button", class: "pl-btn", onclick: () => { const l = last(); addRow({ ...l, mesPagamento: l.mesPagamento ? Math.min(12, l.mesPagamento + 1) : null, mesUso: l.mesUso ? Math.min(12, l.mesUso + 1) : null, etapa: "ideia" }); upd(); } }, "+ Nova compra"),
      el("button", { type: "button", class: "pl-btn", onclick: () => {
        const s = seriesEv().get(I.evento.value); if (!s) { toast("Escolha primeiro o evento vinculado."); I.evento.focus(); return; }
        const l = last(), off = offset(), at = s.filter(ativo), usados = new Set(rows().map(r => r.mesUso + "|" + r.quantidade));
        limpaVazias(); if (lista.children.length === 1 && !lista.children[0]._doc && !lista.children[0]._R.mp.value && !lista.children[0]._R.qtd.value.trim()) lista.children[0].remove();
        let k = 0; at.forEach(e => { const m = mesEv(e), key = m + "|" + (e.publico != null ? e.publico : null); if (usados.has(key)) return;
          addRow({ mesUso: m, mesPagamento: Math.max(1, m - off), quantidade: e.publico != null ? e.publico : null, custoUnit: l.custoUnit != null ? l.custoUnit : null, etapa: "ideia" }); k++; });
        if (!lista.children.length) addRow({}); renum(); upd();
        const sem = at.filter(e => !e.publico).length;
        toast(k ? `${k} ${k === 1 ? "compra criada" : "compras criadas"}${sem ? `, ${sem} sem público informado` : ""}` : "As edições do evento já estão lançadas");
        if (off && at.some(e => mesEv(e) - off < 1)) setTimeout(() => toast("Alguma edição precisaria ser paga ainda em 2026. Ajuste o mês de pagamento dela."), 2900);
      } }, "Puxar do evento"),
      el("button", { type: "button", class: "pl-btn", onclick: () => { const l = last(), have = new Set(rows().map(r => r.mesPagamento).filter(Boolean)); let k = 0;
        for (let m = 1; m <= 12; m++) if (!have.has(m)) { addRow({ ...l, mesPagamento: m, mesUso: m, etapa: "ideia" }); k++; }
        limpaVazias(); renum(); upd(); toast(k ? `${k} ${k === 1 ? "mês adicionado" : "meses adicionados"}` : "Já há compra em todos os meses"); } }, "Repetir todo mês"),
      el("button", { type: "button", class: "pl-btn", onclick: () => { const ns = [...lista.children]; if (ns.length < 2) return; const u = ns[0]._R.unit.value; ns.slice(1).forEach(n => { if (!n._R.unit.readOnly) n._R.unit.value = u; }); upd(); toast("Custo unitário copiado"); } }, "Copiar custo unitário da 1ª para todas"));
    if (travItem) bd.append(el("p", { class: "pl-lock" }, "🔒 Este brinde tem compra aprovada pelo gerente: os dados do item e as compras aprovadas ficam travados. Você ainda pode lançar novas compras e alterar as que estão em ideia ou cotação."));
    else if (!admin) bd.append(el("p", { class: "pl-lock" }, "Você pode lançar e editar o brinde; só o gerente aprova a compra."));
    bd.append(el("h3", { class: "pl-leg" }, "Item"), el("p", { class: "pl-hint2" }, "Estes campos valem para todas as compras do item."),
      lbl("Descrição do brinde *", I.descricao, "w2"), lbl("Finalidade", I.finalidade), lbl("Conta contábil", I.conta), lbl("Evento vinculado", I.evento, "w2", evHint),
      lbl("Fornecedor", I.fornecedor), lbl("Prazo de produção (dias)", I.prazo), lbl("Responsável (DRI)", I.dri), el("div", { class: "w2 pl-fl" }, el("span", null, "Para quem"), icps),
      el("h3", { class: "pl-leg" }, "Fotos do brinde"), el("p", { class: "pl-hint2" }, "Envie de 2 a 3 fotos para mostrar como é o brinde cotado (até 3). Clique numa foto para ver ampliada. Só quem tem login na Central abre as imagens."), fotoBox,
      el("h3", { class: "pl-leg" }, "Orçamentos recebidos"), el("p", { class: "pl-hint2" }, "Anexe o PDF ou a imagem de cada orçamento realizado com os fornecedores. Clique no nome do arquivo para abrir."), orcBox,
      el("h3", { class: "pl-leg" }, "Compras"), el("p", { class: "pl-hint2" }, "Uma linha para cada compra. O mês de pagamento é o que entra no orçamento. Com um evento vinculado, \"Puxar do evento\" cria uma compra por edição, com a quantidade igual ao público e o pagamento antecipado pelo prazo de produção."),
      lista, tools, prev, el("h3", { class: "pl-leg" }, "Observações"), lbl("", I.obs, "w2"), err);
    if (g.length) g.forEach(d => addRow(d, d)); else addRow({ mesPagamento: F.brMes || null });
    bd.addEventListener("input", upd); bd.addEventListener("change", upd); upd();
    const showErr = t => { err.hidden = false; err.textContent = t; err.scrollIntoView({ block: "center" }); };
    const save = el("button", { class: "pl-btn pri", type: "submit" }, x ? "Salvar alterações" : "Salvar brinde");
    const pe = el("div", { class: "pl-acts" });
    if (x && (admin || !temFirme)) pe.append(el("button", { class: "pl-btn bad", type: "button", onclick: async () => {
      if (!confirm(g.length > 1 ? `Excluir as ${g.length} compras deste brinde?` : "Excluir este brinde?")) return;
      try { for (const d of g) await C[col].doc(d.id).delete(); toast(g.length > 1 ? `${g.length} compras excluídas` : "Brinde excluído"); fechar(); } catch (e) { showErr((e && e.message) || "Não foi possível excluir."); } } }, g.length > 1 ? `Excluir as ${g.length} compras` : "Excluir brinde"));
    Fm.append(el("header", null, el("h2", null, x ? "Editar brinde" : "Lançar brinde"), el("button", { class: "x", type: "button", "aria-label": "Fechar", onclick: fechar }, "×")), bd,
      el("footer", null, pe, el("div", { class: "pl-acts" }, el("button", { class: "pl-btn", type: "button", onclick: fechar }, "Cancelar"), save)));
    Fm.onsubmit = async ev => {
      ev.preventDefault(); err.hidden = true;
      const desc = I.descricao.value.trim(); if (!desc) { showErr("Descreva o brinde para salvar."); return; }
      const ns = [...lista.children], semMes = ns.findIndex(n => !ler(n).mesPagamento);
      if (semMes >= 0) { showErr(`Escolha o mês de pagamento da compra ${semMes + 1}.`); return; }
      const sh = { descricao: desc, finalidade: I.finalidade.value, conta: I.conta.value, evento: I.evento.value, fornecedor: I.fornecedor.value.trim(), dri: I.dri.value.trim(),
        prazo: I.prazo.value.trim() === "" ? null : Math.round(lerR(I.prazo.value)), icps: [...icps.querySelectorAll("input:checked")].map(cb => cb.value), obs: I.obs.value.trim(), fotos, orcamentosArq: orcArq };
      const itemId = x ? bid(x) : "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const keep = new Set(ns.map(n => n._doc && n._doc.id).filter(Boolean));
      save.disabled = true;
      try {
        for (let j = 0; j < ns.length; j++) {
          const n = ns[j], d = n._doc, doc = Object.assign({}, sh, ler(n), { itemId, ordem: j + 1 });
          if (d) {
            if (!admin && firme(col)(d)) { if ((d.obs || "") !== sh.obs) await C[col].doc(d.id).update({ obs: sh.obs }); continue; }
            if (Object.keys(doc).some(k => JSON.stringify(doc[k] == null ? null : doc[k]) !== JSON.stringify(d[k] == null ? null : d[k]))) await C[col].doc(d.id).update(doc);
          } else {
            doc.status = FIRMES[col].includes(doc.etapa) ? "aprovado" : doc.etapa === "cancelado" ? "recusado" : "proposto"; doc.criadoPor = me && me.email;
            await C[col].add(doc);
          }
        }
        for (const d of g) if (!keep.has(d.id)) await C[col].doc(d.id).delete();
        for (const f of fotosFora) { try { await Anexos.excluir(f); } catch (_) {} }   // fotos removidas vão para a lixeira do Drive
        toast(ns.length > 1 ? `${ns.length} compras salvas` : (x ? "Alterações salvas" : "Brinde salvo")); fechar();
      } catch (e) { showErr((e && e.message) || "Não foi possível salvar tudo. Confira e tente de novo."); save.disabled = false; }
    };
    $("plOv").hidden = false; setTimeout(() => { if (!travItem) I.descricao.focus(); }, 40);
  }

  /* ---------- financeiro: painel + lançamentos de todos os centros de custo ---------- */
  const catCls = (c, k) => "ch" + Math.max(0, (CATS[c] || []).findIndex(x => x[0] === k)) % 6;
  // todos os custos de um centro (lançamentos + eventos + brindes), com categoria, para os quadros "por categoria" e "resumo"
  function custosDe(centro, modo){
    const conf = modo === "confirmado", out = [];
    D.orc.filter(conf ? ok : vivo).filter(x => x.centro === centro).forEach(x => out.push({ cat: catN(centro, x.categoria) || "Sem categoria", mes: +x.mes || 0, valor: +x.valor || 0, origem: "lanc" }));
    if (centro === "200022") D.eventos.filter(conf ? firme("plan_eventos") : ativo).forEach(x => out.push({ cat: "Evento · " + (x.tipo || "sem tipo"), mes: mesEv(x), valor: +x.custo || 0, origem: "evento" }));
    D.acoes.filter(conf ? firme("plan_acoes") : ativo).filter(x => cenAc(x) === centro).forEach(x => out.push({ cat: "Ação promocional · " + (tipoAcN(x.tipo) || "sem tipo"), mes: mesAc(x), valor: +x.custo || 0, origem: "acao" }));
    D.brindes.filter(conf ? firme("plan_brindes") : ativo).filter(x => cenBr(x) === centro).forEach(x => out.push({ cat: "Brinde · " + (x.finalidade || "Outro"), mes: mesBr(x), valor: totBr(x), origem: "brinde" }));
    return out;
  }
  function financeiro(B){
    const abas = [["painel", "Painel financeiro"], ["lanc", "Lançamentos"], ["resumo", "Resumo mensal"], ["cat", "Por categoria"]];
    B.append(el("div", { class: "pl-subtabs", role: "tablist", "aria-label": "Planejamento financeiro" }, ...abas.map(([k, n]) => el("button", { type: "button", role: "tab", "aria-selected": String(F.fiAba === k), onclick: () => { F.fiAba = k; render(); } }, n))));
    ({ painel: finPainel, lanc: finLanc, resumo: finResumo, cat: finCat }[F.fiAba] || finPainel)(B);
  }
  const centroSel = () => filtro("Centro de custo", CENTROS.map(x => [x.c, `${x.c} · ${x.n}`]), F.fiCentro, v => { F.fiCentro = v; F.fiCat = ""; render(); });
  const modoSeg = () => seg([["previsto", "Previsto"], ["confirmado", "Só confirmado"]], F.fiModo, v => { F.fiModo = v; render(); });

  function finPainel(B){
    const c = cfg(), MP = orcPorCentroMes("previsto"), MC = orcPorCentroMes("confirmado"), vp = porMes(MP), vc = porMes(MC);
    const M = F.fiModo === "confirmado" ? MC : MP;
    B.append(regua({ titulo: `Painel do planejamento financeiro ${ANO}`, lede: "Recebe todos os custos de todos os centros de custo, mês a mês: os lançamentos do financeiro, o custo bruto dos eventos (200022) e as compras de brindes (200023). Só custos: patrocínios e cotas não entram aqui. A parte laranja já está confirmada.",
      vals: vp, conf: vc, legenda: true, sel: F.fiMes, onSel: m => { F.fiMes = m; render(); },
      acoes: [btnNovo("+ Lançamento", () => { F.fiAba = "lanc"; render(); }),
        admin ? el("button", { class: "pl-btn ghost", type: "button", onclick: aplicarMetas }, "Enviar o confirmado para Metas e custos") : null] }));
    const totP = soma(vp), totC = soma(vc), mm = F.fiMes;
    B.append(totais([[curto(mm ? vp[mm - 1] : totP), mm ? `custos previstos em ${MESES_L[mm - 1]}` : `custos previstos ${ANO}`, "net"], [curto(mm ? vc[mm - 1] : totC), "confirmado"], [curto(mm ? vp[mm - 1] - vc[mm - 1] : totP - totC), "ainda em planejamento"],
      [curto(c.total2026[0]), `planejado ${ANO - 1}`], [curto(c.total2026[1]), `realizado ${ANO - 1} (jan–set)`], [totP && c.total2026[0] ? (totP >= c.total2026[0] ? "+" : "") + pct((totP - c.total2026[0]) / c.total2026[0] * 100) : "—", `previsto vs. ${ANO - 1}`]]));
    // de onde vêm os custos
    const fm = x => !mm || x === mm;
    const orig = [["Lançamentos do financeiro", D.orc.filter(vivo).filter(x => fm(+x.mes)), D.orc.filter(ok).filter(x => fm(+x.mes)), x => +x.valor || 0, "lanc"],
      ["Eventos · custo bruto (200022)", D.eventos.filter(ativo).filter(x => fm(mesEv(x))), D.eventos.filter(firme("plan_eventos")).filter(x => fm(mesEv(x))), x => +x.custo || 0, "eventos"],
      ["Ações promocionais (centro de cada ação)", D.acoes.filter(ativo).filter(x => fm(mesAc(x))), D.acoes.filter(firme("plan_acoes")).filter(x => fm(mesAc(x))), x => +x.custo || 0, "acoes"],
      ["Brindes (conta de cada compra)", D.brindes.filter(ativo).filter(cenBr).filter(x => fm(mesBr(x))), D.brindes.filter(firme("plan_brindes")).filter(cenBr).filter(x => fm(mesBr(x))), totBr, "brindes"]];
    const tO = soma(orig.map(o => soma(o[1].map(o[3]))));
    B.append(card("De onde vêm os custos", el("span", { class: "pl-who" }, mm ? MESES_L[mm - 1] : `ano ${ANO}`),
      el("div", { class: "pl-tw" }, el("table", { class: "pl-t" }, el("thead", null, el("tr", null, el("th", null, "Origem"), el("th", { class: "r" }, "Registros"), el("th", { class: "r" }, "Previsto"), el("th", { class: "r" }, "Confirmado"), el("th", { class: "r" }, "% do total"), el("th", null, ""))),
        el("tbody", null, ...orig.map(([n, P, K, f, alvo]) => { const p = soma(P.map(f)); return el("tr", { class: "click", onclick: () => { if (alvo === "lanc") { F.fiAba = "lanc"; render(); } else irPara(alvo); } },
          el("td", null, el("b", null, n)), el("td", { class: "r m" }, String(P.length)), el("td", { class: "r m" }, brl0(p)), el("td", { class: "r m" }, brl0(soma(K.map(f)))), el("td", { class: "r m" }, tO ? pct(p / tO * 100) : "—"),
          el("td", { style: "width:22%" }, el("div", { class: "pl-bar" }, el("i", { style: `width:${tO ? p / tO * 100 : 0}%;background:var(--accent)` })))); })),
        el("tfoot", null, el("tr", null, el("td", null, "Total"), el("td"), el("td", { class: "r m" }, brl0(tO)), el("td", { class: "r m" }, brl0(soma(orig.map(o => soma(o[2].map(o[3])))))), el("td"), el("td")))))));
    // painel por centro de custo: uma linha por centro, ordenada pelo valor, com a barra proporcional ao maior centro
    const num0 = v => Math.round(+v || 0).toLocaleString("pt-BR");
    const mil = v => ((+v || 0) / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });   // matriz em R$ mil: cabe na tela e no PDF
    const linhas = CENTROS.map(ce => {
      const p = mm ? (MP[ce.c] || [])[mm] || 0 : soma(MP[ce.c] || []), cf = mm ? (MC[ce.c] || [])[mm] || 0 : soma(MC[ce.c] || []), b = c.base2026[ce.c] || [0, 0];
      const ref = mm ? b[0] / 12 : b[0];
      return { ce, p, cf, ref, v: ref ? (p - ref) / ref * 100 : NaN };
    }).sort((x, y) => y.p - x.p || String(x.ce.c).localeCompare(y.ce.c));
    const totCC = soma(linhas.map(l => l.p)), maxP = Math.max(1, ...linhas.map(l => l.p));
    const comp = l => l.ref ? (l.p ? el("span", { class: "cc-dl " + (l.v > 0.05 ? "up" : l.v < -0.05 ? "down" : "eq") }, (l.v > 0 ? "+" : "") + pct(l.v)) : el("span", { class: "cc-dl eq" }, "a planejar"))
      : el("span", { class: "cc-dl novo" }, l.p ? `novo em ${ANO}` : `sem custo`);
    const rows = linhas.map(l => el("button", { type: "button", class: "cc-row" + (F.fiCentro === l.ce.c ? " on" : "") + (l.p ? "" : " zero"), "aria-label": `${l.ce.c} ${l.ce.n}: ${brl0(l.p)}. Ver categorias`,
        onclick: () => { F.fiCentro = l.ce.c; F.fiCat = ""; F.fiAba = "cat"; render(); } },
      el("span", { class: "cc-id" }, el("span", { class: "cc-cod" }, l.ce.c), el("span", { class: "cc-nm" }, l.ce.n)),
      el("span", { class: "cc-val" }, el("span", { class: "cc-n" }, brl0(l.p)), el("span", { class: "cc-sh" }, totCC ? pct(l.p / totCC * 100) + " do total" : "")),
      el("span", { class: "cc-bar", "aria-hidden": "true" }, el("i", { style: `width:${l.p / maxP * 100}%` }, el("b", { style: `width:${l.p ? Math.min(100, l.cf / l.p * 100) : 0}%` }))),
      el("span", { class: "cc-cmp" }, comp(l), el("span", { class: "cc-ref" }, l.ref ? `${mm ? "média" : "plan."} ${ANO - 1}: ${brl0(l.ref)}` : (l.ce.derivado ? `inclui a aba ${cap(l.ce.derivado)}` : ""))),
      el("span", { class: "cc-spk", "aria-hidden": "true" }, ...MESES.map((_, i) => { const xv = (MP[l.ce.c] || [])[i + 1] || 0, mx = Math.max(1, ...(MP[l.ce.c] || [0]).slice(1)); return el("i", { class: mm === i + 1 ? "sel" : "", style: `height:${xv ? Math.max(8, Math.round(xv / mx * 100)) : 4}%`, title: `${MESES[i]}: ${brl0(xv)}` }); }))));
    // faixa de composição: quanto cada centro pesa no total
    const faixa = el("div", { class: "cc-mix", role: "img", "aria-label": "Participação de cada centro de custo no total: " + linhas.filter(l => l.p).map(l => `${l.ce.n} ${pct(l.p / totCC * 100)}`).join(", ") },
      ...linhas.filter(l => l.p).map((l, i) => el("i", { class: "k" + Math.min(i, 5), style: `flex:${l.p}`, title: `${l.ce.c} ${l.ce.n}: ${pct(l.p / totCC * 100)}` })));
    const leg = el("div", { class: "cc-leg" }, ...linhas.filter(l => l.p).map((l, i) => el("span", null, el("i", { class: "k" + Math.min(i, 5) }), `${l.ce.n} `, el("b", null, pct(l.p / totCC * 100)))));
    B.append(card("Painel por centro de custo", el("span", { class: "pl-who" }, mm ? `valores de ${MESES_L[mm - 1]}` : `ano ${ANO}, do maior para o menor. Toque numa linha para ver as categorias`),
      el("div", { class: "cc-top" }, el("div", null, el("span", { class: "cc-tl" }, mm ? `Total de ${MESES_L[mm - 1]}` : `Total previsto ${ANO}`), el("span", { class: "cc-tt" }, brl0(totCC))), el("div", { class: "cc-mixw" }, faixa, leg)),
      el("div", { class: "cc-head", "aria-hidden": "true" }, el("span", null, "Centro de custo"), el("span", null, "Previsto"), el("span", null, "Peso no total · parte confirmada em laranja"), el("span", null, `Comparação com ${ANO - 1}`), el("span", null, "Jan a dez")),
      el("div", { class: "cc-list" }, ...rows)));

    // matriz centro × mês: trimestres marcados, intensidade do valor na célula, total e comparação com o ano anterior
    const maxCel = Math.max(1, ...CENTROS.map(ce => Math.max(...(M[ce.c] || [0]).slice(1))));
    const heat = v => v ? `background:rgba(240,79,44,${(0.05 + 0.3 * Math.min(1, v / maxCel)).toFixed(3)})` : null;   // rgba direto: a exportação (html2canvas) não entende color-mix
    const qcl = i => (i % 3 === 0 ? " q0" : "") + (mm === i + 1 ? " sel" : "");
    const head0 = el("tr", { class: "mx-q" }, el("th", { class: "mx-c" }), ...[1, 2, 3, 4].map(q => el("th", { colspan: "3", class: "q0" }, `${q}º trimestre`)), el("th", { colspan: "3", class: "q0 mx-sum" }, "Ano"));
    const head = el("tr", null, el("th", { class: "mx-c" }, "Centro de custo"), ...MESES.map((m, i) => el("th", { class: "r" + qcl(i) }, m)), el("th", { class: "r q0 mx-sum" }, ANO), el("th", { class: "r mx-sum" }, `Plan. ${ANO - 1}`), el("th", { class: "r mx-sum" }, "Variação"));
    const tb = el("tbody"); const tot = Array(13).fill(0);
    const mob = el("div", { class: "mx-mob" });
    CENTROS.forEach(ce => { const r = M[ce.c] || Array(13).fill(0); r.forEach((v, i) => tot[i] += v);
      const ano = soma(r), ref = (c.base2026[ce.c] || [0])[0], vr = ref ? (ano - ref) / ref * 100 : NaN;
      const vtx = ref ? (ano ? (vr > 0 ? "+" : "") + pct(vr) : "—") : (ano ? "novo" : "—");
      tb.append(el("tr", { class: ano ? "" : "zero" }, el("th", { class: "mx-c", scope: "row" }, el("b", null, ce.c), el("span", null, ce.n)),
        ...MESES.map((_, i) => el("td", { class: "r m" + qcl(i), style: heat(r[i + 1]), title: r[i + 1] ? `${ce.n}, ${MESES_L[i]}: ${brl0(r[i + 1])}` : null }, r[i + 1] ? mil(r[i + 1]) : "")),
        el("td", { class: "r m q0 mx-sum", title: brl0(ano) }, el("b", null, mil(ano))), el("td", { class: "r m mut mx-sum", title: ref ? brl0(ref) : null }, ref ? mil(ref) : "—"),
        el("td", { class: "r m mx-sum " + (ref && ano > ref ? "neg" : ref && ano < ref ? "pos" : "mut") }, vtx)));
      // celular: um bloco por centro com os 12 meses em grade
      mob.append(el("div", { class: "mx-mc" + (ano ? "" : " zero") }, el("div", { class: "mx-mh" }, el("span", null, el("b", null, ce.c), " ", ce.n), el("b", { class: "mx-ma" }, curto(ano))),
        el("div", { class: "mx-mg" }, ...MESES.map((m, i) => el("span", { class: r[i + 1] ? "" : "vz", style: heat(r[i + 1]) }, el("small", null, m), r[i + 1] ? curto(r[i + 1]).replace("R$ ", "") : "—"))),
        el("div", { class: "mx-mf" }, ref ? `Plan. ${ANO - 1}: ${curto(ref)} · ${vtx}` : (ano ? `Novo em ${ANO}` : `Sem custo previsto`))));
    });
    const totAno = soma(tot), vT = c.total2026[0] ? (totAno - c.total2026[0]) / c.total2026[0] * 100 : NaN;
    mob.append(el("div", { class: "mx-mc tot" }, el("div", { class: "mx-mh" }, el("span", null, "Total"), el("b", { class: "mx-ma" }, curto(totAno))),
      el("div", { class: "mx-mg" }, ...MESES.map((m, i) => el("span", null, el("small", null, m), tot[i + 1] ? curto(tot[i + 1]).replace("R$ ", "") : "—")))));
    B.append(card("Centro de custo × mês", modoSeg(),
      el("p", { class: "pl-who mx-nota" }, "Valores em R$ mil (passe o mouse para ver o valor exato). Quanto mais forte a cor da célula, maior o custo do mês."),
      el("div", { class: "pl-tw mx-tw" }, el("table", { class: "pl-t pl-mx" }, el("thead", null, head0, head), tb,
        el("tfoot", null, el("tr", null, el("th", { class: "mx-c", scope: "row" }, "Total"), ...MESES.map((_, i) => el("td", { class: "r m" + qcl(i), title: tot[i + 1] ? brl0(tot[i + 1]) : null }, tot[i + 1] ? mil(tot[i + 1]) : "")),
          el("td", { class: "r m q0 mx-sum", title: brl0(totAno) }, mil(totAno)), el("td", { class: "r m mx-sum", title: brl0(c.total2026[0]) }, mil(c.total2026[0])), el("td", { class: "r m mx-sum " + (vT > 0 ? "neg" : "pos") }, isFinite(vT) ? (vT > 0 ? "+" : "") + pct(vT) : "—"))))),
      mob));
  }

  function finLanc(B){
    const col = "plan_orcamento";
    // formulário rápido (como no planejamento do 200021), valendo para qualquer centro de custo
    const fMes = el("select", null, ...mesesOpt.map(([a, b]) => el("option", { value: String(a) }, b))); fMes.value = String(F.lfMes || F.fiMes || 1);
    const fCen = el("select", null, ...CENTROS.map(x => el("option", { value: x.c }, `${x.c} · ${x.n}`))); fCen.value = F.lfCen || F.fiCentro || "200021";
    const fCat = el("select");
    const fillC = () => { fCat.textContent = ""; (CATS[fCen.value] || [["outros", "Outros"]]).forEach(([k, n]) => fCat.append(el("option", { value: k }, n))); if (F.lfCat && (CATS[fCen.value] || []).some(x => x[0] === F.lfCat)) fCat.value = F.lfCat; };
    fCen.addEventListener("change", () => { F.lfCen = fCen.value; F.lfCat = ""; fillC(); }); fillC();
    fMes.addEventListener("change", () => F.lfMes = +fMes.value); fCat.addEventListener("change", () => F.lfCat = fCat.value);
    const fDesc = el("input", { type: "text", maxlength: "160", placeholder: "Ex.: Impressão catálogo 2027/2028" });
    const fVal = el("input", { type: "text", class: "money", inputmode: "decimal", placeholder: "0,00" });
    const btn = el("button", { class: "pl-btn pri", type: "button" }, "Adicionar");
    const add = async () => {
      const desc = fDesc.value.trim(), valor = lerR(fVal.value);
      if (!desc || !valor) { toast("Preencha a descrição e o valor."); (desc ? fVal : fDesc).focus(); return; }
      F.lfMes = +fMes.value; F.lfCen = fCen.value; F.lfCat = fCat.value; btn.disabled = true;
      try { await C[col].add({ centro: fCen.value, categoria: fCat.value, descricao: desc, valor, mes: +fMes.value, status: "proposto", criadoPor: me && me.email });
        toast("Lançamento salvo como previsto (aguarda aprovação)"); }
      catch (e) { toast((e && e.message) || "Não foi possível salvar."); }
      btn.disabled = false; fDesc.value = ""; fVal.value = "";
      if (document.activeElement) document.activeElement.blur(); render(); const nd = document.querySelector(".pl-lform input[maxlength='160']"); if (nd) nd.focus();
    };
    btn.addEventListener("click", add);
    [fDesc, fVal, fMes, fCen, fCat].forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); add(); } }));
    B.append(card("Novo lançamento", el("span", { class: "pl-who" }, "entra como previsto e só vira confirmado quando o gerente aprova"),
      el("div", { class: "pl-lform" }, lbl("Mês", fMes, "s"), lbl("Centro de custo", fCen, "l"), lbl("Categoria", fCat, "l"), lbl("Descrição", fDesc, "xl"), lbl("Valor (R$)", fVal, "m"), el("div", { class: "b" }, btn)),
      el("p", { class: "hint", style: "margin:0" }, "Eventos, ações promocionais e brindes cadastrados nas abas deles já entram sozinhos aqui e no painel (aparecem na lista abaixo com a aba de origem). Aqui você lança os demais custos de qualquer centro. Use ↻ para repetir um lançamento em outros meses.")));
    // filtros e tabela
    const cats = F.fiCentro ? (CATS[F.fiCentro] || []) : [];
    B.append(el("div", { class: "pl-filters" }, filtro("Mês", mesesOpt.map(([a, b]) => [String(a), b]), F.fiMes ? String(F.fiMes) : "", v => { F.fiMes = +v || null; render(); }), centroSel(),
      cats.length ? filtro("Categoria", cats, F.fiCat, v => { F.fiCat = v; render(); }) : null,
      filtro("Situação", [["aprovado", "Aprovado"], ["proposto", "Proposta a decidir"], ["recusado", "Recusado"]], F.fiSit, v => { F.fiSit = v; render(); }),
      filtro("Origem", [["lanc", "Lançados aqui"], ["Eventos", "Aba Eventos"], ["Ações promocionais", "Aba Ações promocionais"], ["Brindes", "Aba Brindes"]], F.fiOrig, v => { F.fiOrig = v; render(); }),
      (F.fiMes || F.fiCentro || F.fiCat || F.fiSit || F.fiOrig) ? el("button", { type: "button", class: "pl-link", onclick: () => { F.fiMes = null; F.fiCentro = F.fiCat = F.fiSit = F.fiOrig = ""; render(); } }, "Limpar filtros") : null));
    // custos que vêm das outras abas do planejamento (só leitura aqui; editar na aba de origem)
    const ext = [].concat(
      D.eventos.filter(ativo).map(x => ({ _o: "Eventos", _col: "plan_eventos", _x: x, mes: mesEv(x), centro: "200022", descricao: [x.nome, x.cidade].filter(Boolean).join(" · "), valor: +x.custo || 0, status: x.status })),
      D.acoes.filter(ativo).filter(x => +x.custo > 0).map(x => ({ _o: "Ações promocionais", _col: "plan_acoes", _x: x, mes: mesAc(x), centro: cenAc(x), descricao: x.nome, valor: +x.custo || 0, status: x.status })),
      D.brindes.filter(ativo).filter(cenBr).map(x => ({ _o: "Brindes", _col: "plan_brindes", _x: x, mes: mesBr(x), centro: cenBr(x), descricao: x.descricao + (x.quantidade ? ` · ${x.quantidade} un.` : ""), valor: totBr(x), status: x.status })));
    const L = D.orc.map(x => Object.assign({ _o: "" }, x)).concat(ext)
      .filter(x => (!F.fiMes || +x.mes === F.fiMes) && (!F.fiCentro || x.centro === F.fiCentro) && (!F.fiCat || (!x._o && x.categoria === F.fiCat)) && (F.fiSit ? x.status === F.fiSit : vivo(x)) && (!F.fiOrig || (F.fiOrig === "lanc" ? !x._o : x._o === F.fiOrig)))
      .sort((a, b) => (+a.mes - +b.mes) || String(a.centro).localeCompare(b.centro) || String(a._o).localeCompare(b._o) || String(a.descricao).localeCompare(b.descricao));
    if (!L.length) { B.append(el("div", { class: "pl-empty" }, D.orc.length || ext.length ? "Nenhum lançamento neste filtro." : "Nenhum lançamento ainda. Use o formulário acima para adicionar.")); return; }
    const ac = (t, cls, fn, title) => el("button", { type: "button", class: "pl-ic " + cls, title, "aria-label": title, onclick: e => { e.stopPropagation(); fn(); } }, t);
    const tb = el("tbody");
    L.forEach(x => { const pode = admin || x.status !== "aprovado";
      if (x._o) { tb.append(el("tr", { class: "pl-ext" }, el("td", null, x.mes ? cap(MESES_L[x.mes - 1]) : "—"), el("td", null, el("b", null, x.centro), el("div", { class: "pl-who" }, centroN(x.centro))),
          el("td", null, el("span", { class: "pl-orig" }, "Aba " + x._o)), el("td", null, x.descricao || ""), el("td", { class: "r m" }, brl(x.valor)), el("td", null, pill(x.status)),
          el("td", null, el("div", { class: "pl-acts nw" }, ac("✎", "", () => form(x._col, x._x), "Abrir na aba " + x._o))))); return; }
      tb.append(el("tr", null, el("td", null, cap(MESES_L[(+x.mes || 1) - 1])), el("td", null, el("b", null, x.centro), el("div", { class: "pl-who" }, centroN(x.centro))),
        el("td", null, el("span", { class: "pl-cat " + catCls(x.centro, x.categoria) }, catN(x.centro, x.categoria) || "—")), el("td", null, x.descricao || "", x.serie ? el("div", { class: "pl-who" }, "repetido") : null),
        el("td", { class: "r m" }, brl(x.valor)), el("td", null, pill(x.status)),
        el("td", null, el("div", { class: "pl-acts nw" }, ac("↻", "rep", () => repetir(x), "Repetir para outros meses"), ac("✎", "", () => form(col, x), pode ? "Editar" : "Ver"),
          admin && x.status === "proposto" ? ac("✓", "ok", () => decidir([{ col, x }], "aprovado"), "Aprovar") : null,
          pode ? ac("×", "bad", async () => { if (!confirm("Remover este lançamento?")) return; try { await C[col].doc(x.id).delete(); toast("Lançamento removido"); } catch (e) { toast((e && e.message) || "Não foi possível remover."); } }, "Apagar") : null)))); });
    const desc = [F.fiMes ? MESES_L[F.fiMes - 1] : "", F.fiCentro ? F.fiCentro : "", F.fiCat ? catN(F.fiCentro, F.fiCat) : ""].filter(Boolean).join(" — ");
    B.append(el("div", { class: "pl-tw pl-lt" }, el("table", { class: "pl-t", style: "min-width:860px" },
      el("thead", null, el("tr", null, ...["Mês", "Centro", "Categoria", "Descrição", "Valor", "Situação", "Ações"].map((h, i) => el("th", { class: i === 4 ? "r" : "" }, h)))), tb,
      el("tfoot", null, el("tr", null, el("td", { colspan: "4" }, `Total ${ANO}${desc ? " — " + desc : ""} (${L.length} lançamento${L.length === 1 ? "" : "s"}${L.some(x => x._o) ? `, ${L.filter(x => x._o).length} vindos de outras abas` : ""})`), el("td", { class: "r m" }, brl(soma(L.map(x => x.valor)))), el("td", { colspan: "2" }))))));
  }
  // repetir um lançamento em outros meses (meses que já têm o mesmo lançamento ficam marcados ✓)
  function repetir(x){
    const ov = el("div", { class: "pl-mov" }); ov.addEventListener("click", e => { if (e.target === ov) ov.remove(); });
    const exist = new Set(D.orc.filter(y => vivo(y) && y.centro === x.centro && y.categoria === x.categoria && y.descricao === x.descricao).map(y => +y.mes));
    const sel = new Set();
    const grid = el("div", { class: "pl-mgrid" }, ...MESES_L.map((m, i) => { const k = i + 1, has = exist.has(k);
      const b = el("button", { type: "button", class: "pl-mopt" + (has ? " dis" : ""), disabled: has ? true : null, onclick: () => { if (sel.has(k)) { sel.delete(k); b.classList.remove("on"); } else { sel.add(k); b.classList.add("on"); } } }, cap(m).slice(0, 3) + (has ? " ✓" : ""));
      b.dataset.m = String(k); return b; }));
    const marca = f => grid.querySelectorAll(".pl-mopt:not(.dis)").forEach(b => { const k = +b.dataset.m, on = f(k); if (on) sel.add(k); else sel.delete(k); b.classList.toggle("on", on); });
    const okB = el("button", { class: "pl-btn pri", type: "button" }, "Criar cópias");
    okB.addEventListener("click", async () => {
      if (!sel.size) { toast("Selecione ao menos um mês."); return; }
      okB.disabled = true; let n = 0;
      try { const ms = [...sel].sort((a, b) => a - b); for (const m of ms) { okB.textContent = `Criando ${n + 1} de ${ms.length}…`; await C.plan_orcamento.add({ centro: x.centro, categoria: x.categoria, descricao: x.descricao, valor: +x.valor || 0, mes: m, status: "proposto", criadoPor: me && me.email, serie: x.serie || x.id }); n++; }
        toast(`${n} cópia${n === 1 ? "" : "s"} criada${n === 1 ? "" : "s"}`); ov.remove(); }
      catch (e) { toast((e && e.message) || "Não foi possível criar as cópias."); okB.disabled = false; okB.textContent = "Criar cópias"; }
    });
    ov.append(el("div", { class: "pl-modal", role: "dialog", "aria-modal": "true", "aria-label": "Repetir lançamento" },
      el("h3", null, "Repetir lançamento"), el("p", { class: "hint" }, "Selecione os meses para criar cópias deste lançamento:"),
      el("div", { class: "pl-minfo" }, el("b", null, x.descricao), el("br"), `${x.centro} · ${catN(x.centro, x.categoria)} · ${brl(x.valor)} · ${ANO}`),
      el("div", { class: "pl-acts" }, el("button", { class: "pl-btn", type: "button", onclick: () => marca(() => true) }, "Todos"), el("button", { class: "pl-btn", type: "button", onclick: () => marca(k => k > +x.mes) }, "Restantes do ano"), el("button", { class: "pl-btn", type: "button", onclick: () => marca(() => false) }, "Limpar")),
      grid, el("div", { class: "pl-acts end" }, el("button", { class: "pl-btn", type: "button", onclick: () => ov.remove() }, "Cancelar"), okB)));
    document.body.append(ov); const f = grid.querySelector(".pl-mopt:not(.dis)"); if (f) f.focus();
  }

  function finResumo(B){
    const c = cfg(), ids = F.fiCentro ? [F.fiCentro] : CENTROS.map(x => x.c), M = orcPorCentroMes(F.fiModo);
    const por = Array(13).fill(0); ids.forEach(k => (M[k] || []).forEach((v, i) => por[i] += v));
    const tot = soma(por), itens = ids.reduce((s, k) => s + custosDe(k, F.fiModo).length, 0);
    const plan = F.fiCentro ? (c.base2026[F.fiCentro] || [0, 0])[0] : c.total2026[0], real = F.fiCentro ? (c.base2026[F.fiCentro] || [0, 0])[1] : c.total2026[1];
    const p = plan ? Math.round(tot / plan * 100) : 0, cor = p > 100 ? "--bad" : p > 80 ? "--warn" : "--ok";
    B.append(el("div", { class: "pl-filters" }, centroSel(), modoSeg()));
    B.append(el("div", { class: "pl-sum" },
      el("div", null, el("b", null, brl(tot)), el("span", null, `${F.fiModo === "confirmado" ? "Confirmado" : "Previsto"} ${ANO}${F.fiCentro ? " · " + F.fiCentro : " · todos os centros"}`)),
      el("div", null, el("b", null, String(itens)), el("span", null, "Lançamentos (inclui eventos e compras de brindes)")),
      el("div", null, el("b", null, plan ? brl(plan) : "—"), el("span", null, plan ? `Planejado ${ANO - 1}` : `Planejado ${ANO - 1} (sem valor)`),
        plan ? el("div", { class: "pl-bar" }, el("i", { style: `width:${Math.min(p, 100)}%;background:var(${cor})` })) : null, plan ? el("span", null, `${p}% do planejado de ${ANO - 1}`) : null),
      el("div", null, el("b", null, real ? brl(real) : "—"), el("span", null, `Realizado ${ANO - 1} (jan–set)`))));
    const tb = el("tbody"), med = plan / 12;
    for (let m = 1; m <= 12; m++) { const v = por[m], pp = tot ? v / tot * 100 : 0;
      tb.append(el("tr", { class: "click", onclick: () => { F.fiMes = m; F.fiAba = "lanc"; render(); } }, el("td", null, cap(MESES_L[m - 1])), el("td", { class: "r m" }, v ? brl(v) : "—"), el("td", { class: "r m" }, v ? pct(pp) : "—"),
        el("td", { class: "r m " + (med && v > med ? "neg" : "") }, med ? (v ? (v >= med ? "+" : "") + pct((v - med) / med * 100) : "—") : "—"),
        el("td", { style: "width:32%" }, el("div", { class: "pl-bar" }, el("i", { style: `width:${pp}%;background:var(--accent)` }))))); }
    B.append(card("Resumo mensal", el("span", { class: "pl-who" }, "clique num mês para ver os lançamentos dele"),
      el("div", { class: "pl-tw" }, el("table", { class: "pl-t", style: "min-width:620px" }, el("thead", null, el("tr", null, el("th", null, "Mês"), el("th", { class: "r" }, "Valor"), el("th", { class: "r" }, "% do ano"), el("th", { class: "r" }, `vs. média mensal ${ANO - 1}`), el("th", null, "Distribuição"))), tb,
        el("tfoot", null, el("tr", null, el("td", null, "Total"), el("td", { class: "r m" }, brl(tot)), el("td", { class: "r m" }, tot ? "100%" : "—"), el("td", { class: "r m" }, med ? brl(med) + "/mês" : ""), el("td")))))));
  }

  function finCat(B){
    const ids = F.fiCentro ? [F.fiCentro] : CENTROS.map(x => x.c);
    B.append(el("div", { class: "pl-filters" }, centroSel(), modoSeg()));
    const blocos = ids.map(k => { const L = custosDe(k, F.fiModo), by = {};
      L.forEach(r => { const b = by[r.cat] || (by[r.cat] = { n: 0, t: 0, origem: r.origem }); b.n++; b.t += r.valor; });
      return { k, L, tot: soma(L.map(r => r.valor)), cats: Object.entries(by).sort((a, b) => b[1].t - a[1].t) }; });
    const geral = soma(blocos.map(b => b.tot));
    const tb = el("tbody");
    blocos.forEach(b => {
      if (ids.length > 1) tb.append(el("tr", { class: "grp" }, el("td", null, el("b", null, b.k), " ", centroN(b.k)), el("td", { class: "r m" }, String(b.L.length || "—")), el("td", { class: "r m" }, el("b", null, b.tot ? brl(b.tot) : "—")), el("td", { class: "r m" }, geral && b.tot ? pct(b.tot / geral * 100) : "—"), el("td")));
      const base = ids.length > 1 ? geral : b.tot;
      (b.cats.length ? b.cats : (ids.length > 1 ? [] : [["Sem lançamentos", { n: 0, t: 0 }]])).forEach(([n, d]) => { const pp = base ? d.t / base * 100 : 0;
        tb.append(el("tr", { class: "sub" }, el("td", null, el("span", { class: "pl-cat " + (d.origem === "evento" ? "ch1" : d.origem === "brinde" ? "ch3" : catCls(b.k, ((CATS[b.k] || []).find(x => x[1] === n) || [""])[0])) }, n)),
          el("td", { class: "r m" }, d.n ? String(d.n) : "—"), el("td", { class: "r m" }, d.t ? brl(d.t) : "—"), el("td", { class: "r m" }, d.t ? pct(pp) : "—"),
          el("td", { style: "width:28%" }, el("div", { class: "pl-bar" }, el("i", { style: `width:${pp}%;background:var(--accent)` }))))); });
    });
    B.append(card(`Por categoria${F.fiCentro ? " · " + F.fiCentro + " " + centroN(F.fiCentro) : " · todos os centros de custo"}`, el("span", { class: "pl-who" }, F.fiModo === "confirmado" ? "só confirmado" : "previsto"),
      el("div", { class: "pl-tw" }, el("table", { class: "pl-t pl-ct", style: "min-width:640px" }, el("thead", null, el("tr", null, el("th", null, ids.length > 1 ? "Centro / categoria" : "Categoria"), el("th", { class: "r" }, "Lançamentos"), el("th", { class: "r" }, "Total"), el("th", { class: "r" }, ids.length > 1 ? "% do total" : "% do centro"), el("th", null, "Distribuição"))), tb,
        el("tfoot", null, el("tr", null, el("td", null, "Total"), el("td", { class: "r m" }, String(blocos.reduce((s, b) => s + b.L.length, 0))), el("td", { class: "r m" }, brl(geral)), el("td", { class: "r m" }, geral ? "100%" : "—"), el("td"))))),
      el("p", { class: "hint", style: "margin:0" }, "No 200022 os eventos aparecem pelo tipo e no 200023 os brindes pela finalidade; os demais vêm dos lançamentos do financeiro.")));
  }

  function aprovar(B){
    const P = pendentes();
    if (!P.length) B.append(card("Propostas do plano 2027 a decidir", null, el("div", { class: "pl-empty" }, "Nenhuma proposta esperando decisão.")));
    else {
      const tb = el("tbody");
      P.forEach(p => tb.append(el("tr", null, el("td", null, p.tipo), el("td", null, el("b", null, p.txt), el("div", { class: "pl-who" }, quem(p.x.criadoPor))), el("td", { class: "r m" }, p.val != null ? brl(p.val) : "—"),
        el("td", null, admin ? el("div", { class: "pl-acts" }, el("button", { class: "pl-btn ok", type: "button", onclick: () => decidir([p], "aprovado") }, "Aprovar"), el("button", { class: "pl-btn bad", type: "button", onclick: () => decidir([p], "recusado") }, "Recusar"), el("button", { class: "pl-btn", type: "button", onclick: () => form(p.col, p.x) }, "Abrir"))
          : el("span", { class: "pl-who" }, "aguardando o gerente")))));
      B.append(card(`Propostas do plano 2027 a decidir (${P.length})`, admin ? el("button", { class: "pl-btn ok", type: "button", onclick: () => decidir(P, "aprovado") }, `Aprovar todos (${P.length})`) : null,
        el("div", { class: "pl-tw" }, el("table", { class: "pl-t", style: "min-width:720px" }, el("thead", null, el("tr", null, el("th", null, "Tipo"), el("th", null, "Item"), el("th", { class: "r" }, "Valor"), el("th", null, ""))), tb))));
    }
    // eventos e brindes ainda não confirmados (não contam no aviso de pendências: estão em planejamento)
    const E = D.eventos.filter(x => ativo(x) && !firme("plan_eventos")(x)).sort((a, b) => String(a.data).localeCompare(String(b.data))).map(x => ({ col: "plan_eventos", x, tipo: "Evento", txt: `${x.nome} · ${x.cidade || ""} · ${fd(x.data)}`, val: +x.custo || 0 }))
      .concat(D.acoes.filter(x => ativo(x) && !firme("plan_acoes")(x)).sort((a, b) => mesAc(a) - mesAc(b)).map(x => ({ col: "plan_acoes", x, tipo: "Ação promocional", txt: `${x.nome} · ${mesAc(x) ? MESES_L[mesAc(x) - 1] : "sem mês"}`, val: +x.custo || 0 })))
      .concat(D.brindes.filter(x => ativo(x) && !firme("plan_brindes")(x)).map(x => ({ col: "plan_brindes", x, tipo: "Brinde", txt: `${x.descricao} · pagamento em ${x.mesPagamento ? MESES_L[x.mesPagamento - 1] : "?"}`, val: totBr(x) })));
    const tb2 = el("tbody");
    E.forEach(p => tb2.append(el("tr", null, el("td", null, p.tipo), el("td", null, el("b", null, p.txt), el("div", { class: "pl-who" }, quem(p.x.criadoPor))), el("td", { class: "r m" }, brl0(p.val)), el("td", null, sitSelect(p.col, p.x)),
      el("td", null, admin ? el("button", { class: "pl-btn ok", type: "button", onclick: () => salvar(p.col, p.x, { etapa: FIRMES[p.col][0] }) }, p.col === "plan_eventos" ? "Confirmar" : "Aprovar") : null))));
    B.append(card("Eventos, ações e brindes ainda em planejamento", el("span", { class: "pl-who" }, admin ? "confirme quando o item estiver fechado" : "só o gerente confirma"),
      E.length ? el("div", { class: "pl-tw" }, el("table", { class: "pl-t", style: "min-width:760px" }, el("thead", null, el("tr", null, el("th", null, "Tipo"), el("th", null, "Item"), el("th", { class: "r" }, "Valor"), el("th", null, "Situação"), el("th", null, ""))), tb2))
        : el("div", { class: "pl-empty" }, "Todos os eventos, ações e brindes estão confirmados.")));
  }
  const quem = e => { if (!e) return ""; const u = (D.usuarios || []).find(x => x.email === e); return "Lançado por " + (u && u.nome || e); };

  /* ---------- gravação ---------- */
  async function salvar(col, x, patch){
    try { await C[col].doc(x.id).update(patch); }
    catch (e) { toast((e && e.message) || "Não foi possível salvar."); render(); }
  }
  async function decidir(L, st){
    let n = 0; for (const p of L) { try { await C[p.col].doc(p.x.id).update({ status: st }); n++; } catch (e) { toast((e && e.message) || "Não foi possível."); } }
    toast(`${Central.pl(n, "item", "itens")} ${st === "aprovado" ? (n === 1 ? "aprovado" : "aprovados") : (n === 1 ? "recusado" : "recusados")}`);
  }
  async function aplicarMetas(){
    const M = orcPorCentroMes("confirmado"); const ids = CENTROS.filter(c => c.id);
    const total = soma(ids.map(c => soma(M[c.c])));
    if (!confirm(`Enviar o orçamento confirmado (${brl(total)}) como "previsto" de cada mês de ${ANO} em Metas e custos? Os valores projetados de ${ANO} desses centros serão substituídos.`)) return;
    const col = Store.collection("metas_mensais"); let n = 0;
    try {
      for (let m = 1; m <= 12; m++) {
        const projetado = Object.assign({}, ((D.mm || {})[`custos-${ANO}-${pad(m)}`] || {}).projetado || {}); ids.forEach(c => projetado[c.id] = Math.round((M[c.c][m] || 0) * 100) / 100);
        const itens = D.orc.filter(ok).filter(x => +x.mes === m && (CENTROS.find(c => c.c === x.centro) || {}).id).map(x => ({ centro: CENTROS.find(c => c.c === x.centro).id, conta: x.centro, item: x.descricao || catN(x.centro, x.categoria), valor: +x.valor || 0 }))
          .concat(D.eventos.filter(firme("plan_eventos")).filter(x => mesEv(x) === m).map(x => ({ centro: "eventos", conta: "200022", item: `${x.nome} · ${x.cidade || ""}`, valor: +x.custo || 0 })))
          .concat(D.acoes.filter(firme("plan_acoes")).filter(x => mesAc(x) === m && (CENTROS.find(c => c.c === cenAc(x)) || {}).id).map(x => ({ centro: CENTROS.find(c => c.c === cenAc(x)).id, conta: cenAc(x), item: `Ação: ${x.nome}`, valor: +x.custo || 0 })))
          .concat(D.brindes.filter(firme("plan_brindes")).filter(cenBr).filter(x => mesBr(x) === m && (CENTROS.find(c => c.c === cenBr(x)) || {}).id).map(x => ({ centro: CENTROS.find(c => c.c === cenBr(x)).id, conta: cenBr(x), item: x.descricao, valor: totBr(x) })));
        await col.doc(`custos-${ANO}-${pad(m)}`).update({ tipo: "custos", mes: `${ANO}-${pad(m)}`, projetado, itens, fonte: `Planejamento ${ANO} (confirmado)` }); n++;
      }
      toast(`Previsto de ${n} meses enviado para Metas e custos`);
    } catch (e) { toast((e && e.message) || "Não foi possível enviar."); }
  }

  /* ---------- formulários ---------- */
  const LIVRES = { plan_fases: ["situacao", "obs"], plan_cotas: ["etapa", "obs", "contato"], plan_eventos: ["obs"], plan_acoes: ["obs"], plan_brindes: ["obs"], plan_orcamento: [] };
  const travadoP = (col, x) => FIRMES[col] ? FIRMES[col].includes(etapa(x)) : x.status === "aprovado";
  const mesesOpt = MESES_L.map((m, i) => [i + 1, cap(m)]);
  const SPEC = {
    plan_fases: { t: "Item do cronograma", f: [
      ["fase", "Fase", "select", FASES.map(f => [f.n, `${pad(f.n)} · ${f.nome}`])], ["situacao", "Situação", "select", SIT.map(s => [s.k, s.n])],
      ["titulo", "Item", "text", null, "w2"], ["detalhe", "Detalhe", "textarea", null, "w2"], ["secao", "Grupo dentro da fase (opcional)", "text"], ["prazo", "Prazo (ex.: 30/11/26, Nov/26)", "text"],
      ["ordem", "Ordem", "number"], ["obs", "Observação", "textarea", null, "w2"]] },
    plan_cotas: { t: "Empresa / cota", f: [
      ["empresa", "Empresa (indústria)", "text", null, "w2"], ["cota", "Cota", "select", COTAS.map(q => [q.k, q.n])], ["etapa", "Etapa", "select", ETAPAS.map(e => [e.k, e.n])],
      ["valorMensal", "Valor mensal (R$) — vazio = preço da cota", "money"], ["meses", "Meses", "number"], ["propria", "Marca própria (não entra na receita)", "check"],
      ["base2026", "Situação em 2026 (ex.: Diamante)", "text"], ["contato", "Contato", "text", null, "w2"], ["obs", "Observação", "textarea", null, "w2"]] },
    plan_eventos: { t: "Evento", f: [
      ["nome", "Evento", "text", null, "w2"], ["etapa", "Situação", "select", SITUACOES.plan_eventos], ["data", "Data", "date"], ["tipo", "Tipo", "text"], ["cidade", "Cidade", "text"], ["ufsTxt", "UF(s) (ex.: MS ou RO/AC)", "text"],
      ["publico", "Público estimado", "number"], ["custo2026", "Custo em 2026 (R$)", "money"],
      ["metaReceita", "Meta de receita (R$)", "money"], ["dri", "Responsável", "text"], ["patrocinadores", "Indústrias patrocinadoras", "text", null, "w2"],
      ["itensCusto", "Orçamento do evento", "itens", null, "w2"], ["obs", "Observação", "textarea", null, "w2"]] },
    plan_acoes: { t: "Ação promocional", f: [
      ["nome", "Ação (ex.: Aniversário da Lopes, Zera Estoque)", "text", null, "w2"], ["etapa", "Situação", "select", SITUACOES.plan_acoes], ["tipo", "Tipo de ação", "select", TIPOS_AC],
      ["mes", "Mês", "select", mesesOpt], ["dri", "Responsável", "text"], ["inicio", "Início (opcional)", "date"], ["fim", "Fim (opcional)", "date"],
      ["canais", "Canais e peças", "multi", CANAIS, "w2"], ["objetivo", "Objetivo / mecânica (ofertas, prêmios, regras)", "textarea", null, "w2"],
      ["publico", "Público e praças (ex.: revendas MS e MT)", "text", null, "w2"], ["centro", "Centro de custo", "select", CENTROS.map(c => [c.c, `${c.c} · ${c.n}`])],
      ["verba", "Verba de indústria / parceiros (R$)", "money"], ["metaVendas", "Meta de vendas (R$)", "money"],
      ["itensCusto", "Orçamento da ação", "itens", null, "w2"],
      ["obs", "Observação", "textarea", null, "w2"]] },
    plan_brindes: { t: "Brinde", f: [
      ["descricao", "Descrição do brinde", "text", null, "w2"], ["etapa", "Situação", "select", SITUACOES.plan_brindes], ["finalidade", "Finalidade", "select", FIN.map(f => [f, f])],
      ["conta", "Conta contábil", "select", CONTAS_BR], ["evento", "Evento vinculado (opcional)", "text"], ["mesPagamento", "Mês de pagamento", "select", mesesOpt], ["mesUso", "Mês de uso", "select", [["", "—"]].concat(mesesOpt)],
      ["quantidade", "Quantidade", "number"], ["custoUnit", "Custo unitário (R$)", "money"], ["adicionais", "Adicionais (frete, arte, gravação) (R$)", "money"], ["verba", "Verba de indústria (R$)", "money"],
      ["fornecedor", "Fornecedor", "text"], ["dri", "Responsável", "text"], ["obs", "Observação", "textarea", null, "w2"]] },
    plan_orcamento: { t: "Lançamento do financeiro", f: [
      ["centro", "Centro de custo", "select", CENTROS.map(c => [c.c, `${c.c} · ${c.n}`])], ["categoria", "Categoria", "text"],
      ["descricao", "Descrição", "text", null, "w2"], ["valor", "Valor (R$)", "money"], ["mes", "Mês", "select", mesesOpt]] } };
  const REPETE = { plan_orcamento: "mes", plan_brindes: "mesPagamento", plan_acoes: "mes" };

  /* orçamento de evento/ação: lista de gastos previstos; a soma vira o custo do item (é o que entra no Financeiro) */
  const CATS_ORC = ["Estrutura e locação", "Alimentação e bebidas", "Brindes e prêmios", "Produção gráfica", "Mídia e divulgação", "Som, luz e palco", "Atrações e equipe", "Viagem e logística", "Taxas e serviços", "Outros"];
  function orcamentoItens(col, v, travar){
    let itens = Array.isArray(v.itensCusto) ? v.itensCusto.map(o => Object.assign({}, o)) : [];
    if (!itens.length && +v.custo) itens = [{ descricao: "Valor previsto (lançado antes do orçamento detalhado)", categoria: "Outros", qtd: 1, unit: +v.custo }];
    const box = el("div", { class: "pl-orc" }), corpo = el("div", { class: "pl-orc-l" }), tot = el("b", { class: "pl-orc-t" });
    const dl = el("datalist", { id: "plOrcCats" }, ...CATS_ORC.map(c => el("option", { value: c })));
    const totalDe = o => Math.round((+o.qtd || 0) * (+o.unit || 0) * 100) / 100;
    const soma = () => Math.round(itens.reduce((t, o) => t + totalDe(o), 0) * 100) / 100;
    const atual = () => { tot.textContent = brl(soma()); };
    function linha(o, idx){
      const d = el("input", { type: "text", maxlength: "160", placeholder: "Ex.: locação do espaço", value: o.descricao || "", "aria-label": "Descrição do gasto" });
      const c = el("input", { type: "text", maxlength: "60", list: "plOrcCats", placeholder: "Categoria", value: o.categoria || "", "aria-label": "Categoria" });
      const q = el("input", { type: "text", inputmode: "decimal", class: "q", value: o.qtd != null ? num(o.qtd).replace(/,00$/, "") : "1", "aria-label": "Quantidade" });
      const u = el("input", { type: "text", inputmode: "decimal", class: "money", placeholder: "0,00", value: o.unit ? num(o.unit) : "", "aria-label": "Valor unitário" });
      const t = el("span", { class: "pl-orc-v" }, brl(totalDe(o)));
      const sync = () => { o.descricao = d.value.trim(); o.categoria = c.value.trim(); o.qtd = lerR(q.value) || 0; o.unit = lerR(u.value) || 0; t.textContent = brl(totalDe(o)); atual(); };
      [d, c, q, u].forEach(x => { x.addEventListener("input", sync); if (travar) x.readOnly = true; });
      const rm = travar ? null : el("button", { type: "button", class: "pl-orc-x", "aria-label": "Remover este gasto", title: "Remover", onclick: () => { itens.splice(itens.indexOf(o), 1); desenha(); } }, "×");
      return el("div", { class: "pl-orc-r" }, d, c, q, u, t, rm);
    }
    function desenha(){ corpo.textContent = "";
      if (!itens.length) corpo.append(el("p", { class: "pl-orc-vz" }, "Nenhum gasto previsto ainda. Adicione os orçamentos ou gastos do " + (col === "plan_eventos" ? "evento" : "ação") + "."));
      itens.forEach((o, i) => corpo.append(linha(o, i))); atual(); }
    box.append(el("div", { class: "pl-orc-h" }, el("span", null, col === "plan_eventos" ? "Orçamento do evento" : "Orçamento da ação"), el("small", null, "a soma é o custo que entra no Financeiro")),
      el("div", { class: "pl-orc-cab", "aria-hidden": "true" }, el("span", null, "Descrição"), el("span", null, "Categoria"), el("span", null, "Qtd."), el("span", null, "Valor unit. (R$)"), el("span", null, "Total"), el("span")),
      corpo, dl,
      el("div", { class: "pl-orc-f" }, travar ? el("span") : el("button", { type: "button", class: "pl-btn", onclick: () => { itens.push({ descricao: "", categoria: "", qtd: 1, unit: 0 }); desenha(); const L = corpo.querySelectorAll(".pl-orc-r"); if (L.length) L[L.length - 1].querySelector("input").focus(); } }, "+ Adicionar gasto"),
        el("span", { class: "pl-orc-tt" }, "Total ", tot)));
    desenha();
    box.ler = () => itens.filter(o => o.descricao || totalDe(o)).map(o => ({ descricao: o.descricao || "Sem descrição", categoria: o.categoria || "", qtd: +o.qtd || 0, unit: +o.unit || 0, total: totalDe(o) }));
    box.total = soma;
    return box;
  }

  function form(col, x, preset){
    if (col === "plan_brindes") return formBrinde(x);
    const sp = SPEC[col], novo = !x, Fm = $("plForm"); Fm.textContent = ""; Fm.className = "pl-panel";
    const travado = !novo && !admin && travadoP(col, x);
    const pode = k => !travado || LIVRES[col].includes(k);
    const v = Object.assign({}, preset || {}, x || {}); if (col === "plan_eventos") v.ufsTxt = (v.ufs || []).join("/");
    if (novo && col === "plan_fases") { v.situacao = "pendente"; v.ordem = (D.fases.filter(y => +y.fase === +v.fase).reduce((m, y) => Math.max(m, +y.ordem || 0), 0) + 1); }
    if (novo && col === "plan_cotas") { v.etapa = "prospeccao"; v.meses = cfg().meses; v.cota = "ouro"; }
    if (novo && col === "plan_orcamento" && !v.mes) v.mes = 1;
    if (novo && col === "plan_eventos" && F.evMes && !v.data) v.data = `${ANO}-${pad(F.evMes)}-01`;
    if (novo && col === "plan_acoes") { v.mes = F.acMes || 1; v.centro = "200020"; v.tipo = v.tipo || "comercial"; v.canais = v.canais || []; }
    if (novo && col === "plan_brindes") { v.mesPagamento = F.brMes || 1; v.conta = "200023"; v.finalidade = FIN[0]; }
    if (FIRMES[col]) v.etapa = etapa(v);
    const bd = el("div", { class: "bd" }), ins = {};
    if (novo && v._copia) bd.append(el("p", { class: "pl-lock" }, `Cópia de "${v._copia}". Ajuste a data e o que mudar e clique em Salvar para criar o novo evento.`));
    if (travado) bd.append(el("p", { class: "pl-lock" }, LIVRES[col].length ? `🔒 Item ${FIRMES[col] ? "confirmado" : "aprovado"}. Você pode atualizar ${LIVRES[col].map(k => (sp.f.find(f => f[0] === k) || [k, k])[1].toLowerCase()).join(" e ")}; o restante só o gerente altera.` : "🔒 Item aprovado. Só o gerente altera."));
    else if (!novo && !admin && FIRMES[col]) bd.append(el("p", { class: "pl-lock" }, "Em planejamento: você pode editar e mudar a situação até o gerente confirmar."));
    else if (!novo && x.status === "proposto" && !admin) bd.append(el("p", { class: "pl-lock" }, "Proposta esperando a decisão do gerente."));
    sp.f.forEach(([k, lab, tipo, opts, cls]) => {
      let i;
      if (tipo === "select") {
        const soGer = a => k === "etapa" && FIRMES[col] && !admin && FIRMES[col].includes(a);
        i = el("select", null, ...opts.map(([a, b]) => el("option", { value: String(a), disabled: soGer(a) && a !== v.etapa ? true : null }, b + (soGer(a) ? " (gerente)" : ""))));
        i.value = String(v[k] != null ? v[k] : opts[0][0]);
      }
      else if (tipo === "textarea") i = el("textarea", { maxlength: "1000" }, v[k] || "");
      else if (tipo === "check") { i = el("input", { type: "checkbox", style: "width:auto" }); i.checked = !!v[k]; }
      else if (tipo === "multi") { i = el("div", { class: "pl-meses pl-multi" }, ...opts.map(([a, b]) => el("label", null, el("input", { type: "checkbox", value: a, checked: (v[k] || []).includes(a) ? true : null }), b))); }
      else if (tipo === "money") i = el("input", { type: "text", class: "money", inputmode: "decimal", placeholder: "0,00", value: v[k] ? num(v[k]) : "" });
      else if (tipo === "itens") i = orcamentoItens(col, v, !pode(k));
      else i = el("input", { type: tipo === "number" ? "text" : tipo, inputmode: tipo === "number" ? "numeric" : null, value: v[k] != null ? String(v[k]) : "" });
      if (tipo === "itens") { ins[k] = i; bd.append(el("div", { class: "w2" }, i)); return; }
      if (!pode(k)) { i.readOnly = true; if (i.tagName === "SELECT" || i.type === "checkbox") i.disabled = true; if (tipo === "multi") i.querySelectorAll("input").forEach(c => c.disabled = true); }
      ins[k] = i;
      bd.append(tipo === "multi" ? el("div", { class: cls || "w2" }, el("label", null, lab), i) : el("label", { class: cls || (tipo === "check" ? "w2" : "") }, lab, i));
    });
    if (REPETE[col] && novo) { // repetir em vários meses
      const box = el("div", { class: "pl-meses" }, ...MESES_L.map((m, i) => el("label", null, el("input", { type: "checkbox", value: String(i + 1) }), m)));
      bd.append(el("div", { class: "w2" }, el("label", null, col === "plan_brindes" ? "Repetir a mesma compra também nos meses de pagamento (opcional)" : col === "plan_acoes" ? "Repetir a mesma ação também nos meses (opcional, sem as datas de início e fim)" : "Repetir o mesmo valor também nos meses (opcional)"), box)); ins._meses = box;
    }
    if (col === "plan_orcamento") {
      const cat = ins.categoria; const dl = el("datalist", { id: "plCats" }); cat.setAttribute("list", "plCats");
      const fillCats = () => { dl.textContent = ""; (CATS[ins.centro.value] || []).forEach(([k, n]) => dl.append(el("option", { value: n }))); };
      ins.centro.addEventListener("change", fillCats); fillCats(); bd.append(dl);
      if (!novo) ins.categoria.value = catN(v.centro, v.categoria);
    }
    if (col === "plan_brindes") {
      const dl = el("datalist", { id: "plEvs" }, ...[...new Set(D.eventos.filter(ativo).map(e => e.nome))].sort().map(n => el("option", { value: n }))); ins.evento.setAttribute("list", "plEvs"); bd.append(dl);
      const prev = el("p", { class: "pl-prev w2" }); bd.append(prev);
      const calc = () => { const q = Math.round(lerR(ins.quantidade.value)), u = lerR(ins.custoUnit.value), a = lerR(ins.adicionais.value), vb = lerR(ins.verba.value), t = q * u + a;
        const n = 1 + (ins._meses ? [...ins._meses.querySelectorAll("input:checked")].filter(i => i.value !== ins.mesPagamento.value).length : 0);
        prev.textContent = `Total da compra: ${brl(t)}${vb ? ` · líquido ${brl(Math.max(0, t - vb))}` : ""}${n > 1 ? ` · ${n} compras = ${brl(t * n)}` : ""}${ins.conta.value !== "200023" ? " · não soma na 200023" : ""}`; };
      bd.addEventListener("input", calc); bd.addEventListener("change", calc); calc();
    }
    if (col === "plan_acoes") {
      const prev = el("p", { class: "pl-prev w2" }); bd.append(prev);
      const calc = () => { const c = ins.itensCusto.total(), vb = lerR(ins.verba.value), mv = lerR(ins.metaVendas.value);
        prev.textContent = `Custo previsto: ${brl(c)}${vb ? ` · líquido de verba: ${brl(Math.max(0, c - vb))}` : ""}${c && mv ? ` · custo = ${pct(c / mv * 100)} da meta de vendas` : ""} · entra no Financeiro (centro ${ins.centro.value}).`; };
      bd.addEventListener("input", calc); bd.addEventListener("change", calc); calc();
    }
    if (col === "plan_eventos") {
      const prev = el("p", { class: "pl-prev w2" }); bd.append(prev);
      const calc = () => { const c = ins.itensCusto.total(), c26 = lerR(ins.custo2026.value);
        prev.textContent = `Custo bruto: ${brl(c)}${c26 && c ? ` · ${c >= c26 ? "+" : ""}${Math.round((c - c26) / c26 * 100)}% em relação a 2026` : ""} · entra no centro 200022 do Financeiro. Patrocínios e cotas ficam no Plano de trade.`; };
      bd.addEventListener("input", calc); bd.addEventListener("click", () => setTimeout(calc, 0)); calc();
    }
    if (col === "plan_acoes") bd.addEventListener("click", () => setTimeout(() => bd.dispatchEvent(new Event("change")), 0));
    const err = el("p", { class: "pl-err", hidden: true }); bd.append(err);
    const ler = () => { const o = {};
      sp.f.forEach(([k, , tipo]) => { const i = ins[k]; if (!pode(k)) return;
        if (tipo === "itens") { o.itensCusto = i.ler(); o.custo = i.total(); return; }
        o[k] = tipo === "multi" ? [...i.querySelectorAll("input:checked")].map(c => c.value) : tipo === "money" ? lerR(i.value) : tipo === "number" ? (i.value.trim() === "" ? null : Math.round(lerR(i.value))) : tipo === "check" ? i.checked : i.value.trim(); });
      if (col === "plan_fases" && o.fase != null) o.fase = +o.fase;
      if (col === "plan_orcamento" && o.mes != null) { o.mes = +o.mes; const f = (CATS[o.centro] || []).find(c => c[1] === o.categoria); if (f) o.categoria = f[0]; }
      if (col === "plan_brindes") { if (o.mesPagamento != null) o.mesPagamento = +o.mesPagamento; if ("mesUso" in o) o.mesUso = o.mesUso ? +o.mesUso : null; }
      if (col === "plan_acoes") { if (o.mes != null) o.mes = +o.mes; if (o.inicio) o.mes = +o.inicio.slice(5, 7); }
      if (col === "plan_eventos" && "ufsTxt" in o) { o.ufs = o.ufsTxt.split(/[\/,\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean); delete o.ufsTxt; if (o.data) o.mes = +o.data.slice(5, 7); }
      return o; };
    const obrig = { plan_fases: ["titulo"], plan_cotas: ["empresa"], plan_eventos: ["nome", "data"], plan_acoes: ["nome", "mes"], plan_brindes: ["descricao", "mesPagamento"], plan_orcamento: ["descricao", "valor"] }[col];
    const salvarF = async ev => { ev.preventDefault(); const o = ler();
      const falta = obrig.filter(k => pode(k) && !o[k]); if (falta.length) { err.hidden = false; err.textContent = "Preencha: " + falta.map(k => sp.f.find(f => f[0] === k)[1]).join(", ") + "."; return; }
      const btn = Fm.querySelector("button[type=submit]"); btn.disabled = true;
      try {
        if (novo) {
          const rk = REPETE[col];
          const meses = rk && ins._meses ? [...ins._meses.querySelectorAll("input:checked")].map(i => +i.value).filter(m => m !== o[rk]) : [];
          const serie = meses.length ? "s" + Date.now().toString(36) : null;
          const st = FIRMES[col] ? (FIRMES[col].includes(o.etapa) ? "aprovado" : o.etapa === "cancelado" ? "recusado" : "proposto") : (admin && col !== "plan_orcamento" ? "aprovado" : "proposto");
          const base = Object.assign({ status: st, criadoPor: me && me.email }, o, serie ? { serie } : {});
          await C[col].add(base);
          for (const m of meses) await C[col].add(Object.assign({}, base, { [rk]: m }, col === "plan_acoes" ? { inicio: "", fim: "" } : {}));
          toast(col === "plan_orcamento" ? `Salvo como previsto (aguarda aprovação)${meses.length ? ` · ${meses.length + 1} meses` : ""}` : FIRMES[col] ? `Salvo${meses.length ? ` (${meses.length + 1} meses)` : ""}` : admin ? "Salvo e aprovado" : `Enviado para aprovação${meses.length ? ` (${meses.length + 1} meses)` : ""}`);
        } else { await C[col].doc(x.id).update(o); toast("Salvo"); }
        fechar();
      } catch (e) { err.hidden = false; err.textContent = (e && e.message) || "Não foi possível salvar."; btn.disabled = false; }
    };
    const pe = el("div", { class: "pl-acts" });
    if (!novo && (admin || !travadoP(col, x))) pe.append(el("button", { class: "pl-btn bad", type: "button", onclick: async () => { if (!confirm("Excluir este item?")) return; try { await C[col].doc(x.id).delete(); toast("Excluído"); fechar(); } catch (e) { err.hidden = false; err.textContent = (e && e.message) || "Não foi possível excluir."; } } }, "Excluir"));
    if (!novo && admin && !FIRMES[col] && x.status !== "aprovado") pe.append(el("button", { class: "pl-btn ok", type: "button", onclick: async () => { await decidir([{ col, x }], "aprovado"); fechar(); } }, "Aprovar"));
    if (!novo && col === "plan_eventos") pe.append(el("button", { class: "pl-btn", type: "button", onclick: () => duplicarEv(x) }, "Duplicar"));
    Fm.append(el("header", null, el("h2", null, (novo ? (v._copia ? "Duplicar: " : "Novo: ") : "") + sp.t), el("button", { class: "x", type: "button", "aria-label": "Fechar", onclick: fechar }, "×")), bd,
      el("footer", null, pe, el("div", { class: "pl-acts" }, el("button", { class: "pl-btn", type: "button", onclick: fechar }, "Cancelar"), el("button", { class: "pl-btn pri", type: "submit", disabled: travado && !LIVRES[col].length ? true : null }, novo && !admin && !FIRMES[col] ? "Enviar para aprovação" : "Salvar"))));
    Fm.onsubmit = salvarF; $("plOv").hidden = false; setTimeout(() => { const f = Fm.querySelector("input:not([readonly]),select:not([disabled]),textarea:not([readonly])"); if (f) f.focus(); }, 40);
  }
  function fechar(){ $("plOv").hidden = true; $("plForm").textContent = ""; $("plForm").className = "pl-panel"; render(); }
  $("plOv").addEventListener("click", e => { if (e.target === $("plOv")) fechar(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("plOv").hidden) fechar(); });

  function formPremissas(){
    const c = cfg(), Fm = $("plForm"); Fm.textContent = ""; const ins = {};
    const bd = el("div", { class: "bd" });
    COTAS.forEach(q => { ins[q.k + "p"] = el("input", { type: "text", class: "money", inputmode: "decimal", value: num(c.cotas[q.k].preco) }); ins[q.k + "v"] = el("input", { type: "text", inputmode: "numeric", value: String(c.cotas[q.k].vagas) });
      bd.append(el("label", null, `${q.n}: preço mensal (R$)`, ins[q.k + "p"]), el("label", null, `${q.n}: vagas (com marcas próprias)`, ins[q.k + "v"])); });
    ins.meses = el("input", { type: "text", inputmode: "numeric", value: String(c.meses) }); ins.prazo = el("input", { type: "date", value: c.prazoVenda });
    bd.append(el("label", null, "Meses de cota no ano", ins.meses), el("label", null, "Prazo da venda das cotas", ins.prazo));
    Fm.append(el("header", null, el("h2", null, "Premissas do plano de trade"), el("button", { class: "x", type: "button", onclick: fechar }, "×")), bd,
      el("footer", null, el("span"), el("div", { class: "pl-acts" }, el("button", { class: "pl-btn", type: "button", onclick: fechar }, "Cancelar"), el("button", { class: "pl-btn pri", type: "submit" }, "Salvar"))));
    Fm.onsubmit = async ev => { ev.preventDefault(); const cotas = {}; COTAS.forEach(q => cotas[q.k] = { preco: lerR(ins[q.k + "p"].value), vagas: Math.round(lerR(ins[q.k + "v"].value)) });
      try { await C.plan_config.doc(String(ANO)).update({ cotas, meses: Math.round(lerR(ins.meses.value)) || 12, prazoVenda: ins.prazo.value }); toast("Premissas salvas"); fechar(); } catch (e) { toast((e && e.message) || "Não foi possível salvar."); } };
    $("plOv").hidden = false;
  }

  Central.boot("planejamento", user => {
    me = user; admin = Auth.isAdmin();
    ["plan_config", "plan_fases", "plan_cotas", "plan_eventos", "plan_acoes", "plan_brindes", "plan_orcamento"].forEach(n => C[n] = Store.collection(n));
    const map = { plan_fases: "fases", plan_cotas: "cotas", plan_eventos: "eventos", plan_acoes: "acoes", plan_brindes: "brindes", plan_orcamento: "orc" };
    Object.entries(map).forEach(([n, k]) => C[n].onSnapshot(sn => { D[k] = sn.docs.filter(d => d.exists).map(d => Object.assign({ id: d.id }, d.data())); render(); }));
    C.plan_config.onSnapshot(sn => { const d = sn.docs.find(x => x.id === String(ANO)); D.cfg = d ? d.data() : null; render(); });
    Store.collection("usuarios").onSnapshot(sn => { D.usuarios = sn.docs.map(d => d.data()); });
    if (admin) Store.collection("metas_mensais").onSnapshot(sn => { D.mm = {}; sn.docs.filter(d => d.exists).forEach(d => D.mm[d.id] = d.data()); });
    render();
  });
})();
