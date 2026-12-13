const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const api = async (url, options) => {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
};

const classColors = {
  Normal: "#35d49a",
  DoS: "#ff5268",
  Probe: "#ffb74a",
  R2L: "#9c7cff",
  U2R: "#ef5da8"
};

// Navigation
$$(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    $$(".nav-item, .page").forEach(element => element.classList.remove("on"));
    button.classList.add("on");
    $("#" + button.dataset.tab).classList.add("on");
  });
});

// Clock
const updateClock = () => {
  $("#clock").textContent = new Date().toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });
};
updateClock();
setInterval(updateClock, 1000);

// Live monitor
let timer = null;
let total = 0;
let threats = 0;

const animateNumber = (element, target) => {
  const start = Number(element.textContent) || 0;
  const duration = 320;
  const started = performance.now();
  const frame = now => {
    const progress = Math.min((now - started) / duration, 1);
    element.textContent = Math.round(start + (target - start) * (1 - Math.pow(1 - progress, 3)));
    if (progress < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

const addPacketBar = packet => {
  const bar = document.createElement("i");
  const threat = packet.label !== "Normal";
  bar.className = threat ? packet.label.toLowerCase() : "normal";
  bar.style.height = packet.label === "Normal" ? `${26 + Math.random() * 25}%` : `${68 + Math.random() * 28}%`;
  bar.title = `${packet.label} · ${packet.confidence}% confidence`;
  $("#strip").append(bar);
  while ($("#strip").children.length > 80) $("#strip").firstElementChild.remove();
};

const addLogRow = packet => {
  const row = document.createElement("tr");
  const confidence = Math.round(packet.confidence);
  row.innerHTML = `
    <td>${new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit", second: "2-digit"})}</td>
    <td>${packet.protocol}</td>
    <td><span class="class-pill ${packet.label}"><i></i>${packet.label}</span></td>
    <td>${packet.severity}</td>
    <td><div class="confidence-cell"><span><i style="width:${confidence}%"></i></span>${confidence}%</div></td>`;
  $("#log").prepend(row);
  while ($("#log").rows.length > 10) $("#log").deleteRow(-1);
  $("#log-empty").hidden = true;
};

const tick = async () => {
  try {
    const packet = await api("/api/simulate");
    total += 1;
    if (packet.label !== "Normal") threats += 1;
    animateNumber($("#total"), total);
    animateNumber($("#threats"), threats);
    $("#rate").textContent = `${Math.round(threats / total * 100)}%`;
    $("#threat-caption").textContent = threats ? `${threats} suspicious event${threats === 1 ? "" : "s"}` : "No threats detected";
    addPacketBar(packet);
    addLogRow(packet);
  } catch (error) {
    stopMonitoring();
    $("#threat-caption").textContent = error.message;
  }
};

const startMonitoring = () => {
  timer = setInterval(tick, 1050);
  tick();
  $("#toggle").classList.add("stop");
  $("#toggle span:last-child").textContent = "Stop monitoring";
  $("#live-badge").classList.add("active");
  $("#live-badge").innerHTML = "<i></i> Monitoring";
};

const stopMonitoring = () => {
  clearInterval(timer);
  timer = null;
  $("#toggle").classList.remove("stop");
  $("#toggle span:last-child").textContent = "Start monitoring";
  $("#live-badge").classList.remove("active");
  $("#live-badge").innerHTML = "<i></i> Idle";
};

$("#toggle").addEventListener("click", () => timer ? stopMonitoring() : startMonitoring());

// Manual analysis
const names = ["duration", "protocol", "src_bytes", "dst_bytes", "conn_count", "serror_rate", "failed_logins", "unique_ports", "root_access"];
const labels = ["Duration (sec)", "Protocol", "Bytes sent", "Bytes received", "Connections (2 sec)", "SYN error rate", "Failed logins", "Unique ports", "Root access attempts"];
const presets = {
  Normal: [30, 0, 1500, 4000, 10, .02, 0, 2, 0],
  DoS: [2, 0, 800, 100, 300, .85, 0, 2, 0],
  Probe: [3, 0, 100, 100, 100, .35, 0, 45, 0],
  R2L: [20, 0, 600, 900, 6, .05, 5, 2, 0],
  U2R: [90, 0, 2500, 3000, 3, .02, 1, 2, 3]
};

$("#fields").innerHTML = names.map((name, index) => `
  <div class="field"><label for="${name}">${labels[index]}</label>
  ${name === "protocol"
    ? `<select id="${name}"><option value="0">TCP</option><option value="1">UDP</option><option value="2">ICMP</option></select>`
    : `<input id="${name}" type="number" min="0" step="any" autocomplete="off">`}
  </div>`).join("");

const loadPreset = (name, button) => {
  names.forEach((field, index) => $("#" + field).value = presets[name][index]);
  $$("#presets button").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
};

Object.keys(presets).forEach(name => {
  const button = document.createElement("button");
  button.textContent = name;
  button.addEventListener("click", () => loadPreset(name, button));
  $("#presets").append(button);
});
loadPreset("Normal", $("#presets button"));

$("#analyse").addEventListener("click", async () => {
  const button = $("#analyse");
  button.disabled = true;
  button.innerHTML = '<span class="btn-dot"></span>Analyzing...';
  try {
    const body = Object.fromEntries(names.map(name => [name, $("#" + name).value === "" ? null : Number($("#" + name).value)]));
    const result = await api("/api/predict", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(body)
    });
    const color = classColors[result.label] || "#36a4ff";
    $("#result").innerHTML = `
      <div class="verdict" style="--class-color:${color}">
        <div class="verdict-top"><div class="verdict-icon"><svg viewBox="0 0 24 24"><path d="M12 3 3 20h18L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg></div><div><h3><span>${result.label}</span> detected</h3><small>${result.severity} severity classification</small></div></div>
        <div class="confidence-meter"><div><span>Model confidence</span><strong>${result.confidence}%</strong></div><span><i style="width:${result.confidence}%"></i></span></div>
        <div class="recommendation"><strong>Recommended action</strong><br>${result.action}</div>
      </div>`;
  } catch (error) {
    $("#result").innerHTML = `<div class="error-message">${error.message}</div>`;
  } finally {
    button.disabled = false;
    button.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>Analyze connection';
  }
});

// Batch scanner
const scanFile = async file => {
  if (!file) return;
  $("#summary").innerHTML = '<div class="report-loading"><span></span><span></span><span></span></div>';
  const form = new FormData();
  form.append("file", file);
  try {
    const rows = await api("/api/batch", {method: "POST", body: form});
    const counts = {};
    rows.forEach(row => counts[row.label] = (counts[row.label] || 0) + 1);
    const countCards = Object.entries(counts).map(([label, count]) =>
      `<div class="batch-count" style="--class-color:${classColors[label]}"><span>${label}</span><strong>${count}</strong><i></i></div>`
    ).join("");
    $("#summary").innerHTML = `<div class="batch-summary"><h3>${rows.length} rows scanned successfully</h3><div class="batch-counts">${countCards}</div></div>`;
  } catch (error) {
    $("#summary").innerHTML = `<div class="error-message">${error.message}</div>`;
  } finally {
    $("#file").value = "";
  }
};

$("#file").addEventListener("change", event => scanFile(event.target.files[0]));
["dragenter", "dragover"].forEach(type => $("#dropzone").addEventListener(type, event => {
  event.preventDefault();
  $("#dropzone").classList.add("dragging");
}));
["dragleave", "drop"].forEach(type => $("#dropzone").addEventListener(type, event => {
  event.preventDefault();
  $("#dropzone").classList.remove("dragging");
}));
$("#dropzone").addEventListener("drop", event => scanFile(event.dataTransfer.files[0]));

// Model report
const renderBars = (data, labels) => Object.entries(data).map(([name, value]) => {
  const max = Math.max(...Object.values(data));
  const display = value <= 1 ? `${(value * 100).toFixed(1)}%` : value;
  return `<div class="bar-row"><span>${labels[name] || name}</span><div class="track"><i style="width:${value / max * 100}%"></i></div><strong>${display}</strong></div>`;
}).join("");

api("/api/metrics").then(metrics => {
  const accuracy = Object.fromEntries(Object.entries(metrics.scores).map(([name, values]) => [name, values.accuracy]));
  const bestAccuracy = metrics.scores[metrics.best].accuracy;
  $("#report").innerHTML = `
    <div class="report-top">
      <div class="metric-card"><span>Best model</span><strong>${metrics.best}</strong><small>Selected by macro F1</small></div>
      <div class="metric-card"><span>Accuracy</span><strong>${(bestAccuracy * 100).toFixed(1)}%</strong><small>Held-out test set</small></div>
      <div class="metric-card"><span>Training rows</span><strong>${metrics.rows.toLocaleString()}</strong><small>Synthetic traffic samples</small></div>
    </div>
    <div class="report-grid">
      <article class="panel"><div class="panel-head"><div><h2>Model accuracy comparison</h2><p>Performance across trained classifiers</p></div></div><div class="bar-list">${renderBars(accuracy, {})}</div></article>
      <article class="panel"><div class="panel-head"><div><h2>Feature importance</h2><p>Random Forest influence</p></div></div><div class="bar-list">${renderBars(metrics.importance, {})}</div></article>
      <article class="panel"><div class="panel-head"><div><h2>Confusion matrix</h2><p>Actual rows · predicted columns</p></div></div><div class="matrix-wrap"><table><thead><tr><th></th>${metrics.labels.map(label => `<th>${label}</th>`).join("")}</tr></thead><tbody>${metrics.matrix.map((row, index) => `<tr><th>${metrics.labels[index]}</th>${row.map((value, column) => `<td class="${index === column ? "best" : ""}">${value}</td>`).join("")}</tr>`).join("")}</tbody></table></div></article>
    </div>`;
}).catch(error => {
  $("#report").innerHTML = `<div class="error-message">${error.message}</div>`;
});
