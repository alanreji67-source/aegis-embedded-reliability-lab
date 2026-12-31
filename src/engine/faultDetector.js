export function detectFaults(telemetry) {
    const faults = [];

    const { temperature, voltage, sensorValid } = telemetry;

    if (!sensorValid || !Number.isFinite(temperature)) {
        faults.push({
            code: "F001",
            severity: "CRITICAL",
            message: "Temperature sensor failure"
        });
    } else if (temperature >= 85) {
        faults.push({
            code: "F002",
            severity: "CRITICAL",
            message: "Critical overheating"
        });
    } else if (temperature >= 70) {
        faults.push({
            code: "F003",
            severity: "WARNING",
            message: "High temperature detected"
        });
    }

    if (!Number.isFinite(voltage) || voltage < 2.8) {
        faults.push({
            code: "F004",
            severity: "CRITICAL",
            message: "Invalid or low supply voltage"
        });
    } else if (voltage > 3.6) {
        faults.push({
            code: "F005",
            severity: "CRITICAL",
            message: "Overvoltage detected"
        });
    }

    return faults;
}