import { DiagnosticsEngine } from "./src/engine/diagnosticsEngine.js";
import {
    generateTelemetry,
    FaultType
} from "./src/engine/simulator.js";

const engine = new DiagnosticsEngine();

function test(name, fault, reset = false) {
    const result = engine.process(
        generateTelemetry(fault),
        reset
    );

    console.log("\nTEST:", name);
    console.log("STATE:", result.state);
    console.log("FAULTS:", result.faults);
}

test("Normal operation", FaultType.NONE);

test("Overheating", FaultType.OVERHEATING);

test("Temperature recovered", FaultType.NONE);

test("Manual reset", FaultType.NONE, true);

test("Sensor failure", FaultType.SENSOR_FAILURE);