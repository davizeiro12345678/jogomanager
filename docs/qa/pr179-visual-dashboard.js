(() => {
  "use strict";
  const d = JSON.parse(document.getElementById("audit-json").textContent);
  const rows = Array.isArray(d.results) ? d.results : [];
  const $ = (id) => document.getElementById(id);
  const names = { pass: "Sem alerta", review: "Revisar", failed: "Falha" };
  const tally = (code) => rows.filter((r) => r.status === code).length;
  $("m-http").textContent = rows.filter((r) => r.http === 200).length + "/" + rows.length;
  $("m-pass").textContent = tally("pass");
  $("m-review").textContent = tally("review");
  $("m-ttfb").textContent =
    Math.max(0, ...rows.map((r) => Number(r.ttfb_ms) || 0)).toLocaleString("pt-BR") + " ms";
  for (const s of ["pass", "review", "failed"]) {
    $("count-" + s).textContent = tally(s);
    const seg = document.createElement("span");
    seg.className = s;
    seg.style.width = (100 * tally(s)) / (rows.length || 1) + "%";
    seg.title = names[s] + ": " + tally(s);
    $("distribution").appendChild(seg);
  }
  $("distribution").setAttribute("role", "img");
  $("distribution").setAttribute(
    "aria-label",
    tally("pass") + " sem alerta; " + tally("review") + " revisão; " + tally("failed") + " falhas",
  );
  function showTab(tab) {
    document
      .querySelectorAll("[role=tab]")
      .forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    document.querySelectorAll("[role=tabpanel]").forEach((panel) => {
      panel.hidden = panel.id !== "panel-" + tab;
    });
  }
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
  document.querySelectorAll("[data-go]").forEach((b) =>
    b.addEventListener("click", () => {
      showTab(b.dataset.go);
      $("search").focus();
    }),
  );
  document.querySelectorAll("[data-filter-status]").forEach((b) =>
    b.addEventListener("click", () => {
      $("status").value = b.dataset.filterStatus;
      showTab("routes");
      render();
    }),
  );
  function detailCell(label, value) {
    const div = document.createElement("div"),
      small = document.createElement("small"),
      strong = document.createElement("b");
    small.textContent = label;
    strong.textContent = String(value);
    div.append(small, strong);
    return div;
  }
  function openDetail(r) {
    $("detail-title").textContent = r.route + " · " + r.viewport;
    $("detail-info").textContent =
      "Destino: " + (r.resolved_path || r.route) + " | " + (names[r.status] || r.status);
    const grid = $("detail-grid");
    grid.replaceChildren();
    for (const [label, value] of [
      ["HTTP", r.http],
      ["TTFB", r.ttfb_ms + " ms"],
      ["Duração", r.elapsed_ms + " ms"],
      ["Overflow", r.overflow_px + " px"],
      ["Botões sem nome", r.buttons_unlabeled],
      ["Main detectado", r.main_present ? "Sim" : "Não"],
      ["Falhas de rede", r.failed_requests],
      ["Erros JS", r.console_errors],
    ])
      grid.appendChild(detailCell(label, value));
    $("details").showModal();
  }
  $("close-details").addEventListener("click", () => $("details").close());
  const desktop = rows.filter((r) => r.viewport === "desktop"),
    max = Math.max(1, ...desktop.map((r) => Number(r.ttfb_ms) || 0));
  desktop.forEach((r) => {
    const b = document.createElement("button");
    b.type = "button";
    b.style.setProperty("--h", Math.max(4, (100 * (Number(r.ttfb_ms) || 0)) / max) + "%");
    b.title = r.route + " · " + r.ttfb_ms + " ms";
    b.setAttribute("aria-label", "Detalhes da rota " + r.route + ", TTFB " + r.ttfb_ms + " ms");
    b.addEventListener("click", () => openDetail(r));
    $("chart").appendChild(b);
  });
  const view = $("viewport"),
    status = $("status"),
    search = $("search"),
    sort = $("sort");
  function selected() {
    const query = search.value.trim().toLocaleLowerCase("pt-BR");
    const list = rows.filter(
      (r) =>
        (view.value === "all" || r.viewport === view.value) &&
        (status.value === "all" || r.status === status.value) &&
        (!query ||
          r.route.toLocaleLowerCase("pt-BR").includes(query) ||
          (r.resolved_path || "").toLocaleLowerCase("pt-BR").includes(query)),
    );
    list.sort((a, b) =>
      sort.value === "slow"
        ? (Number(b.ttfb_ms) || 0) - (Number(a.ttfb_ms) || 0)
        : sort.value === "fast"
          ? (Number(a.ttfb_ms) || 0) - (Number(b.ttfb_ms) || 0)
          : sort.value === "duration"
            ? (Number(b.elapsed_ms) || 0) - (Number(a.elapsed_ms) || 0)
            : a.route.localeCompare(b.route, "pt-BR") ||
              a.viewport.localeCompare(b.viewport, "pt-BR"),
    );
    return list;
  }
  function render() {
    const body = $("routes-body");
    body.replaceChildren();
    for (const r of selected()) {
      const tr = document.createElement("tr");
      tr.dataset.test = "route-row";
      const td = document.createElement("td"),
        btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = r.route;
      btn.setAttribute("aria-label", "Detalhes de " + r.route + " " + r.viewport);
      btn.addEventListener("click", () => openDetail(r));
      td.appendChild(btn);
      tr.appendChild(td);
      for (const value of [
        r.viewport,
        r.http,
        r.ttfb_ms + " ms",
        r.elapsed_ms + " ms",
        r.main_present ? "Sim" : "Não",
      ]) {
        const c = document.createElement("td");
        c.textContent = String(value);
        tr.appendChild(c);
      }
      const state = document.createElement("td"),
        pill = document.createElement("span");
      pill.className = "status " + r.status;
      pill.textContent = names[r.status] || r.status;
      state.appendChild(pill);
      tr.appendChild(state);
      body.appendChild(tr);
    }
    $("count").textContent =
      "Exibindo " + selected().length + " de " + rows.length + " verificações";
  }
  for (const control of [view, status, sort]) control.addEventListener("change", render);
  search.addEventListener("input", render);
  $("clear").addEventListener("click", () => {
    view.value = "all";
    status.value = "all";
    sort.value = "route";
    search.value = "";
    render();
  });
  $("export").addEventListener("click", () => {
    const payload = JSON.stringify(
      {
        source: "public-browser-observations",
        filters: {
          viewport: view.value,
          status: status.value,
          search: search.value,
          sort: sort.value,
        },
        results: selected(),
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" }),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = "pr179-auditoria-visual-filtrada.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });
  const domainRoute = $("domain-route");
  if (domainRoute) {
    const renderDomain = () => {
      const relative = domainRoute.value;
      // Snapshots measured via unauthenticated HTTP checks on 2026-12-06.
      // This tool simulates only the three observed URLs; it never fetches.
      const observed = new URL(relative, "https://football-manager.app");
      const source = new URL(relative, "https://www.jogomanager.com");
      const canonical = new URL(relative, "https://jogomanager.com");
      $("domain-source").textContent = source.href;
      $("domain-current").textContent = observed.href;
      $("domain-expected").textContent = canonical.href;
      $("domain-verdict").textContent =
        "Divergência P2 confirmada: HTTP 301 para outro domínio registrável; alterar somente após validar sessão, OAuth, passkeys, Stripe e rollback.";
    };
    domainRoute.addEventListener("change", renderDomain);
    renderDomain();
  }
  render();
})();
