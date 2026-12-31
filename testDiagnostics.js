import process from "node:process";
import assert from "node:assert/strict";
import { DiagnosticsEngine } from "./src/engine/diagnosticsEngine.js";
import {
    generateTelemetry,
    FaultType
} from "./src/engine/simulator.js";

let passed = 0;
let failed = 0;

async function runTest(name, testFunction) {
    try {
        await testFunction();
        console.log(`PASS: ${name}`);
        passed++;
    } catch (error) {
        console.log(`FAIL: ${name}`);
        console.log(error.message);
        failed++;
    }
}

await runTest("Undervoltage detection", () => {
    const engine = new DiagnosticsEngine();

    const result = engine.process(
        generateTelemetry(FaultType.UNDERVOLTAGE)
    );

    assert.equal(result.state, "SAFE_MODE");
    assert.ok(result.faults.some(f => f.code === "F004"));
});

await runTest("Overvoltage detection", () => {
    const engine = new DiagnosticsEngine();

    const result = engine.process(
        generateTelemetry(FaultType.OVERVOLTAGE)
    );

    assert.equal(result.state, "SAFE_MODE");
    assert.ok(result.faults.some(f => f.code === "F005"));
});

await runTest("Warning temperature", () => {
    const engine = new DiagnosticsEngine();
    const telemetry = generateTelemetry();

    telemetry.temperature = 75;

    const result = engine.process(telemetry);

    assert.equal(result.state, "WARNING");
});

await runTest("Multiple simultaneous faults", () => {
    const engine = new DiagnosticsEngine();
    const telemetry = generateTelemetry();

    telemetry.temperature = 95;
    telemetry.voltage = 2.4;

    const result = engine.process(telemetry);

    assert.equal(result.state, "SAFE_MODE");
    assert.equal(result.faults.length, 2);
});

await runTest("Unsafe reset rejection", () => {
    const engine = new DiagnosticsEngine();

    const result = engine.process(
        generateTelemetry(FaultType.OVERHEATING),
        true
    );

    assert.equal(result.state, "SAFE_MODE");
});

await runTest("Communication timeout", async () => {
    const engine = new DiagnosticsEngine();

    engine.process(generateTelemetry());

    await new Promise(resolve => setTimeout(resolve, 3100));

    const result = engine.process(null);

    assert.equal(result.connected, false);
    assert.equal(result.state, "SAFE_MODE");
    assert.ok(result.faults.some(f => f.code === "F006"));
});

console.log("\n--- TEST SUMMARY ---");
console.log("Passed:", passed);
console.log("Failed:", failed);

if (failed > 0) {
    process.exitCode = 1;
}