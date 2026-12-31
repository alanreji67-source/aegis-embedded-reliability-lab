import mqtt from "mqtt";
import { detectFaults } from "../engine/faultDetector";

export function subscribeLiveTelemetry(onReport, onSample) {

    const broker = "wss://broker.hivemq.com:8884/mqtt";
    const topic = "aegis/demo/a7f2c9e1/telemetry";

    const client = mqtt.connect(broker, {
        reconnectPeriod: 3000,
        connectTimeout: 15000
    });

    let lastTelemetry = null;
    let lastReceived = Date.now();
    let brokerConnected = false;

    function updateReport() {

        const dataAge = Date.now() - lastReceived;
        const timedOut = dataAge >= 10000;

        const connected =
            brokerConnected && lastTelemetry !== null && !timedOut;

        const faults = lastTelemetry
            ? detectFaults(lastTelemetry)
            : [];

        if (timedOut) {
            faults.push({
                code: "F006",
                severity: "CRITICAL",
                message: "Live telemetry timeout"
            });
        }

        onReport({
            state: timedOut ? "LINK_LOST"
                : connected ? lastTelemetry.state
                : "WAITING",
            telemetry: lastTelemetry,
            faults,
            connected,
            dataAge
        });
    }

    client.on("connect", () => {
        brokerConnected = true;
        client.subscribe(topic);
    });

    client.on("close", () => {
        brokerConnected = false;
        updateReport();
    });

    client.on("message", (_, message) => {
        try {
            const data = JSON.parse(message.toString());

            if (
                data.deviceId !== "AEGIS-001" ||
                !Number.isFinite(data.voltage) ||
                !["NORMAL", "WARNING", "SAFE_MODE"].includes(data.state)
            ) {
                return;
            }

            lastTelemetry = data;
            lastReceived = Date.now();

            onSample(data);
            updateReport();

        } catch {
            console.log("Invalid MQTT telemetry");
        }
    });

    const timer = setInterval(updateReport, 1000);

    return () => {
        clearInterval(timer);
        client.removeAllListeners();
        client.end(true);
    };
}