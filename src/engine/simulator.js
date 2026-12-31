export const FaultType = {
    NONE: "NONE",
    OVERHEATING: "OVERHEATING",
    UNDERVOLTAGE: "UNDERVOLTAGE",
    OVERVOLTAGE: "OVERVOLTAGE",
    SENSOR_FAILURE: "SENSOR_FAILURE",
    COMMUNICATION_LOSS: "COMMUNICATION_LOSS"
};

function randomValue(min, max) {
    return Number(
        (min + Math.random() * (max - min)).toFixed(2)
    );
}

export function generateTelemetry(
    activeFault = FaultType.NONE
) {
    const telemetry = {
        deviceId: "AEGIS-001",
        timestamp: Date.now(),
        temperature: randomValue(30, 38),
        voltage: randomValue(3.2, 3.4),
        cpuLoad: randomValue(15, 35),
        sensorValid: true
    };

    switch (activeFault) {
        case FaultType.OVERHEATING:
            telemetry.temperature = randomValue(85, 100);
            break;

        case FaultType.UNDERVOLTAGE:
            telemetry.voltage = randomValue(2.2, 2.7);
            break;

        case FaultType.OVERVOLTAGE:
            telemetry.voltage = randomValue(3.7, 4.2);
            break;

        case FaultType.SENSOR_FAILURE:
            telemetry.temperature = null;
            telemetry.sensorValid = false;
            break;

        case FaultType.COMMUNICATION_LOSS:
            return null;
    }

    return telemetry;
}