import { detectFaults } from "./faultDetector.js";
import {
    determineState,
    SystemState
} from "./stateMachine.js";

export class DiagnosticsEngine {

    constructor() {
        this.state = SystemState.NORMAL;
        this.lastReceived = Date.now();
        this.lastTelemetry = null;
        this.timeout = 3000;
    }

    process(telemetry, resetRequested = false) {

        const now = Date.now();
        let faults = [];

        if (telemetry !== null) {
            this.lastReceived = now;
            this.lastTelemetry = telemetry;
        }

        if (this.lastTelemetry !== null) {
            faults = detectFaults(this.lastTelemetry);
        }

        const dataAge = now - this.lastReceived;
        const timedOut = dataAge >= this.timeout;

        if (timedOut) {
            faults.push({
                code: "F006",
                severity: "CRITICAL",
                message: "Communication timeout"
            });
        }

        this.state = determineState(
            faults,
            this.state,
            resetRequested && telemetry !== null
        );

        return {
            state: this.state,
            telemetry: this.lastTelemetry,
            faults: faults,
            connected: this.lastTelemetry !== null && !timedOut,
            dataAge: dataAge,
            timestamp: now
        };
    }
}