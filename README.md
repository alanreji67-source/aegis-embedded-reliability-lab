# AEGIS · Embedded Systems Reliability Lab

**[Open the live demo](https://aegis-embedded-reliability-lab.vercel.app/)** · [Try the Fault Lab](https://aegis-embedded-reliability-lab.vercel.app/#/fault-lab) · [Run the 11 verification tests](https://aegis-embedded-reliability-lab.vercel.app/#/verification)

**What should a controller do when the temperature returns to normal after overheating?** AEGIS lets you trigger a fault, watch the controller enter safe mode, and verify that it waits for a valid reset before resuming normal operation.

The React console runs with either a local simulator or a Wokwi ESP32 publishing telemetry over MQTT. Demo mode works without a physical board or a running broker.

![AEGIS overview in demo mode showing temperature, voltage, CPU load and link status](docs/overview.webp)

## Try the fault recovery demo

1. Select **Demo** and open **Fault Lab**. Select **Overheating** and wait for the next sample.
2. Confirm that F002 appears and the controller enters `SAFE_MODE`.
3. Select **Clear injected fault**. Once normal inputs return, F002 disappears while the controller remains in `SAFE_MODE`. This is fault latching.
4. Select **Reset controller**. Verify `NORMAL` on the next healthy sample.
5. Inspect the transitions in **Logs & Reports**. Download a JSON snapshot or export the filtered event log as CSV.

To test simultaneous failures, select **Concurrent faults**. A simulated 95°C and 2.4 V should produce both F002 and F004.

## Architecture

```mermaid
flowchart LR
  A["Demo inputs"] --> B["JavaScript diagnostics and state machine"]
  B --> C["React console"]
  D["Two virtual potentiometers"] --> E["Wokwi ESP32 firmware"]
  E -->|"JSON over MQTT"| F["HiveMQ test broker"]
  F -->|"Secure WebSocket"| G["Read-only browser subscriber"]
  G --> C
  C --> H["Telemetry charts and event log"]
  H --> I["JSON and CSV exports"]
  J["Verification suite"] --> K["Isolated JavaScript engine instances"]
  K --> C
```

The demo engine evaluates fault codes and maintains the controller state locally. In live mode, the ESP32 reports its own state. The browser checks incoming readings and monitors packet freshness. If messages stop, the console reports link loss. A missing packet alone cannot establish the remote controller's state.

| Workspace | What to inspect |
| --- | --- |
| Overview | Current operating state, source, readings and recent transitions |
| Telemetry | Thermal and supply traces, latest packet and data age |
| Fault Lab | Eight demo scenarios and reset behaviour |
| Verification | Expected and actual results for eleven JavaScript tests |
| Logs & Reports | Searchable transitions, CSV export and JSON snapshot |

## Run locally

Use Node.js 24 with npm. Run these commands from the folder containing `package.json` and `package-lock.json`.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

To check the optimized build locally, run the following and open the preview URL.

```sh
npm run build
npm run preview
```

## ESP32 simulation

The Wokwi setup uses two virtual potentiometers. Each signal is sampled with 12-bit ADC resolution. The firmware maps the digital readings to simulated engineering units.

| Simulated input | ESP32 pin | Software range |
| --- | --- | --- |
| Temperature | GPIO 34 | 0–120°C |
| Supply voltage | GPIO 35 | 0–5 V |

The voltage scale is a mathematical model. Both potentiometers use 3V3 and GND in the simulator. The virtual inputs are uncalibrated. CPU load is simulated in Demo and unavailable in the current ESP32 firmware.

<details>
<summary>View the Wokwi circuit and serial output</summary>

![Wokwi ESP32 with two virtual potentiometers and serial readings](docs/wokwi.webp)

</details>

For a local live test, run the matching Wokwi sketch with PubSubClient, select **Live ESP32**, and adjust one knob at a time. Match the broker and topic in the sketch and `src/services/mqttService.js`. The firmware uses MQTT over TCP on port 1883 and the browser connects via secure WebSockets on port 8884. Send `R` in the Wokwi serial monitor to request a reset after restoring healthy readings.

Use simulated, non-sensitive data only on the shared test broker. Other clients may publish to the same topic. The browser does not authenticate the device. Live operation depends on the Wokwi gateway and broker. Demo mode is the recommended starting point for a public walkthrough.

## Fault model

| Code | Condition | Expected response |
| --- | --- | --- |
| F001 | Invalid temperature channel | Critical in the JavaScript engine |
| F002 | Temperature ≥ 85°C | Latch safe mode |
| F003 | 70°C ≤ temperature < 85°C | Warning unless a critical fault or latch takes priority |
| F004 | Voltage < 2.8 V or invalid in the demo engine | Critical |
| F005 | Voltage > 3.6 V | Critical |
| F006 | Telemetry timeout | Demo enters safe mode after 3 s. Live console reports link loss after 10 s |

These thresholds are illustrative. Safe mode is a software state. No physical shutdown device is connected.

## Verification

Open **Verification → Run all tests**. The suite uses independent JavaScript engine instances so a test cannot reset the active session. The timeout test waits just over three seconds.

| Cases | Checks |
| --- | --- |
| T01–T03 | Nominal conditions and exact 70°C / 85°C boundaries |
| T04–T07 | Low voltage, high voltage, invalid sensor and concurrent faults |
| T08–T10 | Latching, rejection of an unsafe reset and recovery after a valid reset |
| T11 | Missing telemetry and F006 |

**Recorded result on 31 December 2026 — 11 passed, 0 failed.** The run covers the browser diagnostic engine. Firmware behaviour, broker availability and physical electrical safety require separate validation.

![AEGIS verification summary showing 11 passed and zero failed](docs/verification.webp)

The session keeps up to 120 chart entries and 100 transitions in memory. Switching sources clears the sample history. Reloading the page clears session data, so export evidence before a refresh.

## Deployment

For a static Vite deployment, import the repository into the hosting service, use `npm run build` and serve `dist`. The five views use hash routes. Check Demo, fault recovery, verification and downloads on the deployed URL. Keep the public test broker limited to learning sessions. Use a dedicated broker with access controls for persistent deployments.

## Implementation

- **Firmware** — Arduino C++ on a simulated ESP32, GPIO, ADC sampling and PubSubClient
- **Transport** — MQTT, JSON, MQTT.js and WebSockets
- **Console** — React, Vite, Recharts and Lucide React
- **Diagnostics** — threshold checks, fault latching, timeout monitoring and reset validation

Developed by **Alan Reji** as an ECE portfolio project.
