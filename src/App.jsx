import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight,
  CheckCircle2, ChevronRight, ClipboardCheck, Cpu, Download,
  FileJson, FlaskConical, History, LayoutDashboard, Menu, Network,
  Play, Radio, RotateCcw, Shield, Terminal, Thermometer, Trash2,
  WifiOff, X, XCircle, Zap
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from "recharts";

import { DiagnosticsEngine } from "./engine/diagnosticsEngine.js";
import { FaultType, generateTelemetry } from "./engine/simulator.js";
import { subscribeLiveTelemetry } from "./services/mqttService.js";
import "./App.css";

const PAGES = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "telemetry", label: "Telemetry", icon: Activity },
  { id: "fault-lab", label: "Fault Lab", icon: FlaskConical },
  { id: "verification", label: "Verification", icon: ClipboardCheck },
  { id: "reports", label: "Logs & Reports", icon: History }
];

const SCENARIOS = [
  { id: FaultType.NONE, title: "Normal operation", icon: CheckCircle2, detail: "Nominal temperature and power.", color: "green" },
  { id: "HIGH_TEMPERATURE", title: "Thermal warning", icon: Thermometer, detail: "75°C — warning threshold exceeded.", color: "amber" },
  { id: FaultType.OVERHEATING, title: "Overheating", icon: Thermometer, detail: "85–100°C — critical thermal fault.", color: "rose" },
  { id: FaultType.UNDERVOLTAGE, title: "Undervoltage", icon: ArrowDownRight, detail: "2.2–2.7 V — supply below limit.", color: "amber" },
  { id: FaultType.OVERVOLTAGE, title: "Overvoltage", icon: ArrowUpRight, detail: "3.7–4.2 V — supply above limit.", color: "rose" },
  { id: FaultType.SENSOR_FAILURE, title: "Sensor failure", icon: Activity, detail: "Invalid temperature measurement.", color: "purple" },
  { id: FaultType.COMMUNICATION_LOSS, title: "Link interruption", icon: WifiOff, detail: "Stop telemetry; trigger timeout.", color: "rose" },
  { id: "MULTIPLE_FAULTS", title: "Concurrent faults", icon: Zap, detail: "95°C and 2.4 V simultaneously.", color: "purple" }
];

const stateLabel = s => (s || "INITIALIZING").replaceAll("_", " ");
const reading = (n, precision = 1) => Number.isFinite(n) ? n.toFixed(precision) : "—";
const dateTime = () => new Date().toISOString();
const clockTime = t => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const stateTone = s => s === "NORMAL" ? "green" : s === "WARNING" ? "amber" : ["SAFE_MODE", "LINK_LOST"].includes(s) ? "rose" : "neutral";

function readRoute() {
  const id = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return PAGES.some(p => p.id === id) ? id : "overview";
}

function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const change = () => setRoute(readRoute());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return route;
}

function moveLight(e) {
  e.currentTarget.style.setProperty("--cursor-x", e.clientX + "px");
  e.currentTarget.style.setProperty("--cursor-y", e.clientY + "px");
  const panel = e.target.closest?.(".glow-card");
  if (panel) {
    const bounds = panel.getBoundingClientRect();
    panel.style.setProperty("--mx", e.clientX - bounds.left + "px");
    panel.style.setProperty("--my", e.clientY - bounds.top + "px");
  }
}

function sampleFor(fault) {
  if (fault === "HIGH_TEMPERATURE") {
    return { ...generateTelemetry(FaultType.NONE), temperature: 75 };
  }
  if (fault === "MULTIPLE_FAULTS") {
    return { ...generateTelemetry(FaultType.NONE), temperature: 95, voltage: 2.4 };
  }
  return generateTelemetry(fault);
}

function downloadFile(name, data, type = "application/json") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Status({ state, small = false }) {
  return (
    <span className={"status-pill " + stateTone(state) + (small ? " small" : "")}>
      <span className="status-dot" />{stateLabel(state)}
    </span>
  );
}

function Panel({ title, icon: Icon, action, children, className = "" }) {
  return (
    <section className={"panel glow-card " + className}>
      {title && <div className="panel-head">
        <h2>{Icon && <Icon size={18} />} {title}</h2>
        {action}
      </div>}
      {children}
    </section>
  );
}

function Empty({ text }) {
  return <div className="empty-state">{text}</div>;
}

function Metric({ icon: Icon, label, value, unit, detail, color, signal }) {
  return (
    <article className={"metric glow-card tone-" + color}>
      <div className="metric-top">
        <span>{label}</span>
        <div className="metric-icon"><Icon size={20} /></div>
      </div>
      <div className="metric-value">{value}<small>{unit}</small></div>
      <div className="metric-bottom">{signal && <span className="mini-dot" />} {detail}</div>
    </article>
  );
}

function Metrics({ report, mode }) {
  const t = report?.telemetry;
  const temp = t?.temperature;
  const voltage = t?.voltage;
  const thermalColor = Number.isFinite(temp) && temp >= 85 ? "rose" : Number.isFinite(temp) && temp >= 70 ? "amber" : "cyan";
  const powerColor = Number.isFinite(voltage) && (voltage < 2.8 || voltage > 3.6) ? "rose" : "green";
  return <div className="metrics-grid">
    <Metric label="Temperature" icon={Thermometer} value={reading(temp, 2)} unit="°C" color={thermalColor} detail="Warning ≥70°C • critical ≥85°C" />
    <Metric label="Supply voltage" icon={Zap} value={reading(voltage, 2)} unit="V" color={powerColor} detail="Nominal 2.8–3.6 V" />
    <Metric label="CPU load" icon={Cpu} value={reading(t?.cpuLoad)} unit={Number.isFinite(t?.cpuLoad) ? "%" : ""} color="violet" detail={mode === "live" ? "Not measured in firmware" : "Simulated processing load"} />
    <Metric label="Telemetry" icon={Radio} value={report?.connected ? "ONLINE" : "OFFLINE"} color={report?.connected ? "green" : "rose"} detail={report?.connected ? "Receiving packets" : "No fresh data"} signal />
  </div>;
}

function TelemetryChart({ title, history, dataKey, color, domain, unit, thresholds, height = 280 }) {
  const last = history.at(-1)?.[dataKey];
  return <Panel title={title} icon={dataKey === "temperature" ? Thermometer : Zap} action={<span className="chart-current">{reading(last, 2)} {unit}</span>}>
    <div className="chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={history} margin={{ top: 10, right: 14, left: -14, bottom: 2 }}>
          <defs>
            <linearGradient id={"fill-" + dataKey} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.015} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#2b3b5655" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="label" stroke="#71819a" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} minTickGap={48} />
          <YAxis domain={domain} stroke="#71819a" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={55} />
          <Tooltip contentStyle={{ background: "#131d30", border: "1px solid #394a69", borderRadius: 10, color: "#e9effd" }} labelStyle={{ fontSize: 11, color: "#a4b3cd" }} formatter={value => [reading(value, 2) + " " + unit, title]} />
          {thresholds.map(t => <ReferenceLine key={t.value} y={t.value} stroke={t.color} strokeDasharray="4 5" label={{ value: t.label, position: "insideTopRight", fill: t.color, fontSize: 10 }} />)}
          <Area dataKey={dataKey} type="linear" stroke={color} strokeWidth={2} fill={"url(#fill-" + dataKey + ")"} dot={false} connectNulls={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
      {!history.length && <div className="chart-empty">Awaiting telemetry samples</div>}
    </div>
  </Panel>;
}

function TempChart(props) {
  return <TelemetryChart {...props} title="Thermal telemetry" dataKey="temperature" unit="°C" color="#65dcff" domain={[0, 120]} thresholds={[{ value: 70, label: "Warning 70°C", color: "#e9b563" }, { value: 85, label: "Critical 85°C", color: "#f78c9f" }]} />;
}
function PowerChart(props) {
  return <TelemetryChart {...props} title="Supply voltage" dataKey="voltage" unit="V" color="#59e1bf" domain={[0, 5]} thresholds={[{ value: 2.8, label: "Min 2.8 V", color: "#f78c9f" }, { value: 3.6, label: "Max 3.6 V", color: "#f78c9f" }]} />;
}

function ActiveFaults({ report }) {
  const faults = report?.faults || [];
  return <Panel title="Active faults" icon={AlertTriangle} action={<span className="count-chip">{faults.length}</span>}>
    {faults.length ? <div className="fault-list">{faults.map(f => (
      <div className={"fault-item " + (f.severity === "CRITICAL" ? "critical" : "warning")} key={f.code}>
        <AlertTriangle size={18} />
        <div><strong>{f.message}</strong><span>{f.code}</span></div>
        <span className="severity">{f.severity}</span>
      </div>
    ))}</div> : <div className="fault-clear">
      {report?.connected ? <CheckCircle2 size={24} /> : <Radio size={24} />}
      <div><strong>{report?.connected ? "No active faults" : "Awaiting valid telemetry"}</strong>
        <p>{report?.state === "SAFE_MODE" ? "Safe mode remains latched until reset." : report?.connected ? "No thresholds are currently exceeded." : "A fresh packet is required for diagnosis."}</p>
      </div>
    </div>}
  </Panel>;
}

function Flow({ mode, connected }) {
  const items = [
    { icon: Activity, label: "Inputs", desc: mode === "live" ? "ADC channels" : "Sample generator" },
    { icon: Cpu, label: mode === "live" ? "ESP32" : "Diagnostic engine", desc: mode === "live" ? "Embedded firmware" : "Browser simulation" },
    { icon: Network, label: mode === "live" ? "MQTT" : "Local data", desc: mode === "live" ? "HiveMQ broker" : "In-memory stream" },
    { icon: LayoutDashboard, label: "AEGIS console", desc: connected ? "Receiving data" : "Link unavailable" }
  ];
  return <div className="system-flow">
    {items.map(({ icon: Icon, label, desc }, i) => <div className="flow-step" key={label}>
      <div className="flow-node"><Icon size={23} /></div>
      <div><strong>{label}</strong><span>{desc}</span></div>
      {i < items.length - 1 && <ChevronRight size={17} className="flow-arrow" />}
    </div>)}
  </div>;
}

function RecentEvents({ events }) {
  return events.length ? <div className="timeline">{events.slice(0, 5).map(e => (
    <div className="timeline-row" key={e.id}>
      <span className={"timeline-dot " + stateTone(e.state)} />
      <div><strong>{stateLabel(e.state)}</strong><span>{e.message}</span></div>
      <time>{clockTime(e.timestamp)}</time>
    </div>
  ))}</div> : <Empty text="Event history will appear as the controller changes state." />;
}

function Overview({ report, mode, history, events }) {
  const s = report?.state;
  return <>
    <div className={"hero glow-card hero-" + stateTone(s)}>
      <div className="hero-content">
        <div className="eyebrow"><span className="live-dot" /> {mode === "demo" ? "LOCAL SIMULATION" : "LIVE MQTT STREAM"}</div>
        <h1>System overview</h1>
        <p>{report?.connected ? s === "SAFE_MODE" ? "Critical fault state is latched. Inspect active faults and recovery conditions." : "Embedded controller telemetry and diagnostics are available." : "Waiting for a fresh telemetry packet from the selected source."}</p>
        <div className="hero-actions">
          <a href="#/telemetry" className="primary-link">Open telemetry <ArrowRight size={17} /></a>
          <a href="#/fault-lab" className="secondary-link">Fault laboratory <ArrowUpRight size={16} /></a>
        </div>
      </div>
      <div className="hero-device">
        <div className="instrument-ring ring-one" />
        <div className="instrument-ring ring-two" />
        <div className="instrument-ring ring-three" />
        <div className="device-center">
          <Cpu size={44} strokeWidth={1.4} />
          <span>AEGIS-001</span>
          <Status state={s} small />
        </div>
        <div className="device-label device-label-left"><span className="mini-dot" /> {mode === "demo" ? "SIMULATED" : "ESP32"}</div>
        <div className="device-label device-label-right">{report?.connected ? "LINK ACTIVE" : "LINK WAITING"}</div>
      </div>
    </div>
    <Metrics report={report} mode={mode} />
    <div className="overview-grid">
      <TempChart history={history} height={240} />
      <Panel title="System activity" icon={History} action={<a className="text-link" href="#/reports">View log <ArrowRight size={15} /></a>}><RecentEvents events={events} /></Panel>
    </div>
    <div className="overview-grid">
      <ActiveFaults report={report} />
      <Panel title="Signal path" icon={Network}><Flow mode={mode} connected={report?.connected} /></Panel>
    </div>
  </>;
}

function TelemetryPage({ report, history, mode }) {
  return <>
    <PageHeading title="Telemetry" description="Monitor sensor samples, communication freshness and the latest packet." />
    <Metrics report={report} mode={mode} />
    <div className="two-col">
      <TempChart history={history} height={330} />
      <PowerChart history={history} height={330} />
    </div>
    <div className="two-col">
      <Panel title="Latest telemetry packet" icon={Terminal} action={<span className="count-chip">{report?.connected ? "FRESH" : "WAITING / STALE"}</span>}>
        <pre className="packet-view">{report?.telemetry ? JSON.stringify(report.telemetry, null, 2) : "No packet received."}</pre>
      </Panel>
      <Panel title="Channel diagnostics" icon={Radio}>
        <div className="kv"><span>Data source</span><strong>{mode === "live" ? "ESP32 via HiveMQ" : "Browser simulator"}</strong></div>
        <div className="kv"><span>Link status</span><Status state={report?.connected ? "NORMAL" : "LINK_LOST"} small /></div>
        <div className="kv"><span>Last packet age</span><strong className="mono">{report?.dataAge == null || !report?.telemetry ? "—" : (report.dataAge / 1000).toFixed(1) + " s"}</strong></div>
        <div className="kv"><span>Timeout</span><strong>{mode === "live" ? "10 seconds" : "3 seconds"}</strong></div>
        <div className="kv"><span>History buffer</span><strong>{history.length} / 120 samples</strong></div>
        <div className="kv"><span>Sensor validity</span><strong>{report?.telemetry ? report.telemetry.sensorValid ? "VALID" : "INVALID" : "—"}</strong></div>
        <p className="panel-note">Live mode uses the ESP32's reported controller state and independent browser-side fault detection.</p>
      </Panel>
    </div>
  </>;
}

function PageHeading({ title, description, action }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function FaultLab({ mode, fault, setFault, report, reset, changeMode }) {
  const isLive = mode === "live";
  return <>
    <PageHeading title="Fault laboratory" description="Inject abnormal inputs, observe state transitions and verify recovery." action={<Status state={report?.state} />} />
    {isLive ? <div className="notice"><Radio size={20} /><div><strong>Read-only live session</strong><p>Control potentiometers and reset the firmware from Wokwi. Switch to Demo to inject faults from this console.</p></div><button className="btn secondary" onClick={() => changeMode("demo")}>Enable demo <ArrowRight size={16} /></button></div> : null}
    <div className="lab-grid">
      {SCENARIOS.map(({ id, title, detail, color, icon: Icon }) => <button key={id} disabled={isLive} onClick={() => setFault(id)} aria-pressed={fault === id} className={"scenario glow-card tone-" + color + (fault === id && !isLive ? " selected" : "")}>
        <div className="scenario-top"><div className="metric-icon"><Icon size={23} /></div>{!isLive && fault === id ? <span className="selected-dot" /> : <ArrowUpRight size={17} />}</div>
        <h2>{title}</h2><p>{detail}</p>
        <span className="scenario-action">{!isLive && fault === id ? "Active scenario" : isLive ? "Demo only" : "Select scenario"}</span>
      </button>)}
    </div>
    <div className="two-col">
      <Panel title="Recovery control" icon={RotateCcw}>
        <div className="recovery">
          <Status state={report?.state} />
          <p>Return inputs to normal, then request a reset. Critical faults or warning conditions prevent recovery from latched SAFE MODE.</p>
          <div className="button-row"><button className="btn secondary" disabled={isLive} onClick={() => setFault(FaultType.NONE)}>Clear injected fault</button><button className="btn primary" disabled={isLive} onClick={reset}><RotateCcw size={16} /> Reset controller</button></div>
          <p className="tiny muted">In demo mode the reset is processed with the next sample.</p>
        </div>
      </Panel>
      <ActiveFaults report={report} />
    </div>
  </>;
}

const base = overrides => ({
  deviceId: "AEGIS-TEST",
  timestamp: Date.now(),
  temperature: 35,
  voltage: 3.3,
  cpuLoad: 20,
  sensorValid: true,
  ...overrides
});
const summary = result => result.state + (result.faults.length ? " / " + result.faults.map(f => f.code).sort().join(", ") : "");
const sampleTest = (overrides, expected) => ({ expected, execute: () => summary(new DiagnosticsEngine().process(base(overrides))) });
const TESTS = [
  { id: "T01", name: "Nominal operating conditions", ...sampleTest({}, "NORMAL") },
  { id: "T02", name: "Warning threshold at 70°C", ...sampleTest({ temperature: 70 }, "WARNING / F003") },
  { id: "T03", name: "Critical threshold at 85°C", ...sampleTest({ temperature: 85 }, "SAFE_MODE / F002") },
  { id: "T04", name: "Undervoltage detection", ...sampleTest({ voltage: 2.7 }, "SAFE_MODE / F004") },
  { id: "T05", name: "Overvoltage detection", ...sampleTest({ voltage: 3.7 }, "SAFE_MODE / F005") },
  { id: "T06", name: "Invalid sensor reading", ...sampleTest({ temperature: null, sensorValid: false }, "SAFE_MODE / F001") },
  { id: "T07", name: "Multiple simultaneous faults", ...sampleTest({ temperature: 95, voltage: 2.4 }, "SAFE_MODE / F002, F004") },
  { id: "T08", name: "Critical fault remains latched", expected: "SAFE_MODE", execute: () => {
    const engine = new DiagnosticsEngine(); engine.process(base({ temperature: 95 })); return summary(engine.process(base()));
  } },
  { id: "T09", name: "Unsafe reset is rejected", expected: "SAFE_MODE / F002", execute: () => summary(new DiagnosticsEngine().process(base({ temperature: 95 }), true)) },
  { id: "T10", name: "Verified safe reset", expected: "NORMAL", execute: () => {
    const engine = new DiagnosticsEngine(); engine.process(base({ temperature: 95 })); return summary(engine.process(base(), true));
  } },
  { id: "T11", name: "Communication timeout", expected: "SAFE_MODE / F006", execute: async () => {
    const engine = new DiagnosticsEngine(); engine.process(base()); await new Promise(resolve => setTimeout(resolve, 3150)); return summary(engine.process(null));
  } }
];

function Verification({ results, running, runTests }) {
  const passed = results.filter(r => r.status === "PASS").length;
  const failed = results.filter(r => r.status === "FAIL").length;
  return <>
    <PageHeading title="Verification suite" description="Run deterministic software-in-the-loop tests against an independent diagnostic engine." action={<button className="btn primary" onClick={runTests} disabled={running}><Play size={17} /> {running ? "Running tests…" : "Run all tests"}</button>} />
    <div className="verification-summary">
      <Metric label="Test cases" icon={ClipboardCheck} value={TESTS.length} color="cyan" detail="Diagnostic and recovery behaviour" />
      <Metric label="Passed" icon={CheckCircle2} value={passed} color="green" detail="Matching expected results" />
      <Metric label="Failed" icon={XCircle} value={failed} color="rose" detail="Unexpected results" />
      <Metric label="Completion" icon={Activity} value={Math.round(results.length / TESTS.length * 100)} unit="%" color="violet" detail={running ? "Test execution in progress" : "Ready to run"} />
    </div>
    <Panel title="Test execution" icon={ClipboardCheck}>
      <div className="progress-track"><div style={{ width: results.length / TESTS.length * 100 + "%" }} /></div>
      <div className="table-scroll"><table>
        <thead><tr><th>Test case</th><th>Expected</th><th>Actual</th><th>Result</th></tr></thead>
        <tbody>{TESTS.map(test => {
          const result = results.find(r => r.id === test.id);
          return <tr key={test.id}><td><span className="test-id">{test.id}</span>{test.name}</td><td className="mono">{test.expected}</td><td className="mono">{result?.actual || "—"}</td><td><span className={"result-badge " + (result?.status === "PASS" ? "green" : result?.status === "FAIL" ? "rose" : "neutral")}>{result?.status || (running ? "QUEUED" : "NOT RUN")}</span></td></tr>;
        })}</tbody>
      </table></div>
      <p className="panel-note">Tests verify the JavaScript diagnostic engine, not physical hardware, MQTT delivery or certified safety behaviour. The communication test waits about three seconds.</p>
    </Panel>
  </>;
}

function Reports({ events, report, results, exportReport, clearEvents }) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const filtered = events.filter(e => (filter === "all" || e.source === filter) && (e.message + " " + e.state + " " + e.source).toLowerCase().includes(query.trim().toLowerCase()));
  function exportCSV() {
    const escape = value => '"' + String(value ?? "").replaceAll('"', '""') + '"';
    const rows = [["Timestamp", "Source", "State", "Event"], ...filtered.map(e => [e.timestamp, e.source, e.state, e.message])];
    downloadFile("AEGIS-Events-" + Date.now() + ".csv", rows.map(row => row.map(escape).join(",")).join("\r\n"), "text/csv;charset=utf-8");
  }
  return <>
    <PageHeading title="Logs & reports" description="Review state changes, audit fault events and download a session snapshot." />
    <div className="report-grid">
      <Panel className="export-panel" title="Diagnostic snapshot" icon={FileJson}>
        <p>Export the current source, controller state, telemetry, active faults, sample history, verification results and recorded events.</p>
        <button className="btn primary" onClick={exportReport} disabled={!report}><Download size={17} /> Download JSON report</button>
      </Panel>
      <Panel className="export-panel" title="Event log export" icon={History}>
        <p>Download the filtered event log as CSV for analysis in a spreadsheet or test report.</p>
        <button className="btn secondary" onClick={exportCSV} disabled={!filtered.length}><Download size={17} /> Download CSV log</button>
      </Panel>
      <Panel className="export-panel" title="Verification evidence" icon={ClipboardCheck}>
        <p>{results.length ? results.filter(r => r.status === "PASS").length + " of " + results.length + " executed tests passed." : "No tests have been executed in this session."}</p>
        <a href="#/verification" className="primary-link">View verification <ArrowRight size={16} /></a>
      </Panel>
    </div>
    <ActiveFaults report={report} />
    <Panel title="Diagnostic event log" icon={History} action={<button className="btn ghost" onClick={clearEvents} disabled={!events.length}><Trash2 size={15} /> Clear log</button>}>
      <div className="toolbar"><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search fault codes or states" aria-label="Search events" /><select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter event source"><option value="all">All sources</option><option value="DEMO">Demo</option><option value="LIVE">Live</option></select><span>{filtered.length} events</span></div>
      <div className="table-scroll"><table>
        <thead><tr><th>Time</th><th>Source</th><th>System state</th><th>Event</th></tr></thead>
        <tbody>{filtered.map(event => <tr key={event.id}><td className="mono">{clockTime(event.timestamp)}</td><td>{event.source}</td><td><Status state={event.state} small /></td><td>{event.message}</td></tr>)}{!filtered.length && <tr><td colSpan={4}>No matching events.</td></tr>}</tbody>
      </table></div>
      <p className="panel-note">The last 100 transitions are retained in memory. Reloading the page clears the session.</p>
    </Panel>
  </>;
}

export default function App() {
  const page = useRoute();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mode, setMode] = useState("demo");
  const [engine, setEngine] = useState(() => new DiagnosticsEngine());
  const [fault, setFault] = useState(FaultType.NONE);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [events, setEvents] = useState([]);
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);
  const resetPending = useRef(false);
  const lastSignature = useRef("");
  const lastConnection = useRef(false);
  const eventId = useRef(0);
  const verificationBusy = useRef(false);

  const recordReport = useCallback(result => {
    setReport(result);
    if (mode === "live" && lastConnection.current && !result.connected) {
      const timestamp = Date.now();
      setHistory(previous => [...previous.slice(-119), { timestamp, label: clockTime(timestamp), temperature: null, voltage: null }]);
    }
    lastConnection.current = Boolean(result.connected);
    const codes = (result.faults || []).map(f => f.code).sort().join(", ");
    const signature = [mode, result.state, result.connected, codes].join("|");
    if (signature === lastSignature.current) return;
    lastSignature.current = signature;
    const event = { id: ++eventId.current, timestamp: dateTime(), source: mode.toUpperCase(), state: result.state, message: codes || (result.connected ? "No active faults" : "No fresh telemetry") };
    setEvents(previous => [event, ...previous.slice(0, 99)]);
  }, [mode]);

  const appendSample = useCallback(telemetry => {
    const timestamp = Date.now();
    setHistory(previous => [...previous.slice(-119), { timestamp, label: clockTime(timestamp), temperature: Number.isFinite(telemetry?.temperature) ? telemetry.temperature : null, voltage: Number.isFinite(telemetry?.voltage) ? telemetry.voltage : null }]);
  }, []);

  useEffect(() => {
    if (mode === "live") {
      let active = true;
      const stop = subscribeLiveTelemetry(r => { if (active) recordReport(r); }, t => { if (active) appendSample(t); });
      return () => { active = false; stop(); };
    }
    const timer = setInterval(() => {
      const telemetry = sampleFor(fault);
      recordReport(engine.process(telemetry, resetPending.current));
      resetPending.current = false;
      appendSample(telemetry);
    }, 1000);
    return () => clearInterval(timer);
  }, [mode, fault, engine, appendSample, recordReport]);

  function changeMode(next) {
    if (next === mode) return;
    resetPending.current = false;
    lastConnection.current = false;
    setReport(null);
    setHistory([]);
    setFault(FaultType.NONE);
    setEngine(new DiagnosticsEngine());
    setMode(next);
  }

  async function runTests() {
    if (verificationBusy.current) return;
    verificationBusy.current = true;
    setRunning(true);
    setResults([]);
    try {
      for (const test of TESTS) {
        let actual;
        try { actual = await test.execute(); }
        catch (err) { actual = String(err?.message || err); }
        setResults(previous => [...previous, { id: test.id, name: test.name, expected: test.expected, actual, status: actual === test.expected ? "PASS" : "FAIL", timestamp: dateTime() }]);
      }
    } finally { setRunning(false); verificationBusy.current = false; }
  }

  function exportReport() {
    const snapshot = {
      project: "AEGIS", deviceId: "AEGIS-001", generatedAt: dateTime(),
      mode: mode.toUpperCase(), state: report?.state || "UNKNOWN",
      connected: Boolean(report?.connected), dataAgeMs: report?.dataAge ?? null,
      telemetry: report?.telemetry ?? null, activeFaults: report?.faults || [],
      telemetryHistory: history, events, verification: results
    };
    downloadFile("AEGIS-Report-" + Date.now() + ".json", JSON.stringify(snapshot, null, 2));
  }

  const pageName = PAGES.find(p => p.id === page)?.label;
  return <div className="app-shell" onPointerMove={moveLight}>
    <aside className={"sidebar" + (sidebarOpen ? " open" : "")}>
      <a href="#/overview" className="brand" onClick={() => setSidebarOpen(false)}>
        <div className="brand-mark"><Shield size={26} strokeWidth={1.6} /><span /></div>
        <div><strong>AEGIS<span>.</span></strong><small>Reliability laboratory</small></div>
      </a>
      <button className="mobile-close icon-button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={20} /></button>
      <div className="nav-label">Workspaces</div>
      <nav className="navigation" aria-label="Application navigation">
        {PAGES.map(({ id, label, icon: Icon }) => <a key={id} className={page === id ? "active" : ""} href={"#/" + id} aria-current={page === id ? "page" : undefined} onClick={() => setSidebarOpen(false)}><Icon size={19} strokeWidth={1.8} /><span>{label}</span>{page === id && <ChevronRight size={15} className="nav-chevron" />}</a>)}
      </nav>
      <div className="sidebar-bottom"><div className="source-ticket"><div className="ticket-top"><Radio size={17} /><span>{mode === "live" ? "ESP32 SOURCE" : "DEMO SOURCE"}</span></div><strong>AEGIS-001</strong><span className={"ticket-status " + (report?.connected ? "green" : "neutral")}><span className="mini-dot" /> {report?.connected ? "Receiving telemetry" : "Waiting for data"}</span></div><p>Educational prototype · Read-only MQTT</p></div>
    </aside>
    {sidebarOpen && <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumb"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={22} /></button><span>AEGIS</span><ChevronRight size={14} /><strong>{pageName}</strong></div>
        <div className="top-actions"><Status state={report?.state} /><div className="mode-switch" aria-label="Telemetry source">
          <button onClick={() => changeMode("demo")} aria-pressed={mode === "demo"} className={mode === "demo" ? "active" : ""}><Cpu size={15} /> Demo</button>
          <button onClick={() => changeMode("live")} aria-pressed={mode === "live"} className={mode === "live" ? "active" : ""}><Radio size={15} /> Live ESP32</button>
        </div></div>
      </header>
      <main className="page-content" key={page}>
        {mode === "live" && !report?.connected && <div className="connection-banner"><WifiOff size={16} /><span>{report?.telemetry ? "Live telemetry unavailable — displayed values may be stale." : "Waiting for the first live MQTT packet. Keep Wokwi running."}</span></div>}
        {mode === "demo" && fault === FaultType.COMMUNICATION_LOSS && <div className="connection-banner"><WifiOff size={16} /><span>{report?.connected ? "Simulated link interruption; awaiting timeout. Last readings may be stale." : "Simulated telemetry timeout. Last readings may be stale."}</span></div>}
        {page === "overview" && <Overview report={report} mode={mode} history={history} events={events} />}
        {page === "telemetry" && <TelemetryPage report={report} history={history} mode={mode} />}
        {page === "fault-lab" && <FaultLab mode={mode} fault={fault} setFault={setFault} report={report} changeMode={changeMode} reset={() => { resetPending.current = true; }} />}
        {page === "verification" && <Verification results={results} running={running} runTests={runTests} />}
        {page === "reports" && <Reports events={events} report={report} results={results} exportReport={exportReport} clearEvents={() => setEvents([])} />}
      </main>
    </div>
  </div>;
}
