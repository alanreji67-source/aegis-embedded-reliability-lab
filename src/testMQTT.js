import mqtt from "mqtt";

const broker = "mqtt://broker.hivemq.com:8884/mqtt";
const topic = "aegis/demo/a7f2c9e1/telemetry";

const client = mqtt.connect(broker);

client.on("connect", () => {
    console.log("Connected to MQTT broker");

    client.subscribe(topic, (error) => {
        if (error) {
            console.log("Subscription failed:", error);
        } else {
            console.log("Subscribed to:", topic);
            console.log("Waiting for ESP32 telemetry...");
        }
    });
});

client.on("message", (topic, message) => {
    try {
        const telemetry = JSON.parse(message.toString());

        console.log("\n--- ESP32 TELEMETRY ---");
        console.log("Device:", telemetry.deviceId);
        console.log("Temperature:", telemetry.temperature, "°C");
        console.log("Voltage:", telemetry.voltage, "V");
        console.log("State:", telemetry.state);
        console.log("Uptime:", telemetry.uptimeMs, "ms");

    } catch (error) {
        console.log("Invalid telemetry packet");
    }
});

client.on("error", (error) => {
    console.log("MQTT error:", error.message);
});